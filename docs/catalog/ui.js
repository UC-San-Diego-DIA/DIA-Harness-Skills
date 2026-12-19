const $ = selector => document.querySelector(selector);
const paths = {
  history:'M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7m2-5v5l3 2',
  folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 10h18',
  list:'M3 6l2 2 3-4m3 2h10M3 13l2 2 3-4m3 2h10M4 20h2m5 0h10',
  link:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h5',
  notes:'M4 4h16v13l-5 4H4zM15 21v-5h5M8 9h8m-8 4h4M8 2v4m8-4v4',
  tableau:'M12 7v10m-5-5h10M4 10v4m-2-2h4m14-2v4m-2-2h4M12 2v4m-2-2h4m-2 14v4m-2-2h4M5 4v3M3.5 5.5h3M19 4v3m-1.5-1.5h3M5 17v3m-1.5-1.5h3M19 17v3m-1.5-1.5h3',
  code:'M7 6l-5 6 5 6m10-12 5 6-5 6M14 3l-4 18',
  flow:'M9 3h6v5H9zM2 16h7v5H2zm13 0h7v5h-7zM12 8v4m-7 4v-4h14v4',
  chart:'M4 20v-7h3v7zm7 0V4h3v16zm7 0V9h3v11z',
  table:'M3 4h18v16H3zM3 10h18m-18 5h18M10 10v10',
  book:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  arrow:'M4 12h16m-6-6 6 6-6 6', next:'M9 5l7 7-7 7',back:'M20 12H4m6 6-6-6 6-6',
  copy:'M8 8h12v13H8zM4 16V3h12', close:'M6 6l12 12M18 6 6 18',out:'M6 18 18 6M7 6h11v11',
  save:'M6 3h12v18l-6-4-6 4z',grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5'
};
function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
}
function badge(item) {
  return `<span class="badge ${item.status||'external'}">${item.status||'Separate install'}</span>`;
}
const externalLink = (url,label) => `<a href="${url}" target="_blank" rel="noopener">${label} ${icon('out')}</a>`;
const lookup = key => [...books,...partners,...skills].find(x => x.id === key);
function copier(value,label) {
  return `<div class="copyline"><code>${value}</code><button class="primary" data-copy>${icon('copy')} ${label}</button><span role="status"></span></div>`;
}
const modal = document.createElement('dialog');
modal.setAttribute('aria-labelledby','detail-title');
document.body.append(modal);
const historyStack = [];
function show(html) {
  if (modal.open) historyStack.push({body:modal.firstElementChild, focus:document.activeElement, y:modal.scrollTop});
  const panel = document.createElement('div');
  panel.innerHTML = `<div class="modalnav">${historyStack.length?'<button data-back>'+icon('back')+' Back</button>':''}
    <button data-close aria-label="Close">${icon('close')}</button></div>${html}`;
  panel.querySelector('h2').id='detail-title';
  modal.replaceChildren(panel);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  modal.querySelector('[data-close]').focus();
}
function closeModal() {
  const previous = historyStack.pop();
  if (!previous) return modal.close();
  modal.replaceChildren(previous.body);
  modal.scrollTop = previous.y;
  previous.focus.focus({preventScroll:true});
}
modal.addEventListener('cancel',e=>{e.preventDefault();closeModal()});
modal.addEventListener('close',()=>{historyStack.length=0;modal.replaceChildren()});
modal.addEventListener('click',e=>{if(e.target===modal) modal.close()});
async function copyText(button) {
  const code = button.previousElementSibling;
  const result = button.nextElementSibling;
  try {
    await navigator.clipboard.writeText(code.textContent);
    result.textContent = 'Copied. Paste into Harness.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    result.textContent = 'Text selected. Press Ctrl+C or use Copy.';
  }
  setTimeout(()=>result.textContent='',4500);
}
document.addEventListener('click',event=>{
  const b = event.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-copy')) copyText(b);
  if (b.hasAttribute('data-setup')) show(setup(b.dataset.setup));
  if (b.hasAttribute('data-close')) modal.close();
  if (b.hasAttribute('data-back')) closeModal();
});
