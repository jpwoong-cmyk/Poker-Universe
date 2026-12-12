document.addEventListener('DOMContentLoaded', () => {
  const startButtons = document.querySelectorAll('[data-start-game]');
  const liveBattle = document.getElementById('live-battle');
  if (!liveBattle || !startButtons.length) return;

  function revealBattlefield() {
    const wasHidden = liveBattle.hasAttribute('hidden');
    liveBattle.removeAttribute('hidden');
    if (wasHidden) {
      liveBattle.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      liveBattle.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  startButtons.forEach(button => button.addEventListener('click', revealBattlefield));
});
