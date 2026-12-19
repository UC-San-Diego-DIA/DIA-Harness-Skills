"""Exercise the production OTBI extractor with synthetic inputs and no Oracle connection."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile
import zlib


HELPER = Path(__file__).resolve().parents[1] / "skills/dia-otbi-to-bip-sql/scripts/extract_catalog.py"
REPORT = b"""<saw:report xmlns:saw="com.siebel.analytics.web/report/v1.1"
    xmlns:sawx="com.siebel.analytics.web/expression/v1.1"
    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <saw:criteria xsi:type="saw:simpleCriteria" subjectArea="Orders">
    <saw:columns>
      <saw:column columnID="c1" xsi:type="saw:regularColumn">
        <saw:columnFormula><sawx:expr xsi:type="sawx:sqlExpression">"Order"."Number"</sawx:expr></saw:columnFormula>
      </saw:column>
    </saw:columns>
    <saw:filter><sawx:expr xsi:type="sawx:comparison" op="equal">
      <sawx:expr xsi:type="sawx:sqlExpression">"Order"."Region"</sawx:expr>
      <sawx:expr xsi:type="sawx:string">West</sawx:expr>
    </sawx:expr></saw:filter>
    <saw:columnOrder><saw:columnOrderRef columnID="c1" direction="descending"/></saw:columnOrder>
  </saw:criteria>
</saw:report>"""


def write_mapping(path):
    # Only the selected field is mapped. The filter field must remain unresolved.
    rows = [
        ["SUBJECT_AREA", "PRESENTATION_TABLE", "PRESENTATION_COLUMN", "DATABASE_OBJECT", "DATABASE_COLUMN"],
        ["Orders", "Order", "Number", "TEST_ORDERS", "ORDER_NUMBER"],
    ]
    ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    sheet = ""
    for index, row in enumerate(rows, 1):
        cells = "".join(f'<c r="{col}{index}" t="inlineStr"><is><t>{value}</t></is></c>'
                        for col, value in zip("ABCDE", row))
        sheet += f'<row r="{index}">{cells}</row>'
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("xl/workbook.xml", f'<workbook xmlns="{ns}" '
                         'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
                         '<sheets><sheet name="Fields" r:id="r1"/></sheets></workbook>')
        archive.writestr("xl/_rels/workbook.xml.rels",
                         '<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>')
        archive.writestr("xl/worksheets/sheet1.xml",
                         f'<worksheet xmlns="{ns}"><sheetData>{sheet}</sheetData></worksheet>')


class CatalogExtraction(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.mapping = self.root / "mapping.xlsx"
        write_mapping(self.mapping)

    def extract(self, data, output):
        catalog = self.root / "Orders.catalog"
        catalog.write_bytes(data)
        return subprocess.run([sys.executable, "-B", str(HELPER), str(catalog), str(self.mapping),
                               "--out", str(output)], capture_output=True, text=True)

    def test_review_package(self):
        for name, data in [("xml", REPORT), ("compressed", zlib.compress(REPORT))]:
            with self.subTest(name=name):
                output = self.root / name
                result = self.extract(data, output)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(json.loads(result.stdout)["unmapped"], 1)
                self.assertEqual((output / "inputs/Orders.catalog").read_bytes(), data)
                self.assertEqual((output / "evidence/source/analysis.xml").read_bytes(), REPORT)
                evidence = json.loads((output / "evidence/mapping_evidence.json").read_text(encoding="utf-8"))
                fields = {entry["column"]: entry for entry in evidence}
                self.assertEqual(fields["Region"]["status"], "unmapped")
                self.assertEqual(fields["Number"]["candidate_database_sources"], [["TEST_ORDERS", "ORDER_NUMBER"]])
                draft = (output / "fusion-sql/Orders_fusion_draft.sql").read_text(encoding="utf-8")
                self.assertIn("TEST_ORDERS.ORDER_NUMBER", draft)
                self.assertIn("Region", draft)
                baseline = (output / "reference/Orders_otbi_baseline.sql").read_text(encoding="utf-8")
                self.assertIn("""WHERE "Order"."Region" = 'West'""", baseline)
                self.assertIn('ORDER BY "NUMBER" DESC', baseline)

    def test_rejects_ambiguous_or_unsupported_reports(self):
        for name, data in [("multiple", REPORT + REPORT), ("unsupported", REPORT.replace(b"simpleCriteria", b"unionCriteria"))]:
            with self.subTest(name=name):
                output = self.root / name
                result = self.extract(data, output)
                self.assertEqual(result.returncode, 2, result.stderr)
                self.assertIn("Extraction stopped", result.stderr)
                self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
