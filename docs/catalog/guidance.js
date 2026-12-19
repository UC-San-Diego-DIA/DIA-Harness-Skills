// Each example follows the exact command in catalog.js. Harness asks for missing files.
const guidance = {
  'new-workspace': [
    'You’re starting a project and need a place to keep the files.',
    'Help me set up a project folder. Recommend a layout and show me any file moves before making them.'],
  'plan-my-project': [
    'You have a project folder and a goal, but need to decide what to do next.',
    'Ask me about my goal, then draft the steps in order. Let me review them before saving plan.md.'],
  'transcript-to-meeting-notes': [
    'A meeting just ended and you need a recap of who agreed to do what.',
    'Turn my Zoom transcript into meeting minutes. Separate decisions, action items and open questions.'],
  'transcript-to-project-request-draft': [
    'A colleague has described a new request and you need to fill out the DIA form.',
    'Draft answers for the DIA Project Request Form from my transcript. Flag missing details for my review.'],
  'transcript-to-requirements': [
    'A business owner explained a problem and you need agreement on what to deliver.',
    'Use my Zoom transcript to draft requirements. Include the decision, audience, acceptance criteria and unresolved questions.'],
  'transcript-to-process-map': [
    'You need to show who does each step and where work changes hands.',
    'Find the processes in my transcript. Use the requirements document if available. Let me choose a process and review the outline before drawing it.'],
  'transcript-to-kpis': [
    'You need to confirm which questions and performance measures the business owner requested.',
    'Extract the confirmed questions and KPIs from my transcript. Keep deferred ideas separate and let me review both files.'],
  'clickup-mcp-setup': [
    'You want Harness to read ClickUp tasks for the first time, or the connection needs checking.',
    'Help me connect to ClickUp and check access without changing any tasks.'],
  'start-my-day': [
    'You need to decide what to tackle first this morning.',
    'Show me today’s priorities using my ClickUp tasks, Outlook calendar and recent email.'],
  'dataset-profile': [
    'A new file arrived and you need to understand it before answering questions.',
    'Profile my file. Flag missing values, duplicates and questions I should ask the data owner.'],
  'analyze-local-data': [
    'You already have a data analysis workspace and want an answer you can trace back to a query.',
    'Help me link the file in data/raw/ and ask for my first question. Save the SQL with the answer.'],
  'local-data-explorer': [
    'You want to explore a copy of one file and save real charts in an offline dashboard.',
    'Create a local explorer project for my file. Let me ask questions and choose which charts to save.'],
  'kpi-data-mapping': [
    'You have agreed on measures and need to check whether the dataset can support them.',
    'Match my confirmed KPIs to fields in the dataset. Show the calculations to build and any gaps.'],
  'dashboard-mockup': [
    'Stakeholders need to review the layout before anyone builds a working dashboard.',
    'Show me the panel outline from my confirmed mapping report. Use the selected measures and clearly label the mock values.'],
  'tableau-ai': [
    'You want to build or change a workbook, dashboard or data source in Tableau.',
    'Help me design a dashboard using my Tableau workbook. Ask what decision it should support before making changes.'],
  'tableau-workbook-intake': [
    'You need the recorded structure of a workbook for an audit or documentation.',
    'Extract the workbook facts, fields and model structure from my Tableau workbook.'],
  'tableau-workbook-audit': [
    'You want to see which sheets are unused and which calculations appear in several places.',
    'Audit my workbook facts for unused sheets, duplicate names and shared calculations.'],
  'tableau-dashboard-docs': [
    'You need a reference for the people maintaining a dashboard and its sheets.',
    'Draft a dashboard reference and sheet specifications from my workbook facts. Ask me to confirm their purpose.'],
  'tableau-data-dictionary': [
    'An analyst needs to know what workbook fields and formulas mean.',
    'Build a field dictionary from my Tableau workbook and flag definitions that need confirmation.'],
  'tableau-dataset-intelligence': [
    'You’re handing off a dataset and need the field meanings, model and proposed measures together.',
    'Build a Dataset Intelligence Pack from my Tableau workbook using metadata only. Label proposed definitions for review.'],
  'otbi-to-bip-sql': [
    'You need to move an Oracle OTBI analysis into BI Publisher.',
    'Use my OTBI catalog and OFC mapping workbook to draft Fusion SQL. Flag mappings that need review.'],
  'bi-publisher-sql-optimizer': [
    'A BI Publisher query is slow and you want a proposed rewrite you can check.',
    'Review my selected SQL dataset and SQL Monitor export. Check the editor preview with 200 selected and explain how to compare the proposed rewrite.'],
  'data-model-intake': [
    'You inherited a BI Publisher data model and need a record of its contents.',
    'Extract model-facts.yaml from my BI Publisher data model without running SQL.'],
  'data-model-profiler': [
    'You need to know what a row represents and which filters or joins affect it.',
    'Profile my model facts. Explain row grain, filters, joins and source tables.'],
  'data-model-docs': [
    'Your team needs documentation for a BI Publisher data model.',
    'Use my model facts and profile, if present, to draft the four reference documents. Ask me to confirm the proposed KPIs.']
};

// Extra handoffs supplement the five reviewed playbooks. Don't imply these are playbooks.
const relatedTools = {
  'new-workspace':[['plan-my-project','Open the new folder in Harness to plan the work.']],
  'plan-my-project':[['new-workspace','Start here if you still need a folder.']],
  'start-my-day':[['clickup-mcp-setup','Connect ClickUp first if needed.']],
  'clickup-mcp-setup':[['start-my-day','Once Outlook is also connected, try a morning brief.']],
  'transcript-to-process-map':[['diagram-design','Required to render the diagram. Installs separately with approval.']],
  'transcript-to-project-request-draft':[['transcript-to-requirements','For a later conversation about scope and acceptance criteria.']],
  'dataset-profile':[['local-data-explorer','Explore a copy and save charts.'],['analyze-local-data','Answer questions in an existing analysis workspace.']],
  'local-data-explorer':[['dashboard-mockup','For a layout review with sample values instead of real results.']],
  'dashboard-mockup':[['local-data-explorer','For an offline dashboard calculated from a real file.']],
  'tableau-workbook-intake':[['tableau-workbook-audit','Check sheet and calculation usage.'],['tableau-dashboard-docs','Document the dashboards.']],
  'tableau-workbook-audit':[['tableau-workbook-intake','Create the version 2 workbook facts file first.']],
  'tableau-dashboard-docs':[['tableau-workbook-intake','Create the version 2 workbook facts file first.']],
  'tableau-data-dictionary':[['tableau-dataset-intelligence','For the wider model, glossary and proposed metrics.']],
  'tableau-dataset-intelligence':[['tableau-data-dictionary','For a field reference on its own.']],
  'tableau-ai':[['tableau-data-dictionary','To explain fields without editing the workbook.']],
  'otbi-to-bip-sql':[['bi-publisher-sql-optimizer','For a separate performance review once a BI Publisher dataset and monitor export exist.']],
  'bi-publisher-sql-optimizer':[['data-model-intake','For a structural inventory of the model without running SQL.']]
};
const handoffs = {
  'requirements-to-process-map': {
    input:'Zoom transcript', tip:'Use the same transcript for both steps. Stop after requirements if you only need the document.',
    results:['Reviewed requirements document','Confirmed outline and process diagram']
  },
  'one-transcript-many-artifacts': {
    input:'Saved transcript', tip:'Save the transcript once. Pick only the outputs you need. If you want both requirements and a process map, write requirements first.',
    results:['Meeting notes','Requirements document','Process outline and diagram','KPI document and kpi-facts.yaml']
  },
  'workspace-to-first-answer': {
    input:'CSV or Excel file', tip:'Create the workspace once. Ask later questions against the same linked file.',
    results:['Open data analysis workspace','Answer and recorded SQL'],
    manual:{after:0,name:'Add the file',note:'Place one CSV or XLSX file in data/raw/ in the new workspace. Do this yourself before asking a question.'}
  },
  'business-questions-to-dashboard-mockup': {
    input:'Transcript and CSV',tip:'Use both files in one data analysis workspace. Stop after mapping if you don’t need the mockup.',
    results:['Workspace with both files','KPI document and kpi-facts.yaml','Mapping report and selected measures','HTML mockup with sample values'],
    optional:{3:'Optional mockup'}
  },
  'data-model-to-documentation': {
    input:'BI Publisher model',tip:'Both later skills read the original model facts. Stop after profiling for a structural review, or skip profiling if you only need the documents.',
    results:['model-facts.yaml','data-model-profile.md','Four analyst reference documents'],
    optional:{1:'Optional for docs only',2:'Skip for a structural review'}
  }
};
function sequence(book) {
  const {results,manual,optional}=handoffs[book.id];
  const steps=book.steps.map(([id,note],i)=>({skill:byId(id),name:byId(id).name,note,result:results[i],option:optional?.[i]}));
  if(manual) steps.splice(manual.after+1,0,manual);
  return steps;
}
