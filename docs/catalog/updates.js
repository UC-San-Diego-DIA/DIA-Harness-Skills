// One note per user-facing change, newest first. Keep the list valid JSON.
const catalogUpdates = [
  {
    "date": "2026-12-18",
    "title": "Tableau AI added to the standard install",
    "detail": "Build or edit Tableau workbooks, dashboards and data sources. If you installed the standard set earlier, you can add Tableau AI on its own.",
    "target": "tableau-ai"
  },
  {
    "date": "2026-12-03",
    "title": "OTBI to BI Publisher SQL moved to production",
    "detail": "Use an OTBI analysis and its mapping workbook to draft native Fusion SQL. You also get the original logical SQL for comparison.",
    "target": "otbi-to-bip-sql"
  },
  {
    "date": "2026-11-17",
    "title": "Playbooks now show availability",
    "detail": "A playbook reaches production when all its skills do. Check the individual steps to see which ones are ready for daily use.",
    "target": "playbooks"
  },
  {
    "date": "2026-11-09",
    "title": "Optional profiling for Tableau extracts",
    "detail": "You can ask for row counts, missing values and value summaries from a packaged Hyper extract. The skill still reads only workbook metadata by default.",
    "target": "tableau-dataset-intelligence"
  }
];

function updateDate(date) {
  const label = new Date(date+'T00:00:00Z').toLocaleDateString('en-US', {
    month:'short', day:'numeric', year:'numeric', timeZone:'UTC'
  });
  return `<time datetime="${date}">${label}</time>`;
}
