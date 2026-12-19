const repository = 'https://github.com/UC-San-Diego-DIA/DIA-Harness-Skills';
const topics = {
  projects: 'Project setup', meetings: 'Meetings', data: 'Data analysis',
  tableau: 'Tableau', oracle: 'Oracle BI', daily: 'Daily work'
};
const levels = {
  production: 'Ready for daily use',
  testing: 'Ready to try. Details may change.',
  development: 'Work in progress. The standard setup skips this skill.'
};
// ID, display name, topic, stage, result, input, icon. Keep this array valid JSON for repository validation.
const skillRows = [
  ["new-workspace","New workspace","projects","production","Create project folders and review any file moves before they happen.","A short description of your project and where you want to keep it.","folder"],
  ["plan-my-project","Plan my project","projects","production","Turn a goal into a short plan you can review and save as plan.md.","Open your project folder in Harness and describe your goal.","list"],
  ["transcript-to-project-request-draft","Draft a project request","meetings","production","Fill in a first draft of the DIA request form and see which answers are missing.","A Zoom transcript of the request. Review the draft before you submit anything.","file"],
  ["clickup-mcp-setup","Connect ClickUp","daily","production","Sign in to ClickUp and check that Harness can read your workspace.","Your ClickUp account. Sign in through the browser when prompted.","link"],
  ["tableau-ai","Tableau AI","tableau","production","Build or edit a Tableau workbook, dashboard or data source.","A Tableau task or workbook. DIA packages this MIT-licensed skill by Tomer Moskov.","tableau"],
  ["otbi-to-bip-sql","OTBI to BI Publisher SQL","oracle","production","Translate an Oracle analysis into a SQL draft for review.","An OTBI .catalog file and the matching OFC mapping workbook.","code"],
  ["transcript-to-meeting-notes","Meeting notes","meetings","testing","Save the decisions, action items and open questions from a Zoom meeting.","Your Zoom transcript and the folder where you want the notes.","notes"],
  ["start-my-day","Start my day","daily","testing","Pick today’s priorities from ClickUp tasks, Outlook mail and your calendar.","Connect ClickUp and Outlook in Harness first.","sun"],
  ["transcript-to-requirements","Write requirements","meetings","testing","Turn a conversation into requirements, acceptance criteria and open questions.","A Zoom transcript of a discussion with the business owner.","list"],
  ["transcript-to-process-map","Map a process","meetings","testing","Review a process outline and turn the confirmed steps into a diagram.","A Zoom transcript. If Diagram Design is missing, Harness asks before installing it separately.","flow"],
  ["transcript-to-kpis","Identify KPIs","meetings","testing","Capture confirmed business questions and key performance indicators in two files.","A Zoom transcript. Review the proposed measures before saving.","chart"],
  ["bi-publisher-sql-optimizer","Review BI Publisher SQL","oracle","testing","Review one SQL dataset and compare the estimated plans for a proposed rewrite.","A BI Publisher model, a SQL Monitor export and a confirmed editor preview with 200 selected.","code"],
  ["dataset-profile","Dataset profile","data","development","Check fields, missing values and possible duplicates in a new dataset.","One CSV or one sheet from an XLSX file.","table"],
  ["local-data-explorer","Local data explorer","data","development","Ask questions about a copy of your data and save charts to an offline dashboard.","One CSV or Excel sheet and a location for a new explorer project.","chart"],
  ["analyze-local-data","Analyze local data","data","development","Answer a question with read-only SQL and save the query history.","An open data analysis workspace, one CSV or Excel file and a question.","table"],
  ["kpi-data-mapping","Map KPIs to data","data","development","Find the fields for each measure and flag gaps before you build a dashboard.","Confirmed KPI files and one dataset.","flow"],
  ["dashboard-mockup","Dashboard mockup","data","development","Preview a UC San Diego dashboard with sample values and visible data gaps.","A confirmed KPI data mapping report with your selected measures.","chart"],
  ["tableau-workbook-intake","Tableau workbook intake","tableau","development","Extract field, sheet and data model details into a workbook facts file.","A local .twb or .twbx file.","folder"],
  ["tableau-workbook-audit","Audit a workbook","tableau","development","Find unused sheets, repeated names and shared calculations.","A workbook-facts.yaml file from Tableau workbook intake.","list"],
  ["tableau-dashboard-docs","Document a dashboard","tableau","development","Draft a dashboard reference and specifications for the sheets it uses.","A workbook-facts.yaml file from Tableau workbook intake.","file"],
  ["tableau-data-dictionary","Tableau data dictionary","tableau","development","Explain workbook fields, formulas and open questions in a field reference.","A local Tableau workbook and any notes about its fields.","book"],
  ["tableau-dataset-intelligence","Tableau dataset intelligence","tableau","development","Build a field dictionary, glossary, model description and proposed measures.","One .twb or .twbx workbook. Profiling extract values is optional.","tableau"],
  ["data-model-intake","Data model intake","oracle","development","Extract the facts of a BI Publisher model without running its SQL.","One .xdm.catalog, .xdm or data model XML file.","folder"],
  ["data-model-profiler","Profile a data model","oracle","development","Inspect filters, joins and what each row represents.","A model-facts.yaml file from Data model intake.","table"],
  ["data-model-docs","Document a data model","oracle","development","Draft an overview, data dictionary, KPI catalog and usage guide.","The model facts file and its structural profile when available.","book"]
];
const skills = skillRows.map(([id,name,topic,status,description,input,icon]) => ({
  id,name,topic,status,description,input,icon,kind:'Skills',command:'$dia-'+id,
  url:repository+'/blob/main/skills/dia-'+id+'/SKILL.md'
}));
const byId = id => skills.find(s => s.id === id);
// ID, display name, topic, summary, steps, optional independent-branches flag. Keep this array valid JSON for repository validation.
const playbookRows = [
  ["requirements-to-process-map","Requirements to process map","meetings","Turn a conversation into a requirements document and a diagram.",[
    ["transcript-to-requirements","Save the Zoom transcript and review the requirements."],
    ["transcript-to-process-map","Use the same conversation and requirements. Confirm the outline before rendering the map."]]],
  ["one-transcript-many-artifacts","One transcript, many artifacts","meetings","Save one Zoom transcript and choose the documents you need.",[
    ["transcript-to-meeting-notes","Record the decisions and who agreed to do what."],
    ["transcript-to-requirements","Write down the business needs and acceptance criteria."],
    ["transcript-to-process-map","Use the requirements if available. Confirm the outline before drawing."],
    ["transcript-to-kpis","Review business questions and measures."]],true],
  ["workspace-to-first-answer","Workspace to first answer","data","Set up a project and answer your first question about a file.",[
    ["new-workspace","Choose the data analysis layout and open the new folder in Harness."],
    ["analyze-local-data","Place the dataset in data/raw/ first. Link the file and ask your question."]]],
  ["business-questions-to-dashboard-mockup","Business questions to dashboard mockup","data","Check which measures your data supports and preview a dashboard with mock values.",[
    ["new-workspace","Open the data analysis workspace. Add the transcript and CSV."],
    ["transcript-to-kpis","Review and save the confirmed questions and KPI files."],
    ["kpi-data-mapping","Match measures to the CSV and select which ones to include. You can stop here."],
    ["dashboard-mockup","Optionally render the confirmed selection with mock values."]]],
  ["data-model-to-documentation","Data model to documentation","oracle","Create four reference documents for one BI Publisher data model.",[
    ["data-model-intake","Extract the model facts from a local file."],
    ["data-model-profiler","Check the structure and read the profile."],
    ["data-model-docs","Review the proposed definitions and save the documents."]]]
];
const books = playbookRows.map(([id,name,topic,description,steps,branches=false]) => {
  const statuses = steps.map(([key]) => byId(key).status);
  const status = Object.keys(levels).reverse().find(level => statuses.includes(level));
  return {id,name,topic,description,steps,branches,status,icon:'flow',kind:'Playbooks',
    url:repository+'/blob/main/playbooks/'+id+'.md'};
});
const partners = [
  {...byId('tableau-ai'),kind:'Third-party',description:'Tomer Moskov’s Tableau skill comes bundled with the DIA installer.',source:'https://github.com/TomerMoskov/tableau-ai-skill'},
  {id:'diagram-design',kind:'Third-party',name:'Diagram Design',icon:'flow',topic:'meetings',
    description:'Cathryn Lavery’s diagram skill draws the process maps you approve.',
    input:'Start Map a process in Harness. If Diagram Design is missing, approve its separate installation when prompted. You can also install skills/diagram-design from the original MIT-licensed project with the Harness skill installer.',
    url:'https://github.com/cathrynlavery/diagram-design'}
];
function matches(item, query) {
  const terms = [item.name,item.description,item.command,item.id,topics[item.topic],item.input,item.status,
    ...(item.steps || []).map(([id]) => byId(id).name)].join(' ').toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word => terms.includes(word));
}
