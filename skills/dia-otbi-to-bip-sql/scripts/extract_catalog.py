"""Extract one simple OTBI analysis and its candidate OFC mappings; stdlib only."""
import argparse
import hashlib
import json
from pathlib import Path
import posixpath
import re
import shutil
import xml.etree.ElementTree as ET
import zipfile
import zlib

SAW = 'com.siebel.analytics.web/report/v1.1'
EXPR = 'com.siebel.analytics.web/expression/v1.1'
XSI = '{http://www.w3.org/2001/XMLSchema-instance}type'
NS = {'saw': SAW, 'sawx': EXPR}
SS = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
REF = re.compile(r'"((?:[^"]|"")+)"\s*\.\s*"((?:[^"]|"")+)"(?:\s*\.\s*"((?:[^"]|"")+)")?')

REVIEW_PACKAGE_README = '''# OTBI to BI Publisher review package

Start with `fusion-sql/`: the Fusion database SQL draft is the primary
deliverable, and `fusion-sql/REVIEW-CHECKLIST.md` lists everything that must be
resolved before it is production-ready. `reference/` holds the supporting BI
Server logical baseline and the mapping evidence ledger. Everything under
`evidence/` and `inputs/` is verification material: extraction metadata,
extracted report XML, and frozen copies of the inputs recorded in
`evidence/inventory.json`.
'''

REVIEW_TEMPLATE = '''# OTBI catalog to BI Publisher SQL review

## Summary

_One-paragraph account of the analysis, its subject area, and the chosen SQL target._

## Findings

_What the extraction and mapping review found, with mapping-row references._

## Mapping decisions

_Chosen source per field and why; reference rows in `evidence/mapping_evidence.json`._

## Unresolved items

_Fields or rules that could not be translated, with the missing evidence named._

## Validation status

_Local parsing and logic checks performed; tenant execution status (default: not performed)._

## Next steps
'''


def freeze_input(source, target):
    if target.exists():
        if source.read_bytes() != target.read_bytes():
            raise ValueError(f'Frozen input {target} differs from {source}; use a new output folder to preserve history')
        return
    shutil.copy2(source, target)


def report_xml(path):
    data = path.read_bytes()
    if not data.lstrip().startswith(b'<'):
        decoder = zlib.decompressobj()
        data = decoder.decompress(data, 50_000_001)
        if len(data) > 50_000_000 or not decoder.eof:
            raise ValueError('Catalog exceeds 50 MB extraction limit or is incomplete')
    reports = []
    for match in re.finditer(rb'<([A-Za-z_][\w.-]*:)?report\b', data):
        end_tag = b'</' + (match.group(1) or b'') + b'report>'
        end = data.find(end_tag, match.end())
        if end < 0:
            raise ValueError('Incomplete report XML')
        xml = data[match.start():end + len(end_tag)]
        root = ET.fromstring(xml)
        if root.tag == '{' + SAW + '}report':
            reports.append((xml, root))
    if len(reports) != 1:
        raise ValueError(f'Expected exactly one complete OTBI report, found {len(reports)}')
    return reports[0]


def mapping_rows(path):
    result = []
    with zipfile.ZipFile(path) as archive:
        strings = []
        if 'xl/sharedStrings.xml' in archive.namelist():
            strings = [''.join(t.text or '' for t in si.findall('.//s:t', SS))
                       for si in ET.fromstring(archive.read('xl/sharedStrings.xml')).findall('s:si', SS)]
        rels = {r.get('Id'): r.get('Target') for r in ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))}
        for sheet in ET.fromstring(archive.read('xl/workbook.xml')).findall('s:sheets/s:sheet', SS):
            target = rels[sheet.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')]
            target = target.lstrip('/') if target.startswith('/') else posixpath.normpath('xl/' + target)
            header = None
            for row in ET.fromstring(archive.read(target)).findall('s:sheetData/s:row', SS):
                cells = {}
                for cell in row.findall('s:c', SS):
                    value = cell.find('s:v', SS)
                    if cell.get('t') == 's' and value is not None:
                        text = strings[int(value.text)]
                    elif cell.get('t') == 'inlineStr':
                        text = ''.join(t.text or '' for t in cell.findall('.//s:t', SS))
                    else:
                        text = value.text if value is not None else ''
                    cells[re.sub(r'\d', '', cell.get('r'))] = text
                if header is None:
                    if 'SUBJECT_AREA' in cells.values():
                        header = cells
                    continue
                item = {name: cells.get(col, '') for col, name in header.items() if name}
                item.update(sheet=sheet.get('name'), row=int(row.get('r')))
                result.append(item)
    if not result:
        raise ValueError('No mapping worksheet with SUBJECT_AREA header')
    return result


def filter_sql(node):
    kind = node.get(XSI, '').split(':')[-1]
    children = list(node)
    op = node.get('op')
    if kind == 'sqlExpression':
        return node.text or ''
    if kind == 'columnExpression':
        inner = node.find('saw:columnFormula/sawx:expr', NS)
        if inner is not None and inner.get(XSI, '').split(':')[-1] == 'sqlExpression':
            return inner.text or ''
    if kind == 'string':
        return "'" + (node.text or '').replace("'", "''") + "'"
    if kind in ('integer', 'decimal', 'double'):
        value = node.text or ''
        if not re.fullmatch(r'[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?', value):
            raise ValueError('Invalid numeric literal')
        return value
    if kind == 'logical' and op in ('and', 'or') and children:
        return '(' + ('\n    ' + op.upper() + ' ').join(filter_sql(c) for c in children) + ')'
    if kind == 'list' and op in ('in', 'notIn') and len(children) > 1:
        return filter_sql(children[0]) + (' IN (' if op == 'in' else ' NOT IN (') + ', '.join(filter_sql(c) for c in children[1:]) + ')'
    comparisons = {'equal': '=', 'notEqual': '<>', 'less': '<', 'greater': '>', 'lessOrEqual': '<=', 'greaterOrEqual': '>='}
    if kind == 'comparison' and op in comparisons and len(children) == 2:
        return f'{filter_sql(children[0])} {comparisons[op]} {filter_sql(children[1])}'
    if kind == 'comparison' and op == 'null' and len(children) == 1:
        return f'{filter_sql(children[0])} IS NULL'
    if kind == 'comparison' and op == 'notNull' and len(children) == 1:
        return f'{filter_sql(children[0])} IS NOT NULL'
    raise ValueError(f'Unsupported filter node: {kind}/{op}; inspect XML rather than dropping it')


def norm(value):
    return value.strip().strip('"')


REVIEW_CHECKLIST_TEMPLATE = '''# Review checklist - {catalog}

Resolve each item before treating `fusion-sql/{slug}_fusion_draft.sql` as
production-ready. The draft header carries the same items with full context,
and resolutions should be recorded in `reference/mapping-review.md`.

{items}
'''


def review_checklist(catalog_name, unresolved):
    slug = re.sub(r'[^A-Za-z0-9_-]+', '_', Path(catalog_name).stem).strip('_') or 'report'
    if unresolved:
        items = '\n'.join('- [ ] ' + item.strip().lstrip('-').strip() for item in unresolved)
    else:
        items = ('- [ ] (none recorded by the extractor; every selected column has a single '
                 'candidate source - still reconcile joins, filters, and totals against the tenant)')
    return REVIEW_CHECKLIST_TEMPLATE.format(catalog=catalog_name, slug=slug, items=items) + '\n'


def draft_skeleton(catalog_name, mapping_name, columns, evidence, where):
    by_ref = {(e['folder'], e['column']): e for e in evidence}
    plan, unresolved = [], []
    for c in columns:
        refs = sorted({(m.group(1), m.group(3) or m.group(2))
                       for m in REF.finditer(c['formula'])})
        sources = sorted({src for e in (by_ref.get(r) for r in refs) if e
                          for src in e['candidate_database_sources']})
        label = f'"{c["alias"]}" <- "{c["heading"]}"'
        if not sources:
            unresolved.append(f'--   {label}: no mapping row in the workbook')
            plan.append(f'--   {label}: UNRESOLVED (no mapping row)')
        elif len(sources) > 1:
            names = ', '.join(obj + '.' + col for obj, col in sources)
            unresolved.append(f'--   {label}: multiple candidates: {names}')
            plan.append(f'--   {label}: candidates {names}; source selection pending evidence')
        else:
            obj, col = sources[0]
            plan.append(f'--   {label}: {obj}.{col} (candidate only; expression and join pending)')
    lines = [
        '-- BI Publisher SQL dataset. Data source: Fusion database connection (DRAFT SKELETON).',
        '-- Native Oracle database SQL against Fusion schema objects.',
        '-- Skeleton produced by extract_catalog.py from: ' + catalog_name,
        '-- Mapping: ' + mapping_name,
        '-- Complete in place: fill expressions and joins using mapping evidence,',
        '-- Oracle documentation, and tenant metadata. Do not execute or trust',
        '-- results before tenant verification and reconciliation.',
        '--',
        '-- ROW GRAIN: TODO - state the fact grain and join plan before writing joins.',
        '--',
        '-- ASSUMPTIONS:',
        '--   TODO - tag every assumption here with its evidence source.',
        '--',
        '-- UNRESOLVED FIELDS:',
    ]
    lines += unresolved if unresolved else ['--   (none; every selected column has a single candidate source)']
    lines += ['--', '-- FILTERS TO TRANSLATE (logical SQL from the OTBI criteria;',
              '--   candidate sources are in mapping_evidence.json):']
    lines += ['--   ' + raw.strip() for raw in where.splitlines()] if where else ['--   (none)']
    lines += ['--', '-- COLUMN PLAN:'] + plan
    lines += [
        '--',
        'SELECT',
        '    -- TODO: one expression per planned column above, with the same stable aliases.',
        'FROM',
        '    -- TODO: primary tables from mapping evidence. Add joins only from verified',
        '    -- relationships (Oracle documentation or tenant metadata), never from',
        '    -- candidate mapping rows alone.',
    ]
    return '\n'.join(lines) + '\n', unresolved


def extract(catalog, mapping, out):
    xml, root = report_xml(catalog)
    criteria = root.find('saw:criteria', NS)
    if criteria is None or criteria.get(XSI, '').split(':')[-1] != 'simpleCriteria':
        raise ValueError('Only a single simpleCriteria analysis is supported')
    # Unknown criteria features change query semantics and need dedicated
    # translation; columnOrder sorts are translated below.
    for child in criteria:
        if child.tag not in ('{' + SAW + '}columns', '{' + SAW + '}filter',
                             '{' + SAW + '}columnOrder'):
            raise ValueError(f'Unsupported criteria feature: {child.tag}')
    area = norm(criteria.get('subjectArea', ''))
    if not area:
        raise ValueError('Missing subject area')
    columns, used_aliases = [], set()
    for index, column in enumerate(criteria.findall('saw:columns/saw:column', NS), 1):
        if column.get(XSI, '').split(':')[-1] != 'regularColumn':
            raise ValueError('Only regularColumn is supported')
        if set(column.attrib) - {XSI, 'columnID', 'aggRule'}:
            raise ValueError('Column attributes require manual semantic review')
        for child in column:
            if child.tag not in {'{' + SAW + '}' + name for name in ['columnFormula', 'displayFormat', 'columnHeading', 'tableHeading']}:
                raise ValueError(f'Unsupported column feature: {child.tag}')
        formula_node = column.find('saw:columnFormula', NS)
        if formula_node is None:
            raise ValueError('Missing column formula')
        if formula_node.attrib:
            raise ValueError('Column aggregation attributes require manual semantic review')
        expr = column.find('saw:columnFormula/sawx:expr', NS)
        if expr is None or expr.get(XSI, '').split(':')[-1] != 'sqlExpression':
            raise ValueError('Missing SQL column formula')
        heading = column.find('saw:columnHeading/saw:caption/saw:text', NS)
        formula = expr.text or ''
        heading = heading.text if heading is not None else None
        if not heading:
            matches = list(REF.finditer(formula))
            heading = (matches[0].group(3) or matches[0].group(2)) if len(matches) == 1 else f'COLUMN_{index}'
        alias = re.sub(r'[^A-Z0-9_]+', '_', heading.strip().upper()).strip('_')[:30] or f'COLUMN_{index}'
        if alias[0].isdigit():
            alias = 'C_' + alias[:28]
        if alias in used_aliases:
            base, n = alias, 2
            while alias in used_aliases:
                alias = f'{base[:28]}_{n}'
                n += 1
        used_aliases.add(alias)
        columns.append(dict(id=column.get('columnID'), heading=heading, alias=alias, formula=formula,
                            alias_rule='deterministic suffix' if alias != re.sub(r'[^A-Z0-9_]+', '_', heading.strip().upper()).strip('_')[:30] else None,
                            agg_rule=column.get('aggRule')))
    if not columns:
        raise ValueError('No selected columns')
    filter_node = criteria.find('saw:filter', NS)
    if filter_node is not None and len(filter_node) != 1:
        raise ValueError('Expected one root filter expression')
    where = filter_sql(filter_node[0]) if filter_node is not None else ''
    alias_by_id = {c['id']: c['alias'] for c in columns}
    sorts = []
    for ref in criteria.findall('saw:columnOrder/saw:columnOrderRef', NS):
        direction = ref.get('direction', 'ascending')
        cid = ref.get('columnID')
        if direction not in ('ascending', 'descending'):
            raise ValueError(f'Unsupported sort direction: {direction}')
        if cid not in alias_by_id:
            raise ValueError(f'Sort references an unknown column: {cid}')
        sorts.append((cid, direction))
    order_sql = ''
    if sorts:
        parts = []
        for cid, direction in sorts:
            suffix = 'DESC' if direction == 'descending' else 'ASC'
            parts.append(f'"{alias_by_id[cid]}" {suffix}')
        order_sql = 'ORDER BY ' + ', '.join(parts) + '\n'
    mappings = mapping_rows(mapping)
    references = {}
    for text in [c['formula'] for c in columns] + [where]:
        for match in REF.finditer(text):
            first, second, third = match.groups()
            ref = (first, second, third) if third else (area, first, second)
            references[ref] = True
    evidence = []
    for ref in references:
        candidates = [r for r in mappings if tuple(norm(r.get(k, '')) for k in ['SUBJECT_AREA', 'PRESENTATION_TABLE', 'PRESENTATION_COLUMN']) == ref]
        sources = sorted({(r.get('DATABASE_OBJECT', ''), r.get('DATABASE_COLUMN', '')) for r in candidates})
        evidence.append(dict(subject_area=ref[0], folder=ref[1], column=ref[2], candidate_database_sources=sources, mapping_rows=candidates, status='unmapped' if not candidates else 'multiple candidates' if len(sources) > 1 else 'candidate only; joins and expression unresolved'))
    slug = re.sub(r'[^A-Za-z0-9_-]+', '_', catalog.stem).strip('_') or 'report'
    ids = {c['id'] for c in columns}
    orphan_ids = sorted({n.get('columnID') for n in root.findall('.//saw:edgeLayer', NS) if n.get('columnID') and n.get('columnID') not in ids})
    inventory = dict(catalog=catalog.name, catalog_sha256=hashlib.sha256(catalog.read_bytes()).hexdigest(), mapping=mapping.name,
                     mapping_sha256=hashlib.sha256(mapping.read_bytes()).hexdigest(), subject_area=area, columns=columns, where_sql=where,
                     sorts=[dict(column_id=cid, alias=alias_by_id.get(cid), direction=direction)
                            for cid, direction in sorts],
                     native_draft=dict(file='fusion-sql/' + slug + '_fusion_draft.sql',
                                       status='skeleton emitted; complete expressions, joins, and assumptions in place'),
                     orphan_layout_column_ids=orphan_ids, grand_total_elements=len(root.findall('.//saw:displayGrandTotal', NS)),
                     tenant_execution='not performed', scope='Logical formulas, filters, and sorts. Review original XML for layout and session-dependent behavior.')
    header = '-- BI Publisher SQL dataset. Data source: Oracle BI EE / Oracle BI Server.\n-- Logical SQL, not Fusion database SQL. Extracted formulas and filters.\n-- Tenant execution and reconciliation have not been performed.\n-- Role: supporting baseline/reference; the primary deliverable is the Fusion draft in fusion-sql/.\n-- Source: ' + catalog.name + '\n-- Grand totals and display formats belong in the BIP layout.\n\n'
    sql = header + 'SELECT\n    ' + ',\n    '.join(c['formula'] + ' AS ' + c['alias'] for c in columns) + '\nFROM "' + area.replace('"', '""') + '"\n'
    if where:
        sql += 'WHERE ' + where + '\n'
    sql += order_sql
    out.mkdir(parents=True, exist_ok=True)
    fusion_dir = out / 'fusion-sql'
    reference_dir = out / 'reference'
    evidence_dir = out / 'evidence'
    source_dir = evidence_dir / 'source'
    inputs_dir = out / 'inputs'
    for folder in (fusion_dir, reference_dir, evidence_dir, source_dir, inputs_dir):
        folder.mkdir(exist_ok=True)
    frozen_catalog = inputs_dir / catalog.name
    frozen_mapping = inputs_dir / (mapping.name if mapping.name != catalog.name else 'mapping-' + mapping.name)
    freeze_input(catalog, frozen_catalog)
    freeze_input(mapping, frozen_mapping)
    (source_dir / 'analysis.xml').write_bytes(xml)
    (evidence_dir / 'inventory.json').write_text(json.dumps(inventory, indent=2), encoding='utf-8')
    (evidence_dir / 'mapping_evidence.json').write_text(json.dumps(evidence, indent=2), encoding='utf-8')
    (out / 'README.md').write_text(REVIEW_PACKAGE_README, encoding='utf-8')
    mapping_review = reference_dir / 'mapping-review.md'
    if not mapping_review.exists():
        mapping_review.write_text(REVIEW_TEMPLATE, encoding='utf-8')
    draft, unresolved = draft_skeleton(catalog.name, mapping.name, columns, evidence, where)
    (reference_dir / (slug + '_otbi_baseline.sql')).write_text(sql, encoding='utf-8')
    (fusion_dir / (slug + '_fusion_draft.sql')).write_text(draft, encoding='utf-8')
    (fusion_dir / 'REVIEW-CHECKLIST.md').write_text(review_checklist(catalog.name, unresolved), encoding='utf-8')
    return inventory, evidence


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('catalog', type=Path)
    parser.add_argument('mapping', type=Path)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    try:
        inventory, evidence = extract(args.catalog, args.mapping, args.out)
    except (ValueError, KeyError, ET.ParseError, zlib.error, zipfile.BadZipFile) as exc:
        parser.exit(2, f'Extraction stopped: {exc}\n')
    draft_unresolved = sum(e['status'] != 'candidate only; joins and expression unresolved'
                           for e in evidence)
    print(json.dumps(dict(columns=len(inventory['columns']), references=len(evidence),
                          unmapped=sum(e['status'] == 'unmapped' for e in evidence),
                          draft_unresolved=draft_unresolved, output=str(args.out))))
