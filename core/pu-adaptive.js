/* Responsive navigation, shared by Gateway, Lounge, account and room pages. */
const header = document.querySelector('body > header');
const nav = header?.querySelector('nav');
if (header && nav) {
  header.classList.add('pu-adaptive-header');
  nav.id ||= 'pu-site-nav';
  const menu = document.createElement('button');
  menu.type = 'button'; menu.className = 'pu-nav-toggle';
  menu.textContent = 'Menu ☰'; menu.setAttribute('aria-expanded', 'false');
  menu.setAttribute('aria-controls', nav.id);
  nav.before(menu);
  const close = () => { menu.setAttribute('aria-expanded','false'); header.classList.remove('nav-open'); };
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open)); header.classList.toggle('nav-open',open);
  });
  nav.addEventListener('click', e => { if (e.target.closest('a,[data-panel]')) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && header.classList.contains('nav-open')) { close(); menu.focus(); } });
  document.addEventListener('click', e => { if (!header.contains(e.target)) close(); });
  matchMedia('(max-width: 760px)').addEventListener('change', close);
}
const lounge = document.querySelector('.pu-lounge-page');
if (lounge) {
  const tabs = [...lounge.querySelectorAll('[data-lounge-tab]')];
  const grid = lounge.querySelector('#online');
  for (const tab of tabs) tab.addEventListener('click', () => {
    grid.dataset.view = tab.dataset.loungeTab;
    for (const item of tabs) item.setAttribute('aria-pressed', String(item === tab));
    if (tab.dataset.loungeTab === 'chat') {
      const list = document.getElementById('messages');
      requestAnimationFrame(() => { list.scrollTop = list.scrollHeight; });
    }
  });
}
