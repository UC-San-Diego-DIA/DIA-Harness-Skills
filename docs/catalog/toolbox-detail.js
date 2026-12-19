function updateLink(target,label){
  if(target==='playbooks')return `<a class="update-link" href="#playbooks">${label}</a>`;
  return openButton(target,label,'update-link');
}
function showUpdates(){
  show(`<div class="detail updates"><h2>What’s new</h2>
    <ol>${catalogUpdates.map(({date,title,detail,target})=>{
      const item=lookup(target);
      const label=item?'Open '+item.name:'See all playbooks';
      return `<li>${updateDate(date)}<h3>${title}</h3><p>${detail}</p>
        ${updateLink(target,label+icon('next'))}</li>`;
    }).join('')}</ol></div>`);
}
modal.addEventListener('click',event=>{
  if(event.target.closest('a.update-link'))modal.close();
});
const latest=catalogUpdates[0];
$('#recent').innerHTML=`<span>${icon('history')} Last updated ${updateDate(latest.date)}</span>
  ${updateLink(latest.target,latest.title)}
  <button id="allUpdates">All updates ${icon('next')}</button>`;
$('#allUpdates').onclick=showUpdates;
if(new URLSearchParams(location.search).has('updates'))showUpdates();

function openTool(id){
  const item=lookup(id);
  if(item.steps)show(playbookGuide(item));
  else if(item.command)show(skillGuide(item));
  else show(diagramGuide(item));
}
function connection(book,s){
  const steps=sequence(book);
  const i=steps.findIndex(x=>x.skill?.id===s.id);
  const role=book.branches?'Independent choice':'Step '+(i+1)+' of '+steps.length;
  return `<section class="relation"><div>${textLink(book.id,book.name)}<small>${role}</small></div>
    ${pathView(book,s.id)}</section>`;
}
function skillGuide(s){
  const [when,request]=guidance[s.id];
  const routes=onPath(s);
  const links=relatedTools[s.id]||[];
  return `<div class="detail">
    <div class="meta">${badge(s)} ${release[s.status]}${s.source?' · Third-party':''}</div>
    <h2>${s.name}</h2>
    <dl><dt>Use it when</dt><dd>${when}</dd><dt>Bring</dt><dd>${s.input}</dd><dt>Result</dt><dd>${byId(s.id).description}</dd></dl>
    <div class="runbar"><h3>How to use it</h3><button class="text-link" data-setup="${s.id}">${icon('download')} Install this skill</button></div>
    <p>Paste this into a TritonAI Harness chat. Add your file path if needed, then send.</p>
    ${copier(s.command+' '+request,'Copy request')}
    <details><summary>Just the command</summary>${copier(s.command,'Copy command')}</details>
    ${s.id==='transcript-to-process-map'?textLink('diagram-design','Required tool · Diagram Design'):''}
    ${routes.length?`<h3>Where it fits</h3>${routes.map(b=>connection(b,s)).join('')}`:''}
    ${links.length&&s.id!=='transcript-to-process-map'?`<h3>Related skills</h3>${links.map(([id,note])=>
       openButton(id,'<span><strong>'+lookup(id).name+'</strong><small>'+note+'</small></span>'+icon('next'),'related')).join('')}`:''}
    <div class="links">${externalLink(s.url,'Read the skill guide')}${s.source?externalLink(s.source,'Original Tableau AI project'):''}</div>
  </div>`;
}
function playbookGuide(b){
  const steps=sequence(b);
  const containsMap=b.steps.some(([id])=>id==='transcript-to-process-map');
  return `<div class="detail flowguide"><div class="meta">${badge(b)} ${isBranch(b)}</div>
    <h2>${b.name}</h2><p>${b.description}</p>
    <div class="runbar"><strong>Starting material · ${handoffs[b.id].input}</strong>
      <button class="text-link" data-setup="${b.id}">${icon('download')} Install playbook skills</button></div>
    <p>${handoffs[b.id].tip}</p>
    ${containsMap?textLink('diagram-design','Process maps need Diagram Design'):''}
    <h3>${b.branches?'Pick the documents you need':'Follow these steps'}</h3>
    <p>Run each command separately in Harness. Check off work here as you finish it.</p>
    <div class="checklist ${b.branches?'choices':''}">
    ${steps.map(({skill,name,note,result,option},i)=>`<div class="unit">
      <label><input type="checkbox" data-check="${b.id}-${i}"><strong>${b.branches?'':i+1+'. '}${name}</strong>
      ${skill?badge(skill):'<span class="badge">Manual step</span>'}</label>
      ${option?'<small class="optional">'+option+'</small>':''}
      <p>${note}</p>
      ${skill?`<p><b>Result</b> · ${result}</p>
        ${copier(skill.command,'Copy command')}${textLink(skill.id,'How to use this skill')}`:''}
      </div>`).join('')}</div>
    <div class="links">${externalLink(b.url,'Read full playbook')}<button data-clear="${b.id}">Reset checkboxes</button></div>
    <small>Checks last until you reload this page. You decide which steps are complete.</small>
  </div>`;
}
const completed=new Set();
function syncChecks(){
  for(const input of modal.querySelectorAll('[data-check]'))input.checked=completed.has(input.dataset.check);
}
modal.addEventListener('change',e=>{
  const id=e.target.dataset.check;
  if(id)e.target.checked?completed.add(id):completed.delete(id);
});
modal.addEventListener('click',e=>{
  const id=e.target.closest('[data-clear]')?.dataset.clear;
  if(id){
    for(const key of completed)if(key.startsWith(id+'-'))completed.delete(key);
    syncChecks();
  }
});
new MutationObserver(syncChecks).observe(modal,{childList:true});
function diagramGuide(s){
  return `<div class="detail"><div class="meta">Third-party skill · Separate installation</div>
    <h2>Diagram Design</h2><p>${s.description} You need it for the diagram in Map a process.</p>
    <h3>Install when prompted</h3>
    <p>Start Map a process in Harness. If Diagram Design is missing, review the offer and approve the installation. Continue on your next turn so Harness can verify it.</p>
    ${textLink('transcript-to-process-map','Open Map a process')}
    <h3>Install in advance</h3><p>Send this request in Harness and review the source before approving.</p>
    ${copier('Use the Harness skill installer to install diagram-design from '+s.url+'/tree/main/skills/diagram-design. Ask me to confirm before installing.','Copy install request')}
    <div class="links">${externalLink(s.url,'Original MIT-licensed project')}</div></div>`;
}
const standard=skills.filter(x=>x.status!=='development');
function installOutput(key){
  const tool=lookup(key);
  const pack=tool?.steps;
  const ids=pack?pack.map(([id])=>id):tool?[key]:[];
  const names=ids.map(id=>'dia-'+id);
  const args=key==='standard'?'-Status production,testing':key==='all'?'-All':'-Skill '+names.join(',');
  const script='.\\scripts\\install-skill.ps1 '+args;
  const command=names.length>1?'& '+script:'pwsh -File '+script;
  const includesDev=key==='all'||tool?.status==='development';
  const intro=key==='standard'?`${standard.length} production and testing skills. Development skills are skipped.`:
    key==='all'?`All ${skills.length} active skills, including development versions.`:
    ids.map(id=>byId(id).name).join(', ')+'.';
  const prompt=`Use the existing local copy of ${repository} or clone it into my workspace. From the repository root in PowerShell 7, run this installer command: ${command}\nAsk before replacing any installed copy. Confirm what was installed and remind me to restart TritonAI Harness.`;
  return `<p>${intro}</p>
    ${includesDev?'<p class="warning">Includes work in development. Use it for testing only.</p>':''}
    ${key==='all'||key==='standard'||ids.includes('transcript-to-process-map')?textLink('diagram-design','Diagram Design installs separately'):''}
    <h3>1. Send the request in Harness</h3><p>Copy this request into a TritonAI Harness chat. Review any prompts before approving changes.</p>
    ${copier(prompt,'Copy install request')}
    <details><summary>Prefer PowerShell?</summary><p>Clone ${externalLink(repository,'the repository')} and open PowerShell 7 in its root folder. Run this command.</p>${copier(command,'Copy PowerShell')}</details>
    <h3>2. Restart TritonAI Harness</h3><p>When installation finishes, close and reopen the app to load the skills.</p>
    <h3>3. ${tool?(pack?'Follow the playbook':'Run the skill'):'Choose a skill'}</h3>
    ${!tool?'<p>Open a skill in the library. Copy its example request and send it in a new Harness chat.</p>':
      pack?textLink(tool.id,tool.name):'<p>Send this command in chat and follow the prompts.</p>'+copier(tool.command,'Copy command')}
    <div class="links">${externalLink(repository+'#install-skills','Full installation guide')}</div>`;
}
function setup(key){
  key=key||'standard';
  const choices=[['standard','Standard set · Production and testing'],['all','All active skills · Includes development']];
  const options=items=>items.map(([id,name])=>`<option value="${id}" ${key===id?'selected':''}>${name}</option>`).join('');
  return `<div class="detail setup"><h2>Install skills</h2>
    <label for="scope">What do you want to install?</label>
    <select id="scope">${options(choices)}<optgroup label="One skill">${options([...skills].sort((a,b)=>a.name.localeCompare(b.name)).map(s=>[s.id,s.name]))}</optgroup>
    <optgroup label="Skills for one playbook">${options(books.map(b=>[b.id,b.name]))}</optgroup></select>
    <div id="installOutput">${installOutput(key)}</div></div>`;
}
modal.addEventListener('change',e=>{
  if(e.target.id==='scope')$('#installOutput').innerHTML=installOutput(e.target.value);
});
function help(){
  return `<div class="detail"><h2>How to use a skill</h2>
    <p>A skill gives TritonAI Harness instructions for a task. This library helps you choose the right one. Your files stay in Harness.</p>
    <h3>1. Find a task</h3><p>Browse by type of work or search for a result like “meeting notes”. A playbook shows how several tasks fit together.</p>
    <h3>2. Install once</h3><p>Choose the standard set or use “Install this skill” for one tool. Restart Harness after installation.</p>
    <button class="text-link" data-setup>See installation steps ${icon('next')}</button>
    <h3>3. Try a skill</h3><p>Open your project in Harness. Send a skill’s example request in chat and supply the file it asks for. For meeting notes, use your saved Zoom transcript.</p>
    ${textLink('transcript-to-meeting-notes','Try Meeting notes')}
    <h3>4. Continue if needed</h3><p>Check “Where it fits” for related playbooks. Review your result before passing it to the next skill.</p></div>`;
}
