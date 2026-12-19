const groups = {
  meetings:['Meetings','notes'], projects:['Project setup','folder'], daily:['Daily work','sun'],
  data:['Data analysis','chart'], tableau:['Tableau','tableau'], oracle:['Oracle BI','code']
};
const collections = {
  skills:['Skills',skills,'Skill library','Choose a task to see when to use it and how to run it in TritonAI Harness.'],
  playbooks:['Playbooks',books,'Playbooks','A playbook connects several skills. Open one to follow the steps or choose the outputs you need.'],
  partners:['Third-party',partners,'Third-party skills','Two independently maintained tools work with DIA skills. Each installs differently.']
};
const host=$('#content'), search=$('.search input'), stage=$('#stage'), mobile=$('#mobile');
const openButton=(id,label,cls='')=>`<button class="${cls}" data-open="${id}">${label}</button>`;
const mark=(name,topic)=>`<span class="mark ${topic}">${icon(name)}</span>`;
const textLink=(id,label)=>openButton(id,label+icon('next'),'text-link');
const onPath=s=>books.filter(b=>b.steps.some(([id])=>id===s.id));
const includesTopic=(b,t)=>!t||b.steps.some(([id])=>byId(id).topic===t);
const isBranch=b=>b.branches?'Choose outputs':'Run in order';
const release={production:'Ready for daily use',testing:'Ready to try, may change',development:'Still being built'};
let tab='skills',topic='',featured=0;
$('nav').innerHTML=Object.entries(collections).map(([id,[name,items]])=>
  `<a href="#${id}">${name} <span>${items.length}</span></a>`).join('');
$('#install').insertAdjacentHTML('afterbegin',icon('download'));
$('.search').insertAdjacentHTML('afterbegin',icon('search'));
$('.how').insertAdjacentHTML('afterbegin',icon('book'));
$('.key').innerHTML=Object.entries(release).map(([status,desc])=>
  `<div>${badge({status})}<small>${desc}</small></div>`).join('');
function navigation(){
  const active=search.value.trim()?'search':tab;
  for(const a of $('nav').children){
    if(a.hash==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  const [title,sub]=active==='search'?['Search results','Searching all skills, playbooks and third-party tools.']:
    collections[tab].slice(2);
  $('h1').textContent=title;
  $('#subtitle').textContent=sub;
  const options=[['',['All types','grid']],...Object.entries(groups)]
    .map(([id,[name,glyph]])=>[id,name,glyph,tab==='playbooks'?books.filter(b=>available(b)&&includesTopic(b,id)).length:
      skills.filter(s=>available(s)&&(!id||s.topic===id)).length])
    .filter(([id])=>tab!=='playbooks'||books.some(b=>includesTopic(b,id)));
  $('#topics').innerHTML=options.map(([id,name,glyph,n])=>
    `<button data-group="${id}" aria-pressed="${id===topic}">${icon(glyph)}${name}<span>${n}</span></button>`).join('');
  mobile.innerHTML=options.map(([id,name,,n])=>`<option value="${id}">${name} (${n})</option>`).join('');
  mobile.value=topic;
  $('.groups').hidden=active==='search'||active==='partners';
  $('.key').hidden=$('.stages').hidden=active==='partners';
  if(search.value) $('.search kbd').hidden=true;else $('.search kbd').hidden=false;
}

// An ordered path includes manual tasks. Independent outputs never get arrows between them.
function pathView(book,current=''){
  const steps=sequence(book);
  const nodes=steps.map(({skill,name,option},i)=>{
    const label=(book.branches?'':`<b>${i+1}</b>`)+`<span>${name}${option?'<small>'+option+'</small>':''}</span>`;
    if(!skill)return `<span class="node manual">${label}</span>`;
    return skill.id===current?`<span class="node here" aria-current="step">${label}</span>`:openButton(skill.id,label,'node');
  });
  const start=`<span class="origin">${icon('file')}${handoffs[book.id].input}</span>`;
  const layout=book.branches?'branches':steps.length===4?'long':steps.length===3?'medium':'';
  return `<div class="path ${layout}">${start}${icon('arrow')}
    ${book.branches?'<div class="fork">'+nodes.join('')+'</div>':nodes.join(icon('arrow'))}</div>`;
}
function mapPanel(b,total=0){
  return `<article class="map">
    <div class="mapline"><span>${icon('flow')} ${total?'How skills work together':isBranch(b)}</span>
    ${total>1?`<div class="pager"><button data-shift="-1" aria-label="Previous playbook">${icon('back')}</button>
    <span>${featured+1} / ${total}</span><button data-shift="1" aria-label="Next playbook">${icon('arrow')}</button></div>`:total?'':badge(b)}</div>
    <div class="maptitle">${openButton(b.id,b.name)}${total?badge(b):''}</div>
    <p>${b.description}</p>
    ${pathView(b)}
    <div class="mapbottom">${textLink(b.id,'Open playbook')}${total?'<a href="#playbooks">All playbooks</a>':''}</div>
  </article>`;
}
function itemRow(s,partner=false){
  const count=onPath(s).length;
  const hint=partner?(s.command?'Included with DIA':'Separate install'):
    count?`${count} playbook${count===1?'':'s'}`:'';
  return openButton(s.id,`${mark(s.icon,s.topic)}
    <span class="summary"><strong>${s.name}</strong><small>${partner?s.description:guidance[s.id][0]}</small></span>
    ${hint?`<span class="usage">${icon(partner?'link':'flow')}${hint}</span>`:''}
    ${partner?'':badge(s)}${icon('next')}`,'entry');
}
function groupSection(title,items,partner=false){
  return `<section class="collection"><h2>${title} <span>${items.length}</span></h2>
    ${items.map(s=>itemRow(s,partner)).join('')}</section>`;
}
const topicTips={
  projects:['new-workspace','plan-my-project','Open the new project folder in Harness before planning.'],
  daily:['clickup-mcp-setup','start-my-day','Connect ClickUp if needed. You’ll also need Outlook for a daily brief.'],
  tableau:['tableau-workbook-intake','tableau-workbook-audit','The audit and dashboard documentation both use the facts file. You can run either one.']
};
function available(item){
  return !stage.value||item.status===stage.value;
}
function render(){
  const q=search.value.trim();
  const canFind=s=>matches({...s,input:[s.input,...(guidance[s.id]||[]),s.source?'third-party':''].join(' ')},q);
  const list=skills.filter(s=>available(s)&&(!topic||topic===s.topic)&&canFind(s));
  // The Skills filter applies to skill rows. The example shows its own playbook stage.
  const plans=books.filter(b=>includesTopic(b,topic)&&(tab==='skills'||available(b))&&canFind(b));
  const others=partners.filter(s=>canFind(s)&&available(s));
  let html='';
  if(q){
    const found=others.filter(x=>!list.some(s=>s.id===x.id));
    if(list.length)html+=groupSection('Skills',list);
    if(plans.length)html+='<h2 class="searchhead">Playbooks</h2>'+plans.map(b=>mapPanel(b)).join('');
    if(found.length)html+=groupSection('Third-party',found,true);
  }else if(tab==='partners'){
    html=partners.map(s=>`<article class="partner">${mark(s.icon,s.topic)}<div><h2>${s.name}</h2>
      <p>${s.description} ${s.command?'Install it alone or with the standard set.':'Install separately when Map a process asks for approval.'}</p>
      ${textLink(s.id,s.command?'Use Tableau AI':'See installation steps')}</div></article>`).join('');
  }else if(tab==='playbooks'){
    html=plans.map(b=>mapPanel(b)).join('');
  }else{
    if(plans.length&&list.length){
      featured=featured%plans.length;
      html=mapPanel(plans[featured],plans.length);
    }else if(topicTips[topic]&&!stage.value){
      const [a,b,tip]=topicTips[topic];
      html=`<article class="map"><div class="mapline"><span>${icon('link')} Related skills</span></div>
        <div class="path">${openButton(a,byId(a).name,'node')}${icon('arrow')}${openButton(b,byId(b).name,'node')}</div><p>${tip}</p></article>`;
    }
    for(const [id,[title]] of Object.entries(groups)){
      const items=list.filter(s=>s.topic===id);
      if(items.length)html+=groupSection(title,items);
    }
  }
  host.innerHTML=html||`<div class="empty"><h2>No matches</h2><p>${stage.value?'Nothing in this group is at the selected stage.':'Try a different search or type of work.'}</p><button class="text-link" data-reset>${stage.value?'Show all stages':'Clear filters'}</button></div>`;
  $('#found').textContent=q?host.querySelectorAll('.entry,.map').length+' results':'';
}
function switchTab(key){
  tab=Object.hasOwn(collections,key)?key:'skills';
  topic=search.value='';featured=0;
  stage.value=tab==='skills'?stage.querySelector('option[selected]').value:'';
  navigation();render();window.scrollTo(0,0);
}
function selectGroup(key){
  topic=key;mobile.value=key;featured=0;
  for(const b of $('#topics').children)b.setAttribute('aria-pressed',b.dataset.group===key);
  render();window.scrollTo(0,0);
}
mobile.onchange=()=>selectGroup(mobile.value);
stage.onchange=()=>{featured=0;navigation();render();window.scrollTo(0,0)};
search.oninput=()=>{topic='';stage.value='';featured=0;navigation();render()};
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!modal.open&&document.activeElement!==search&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
    e.preventDefault();search.focus();
  }
});
window.addEventListener('hashchange',()=>switchTab(location.hash.slice(1)));
document.addEventListener('click',e=>{
  const a=e.target.closest('a');
  if(a?.hash&&a.hash===location.hash&&!a.target)switchTab(a.hash.slice(1));
  const b=e.target.closest('button');
  if(!b)return;
  const d=b.dataset;
  if('group' in d)selectGroup(d.group);
  if('reset' in d){
    if(stage.value){stage.value='';stage.onchange()}
    else switchTab(tab);
  }
  if(d.shift){
    const n=books.filter(x=>includesTopic(x,topic)).length;
    featured=(featured+Number(d.shift)+n)%n;
    render();host.querySelector('[data-shift="'+d.shift+'"]').focus({preventScroll:true});
  }
  if(d.open)openTool(d.open);
  if('help' in d)show(help());
});
$('main').insertAdjacentHTML('afterbegin','<span class="sr" role="status" id="found"></span>');
switchTab(location.hash.slice(1));
