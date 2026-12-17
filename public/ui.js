import {icons} from '/icons.js';

const poolIcons = {
  'pool-teams': '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  'pool-rounds': '<path d="M8 4h8v5a4 4 0 01-8 0V4zM12 13v4M8 20h8M10 17h4"/>',
  'pool-news': '<path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/>',
  'pool-discussion': '<path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/><path d="M19 9h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v2.5L16 18h-3"/>',
  'pool-info': '<circle cx="12" cy="12" r="9" stroke-width="2"/><path d="M12 11v5M12 8h.01" stroke-width="2.2"/>',
};

export function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
export function draw(name) {
  const nodes=icons[name] || [];
  const markup=poolIcons[name] ?? nodes.map(([tag,attributes])=>'<'+tag+' '+Object.entries(attributes).map(([key,value])=>key+'="'+escape(value)+'"').join(' ')+'/>').join('');
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(poolIcons[name]?'1.9':'2')+'" stroke-linecap="round" stroke-linejoin="round">'+markup+'</svg>';
}
export function linkify(value) {
  return value.split(/(https:\/\/[^\s]+)/).map((part,i)=>i%2?
    '<a target="_blank" rel="noopener noreferrer" href="'+escape(part)+'">'+escape(part)+'</a>':escape(part)).join('');
}
export function read(key,fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}
export function save(key,value) {
  try { localStorage.setItem(key,JSON.stringify(value)); }
  catch { /* Storage can be disabled by the browser. */ }
}
export function setupThemeControl(button) {
  function apply(theme) {
    document.documentElement.dataset.theme = theme;
    button.innerHTML = draw(theme === 'dark' ? 'sun' : 'moon');
    button.setAttribute('aria-pressed', String(theme === 'dark'));
  }
  apply(read('pool-theme','dark'));
  button.addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    save('pool-theme', theme);
    apply(theme);
  });
}
export function countdown(deadline, now=Date.now()) {
  let seconds=Math.max(0,Math.floor((Date.parse(deadline)-now)/1000));
  const parts=[86400,3600,60,1].map(divisor=>{
    const value=Math.floor(seconds/divisor);
    seconds%=divisor;
    return String(value).padStart(2,'0');
  });
  return {parts,compact:parts[0]+'d '+parts.slice(1).join(':')};
}

