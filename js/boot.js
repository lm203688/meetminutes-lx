/* Skeleton boot: reads window.PRODUCT_CONFIG, loads enabled modules, builds the tab nav. */
const config = window.PRODUCT_CONFIG;
const mount = document.getElementById('module-mount');
const nav = document.getElementById('nav');
const tabs = [];

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

for (const id of config.modules) {
  const def = await import('./modules/' + id + '.js');
  const api = def.MODULE;
  api.init && api.init({ config, tab: id, mount });
  tabs.push(api);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.tab = id;
  btn.textContent = api.title || id;
  nav.appendChild(btn);
}

let current = config.primaryTab || config.modules[0];

function render() {
  mount.innerHTML = '';
  const api = tabs.find((t) => t.id === current);
  if (!api) return;
  nav.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tab === current));
  if (typeof api.render === 'function') api.render(mount);
}

nav.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  current = b.dataset.tab;
  render();
});

window.addEventListener('offline', () => { window.__offline && window.__offline(); });
render();
