/* Gateway category switch. No backend or browser storage. */
(() => {
  const buttons = [...document.querySelectorAll('[data-category]')];
  const heading = document.getElementById('catalog-heading');
  const count = document.getElementById('catalog-count');
  const sections = { classics: document.getElementById('catalog-classics'), universes: document.getElementById('catalog-universes') };
  function select(category) {
    for (const [key, section] of Object.entries(sections)) section.hidden = key !== category;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.category === category));
    heading.textContent = category === 'classics' ? 'SELECT YOUR TABLE' : 'SELECT YOUR WORLD';
    count.textContent = category === 'classics' ? '03 / CLASSICS' : '03 / SIMULATIONS';
  }
  buttons.forEach(button => button.addEventListener('click', () => select(button.dataset.category)));
  select('universes');
})();
