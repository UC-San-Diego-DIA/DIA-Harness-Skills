# Package the original Tableau AI Skill for DIA

The team already uses Tomer Moskov's [Tableau AI Skill](https://github.com/TomerMoskov/tableau-ai-skill). DIA distributes that version through the production catalog and keeps the author's instructions, references, scripts, schemas and MIT license together.

The [DIA entry point](../../skills/dia-tableau-ai/SKILL.md) supplies Harness metadata and resolves paths. The [original archive](../../third-party/tableau-ai-skill.zip) comes from [team fork commit 51dc20b](https://github.com/RRSS-DIA/tableau-ai-skill/tree/51dc20b3ac7d9947dc4a320f8cd3cacefd8eb0f2). The installer checks its SHA-256 digest before extracting it into staging. Only the enclosing directory changes name to `upstream`. Copying the DIA entry point alone omits the original skill.

The upstream workflow assumes Cursor paths. The distribution includes the Tableau 2026.1 XSD and calls for Python and the xmlschema library for schema validation. Some optional example links in the references point to files absent from the original archive. The Databricks settings describe the author's environment. Confirm the intended connection before use. Installation runs no bundled Python scripts and establishes no Tableau connection.

For updates, review the diff from the pinned commit, including scripts, examples, licensing and dependencies. Replace the complete GitHub archive, update the commit and digest in the installer, revise this record and check the expected file count in the installer test. Run both repository checks. The production installation test compares each installed file to its archive entry. Test workbook behavior separately in the intended Tableau environment.
