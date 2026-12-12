import { setupGameModes } from '../../core/game-modes.js';
import { llm } from '../../AI/llm.js';
import { multiplayer } from '../../core/multiplayer.js';

const board = document.getElementById('live-battle');
const heading = document.getElementById('battle-title');
const modeStatus = document.getElementById('battle-mode-status');
const back = document.querySelector('[data-return-brief]');
const triggers = document.querySelectorAll('[data-start-game]');
const scrollBehavior = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

setupGameModes({
  dialog: document.getElementById('game-mode-dialog'),
  triggers,
  onSinglePlayer() {
    board.hidden = false;
    modeStatus.textContent = llm.configured
      ? 'Single Player selected. Training board only; match engine not connected.'
      : 'Single Player selected. Training board only; AI opponent not connected.';
    heading.focus({ preventScroll: true });
    board.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  },
  onMultiplayer() {
    board.hidden = true;
    return multiplayer.configured
      ? 'Lobby preview. Live room creation is not enabled on this page yet.'
      : 'Waiting screen preview. Online matchmaking is not connected; no room has been created.';
  }
});
back.addEventListener('click', () => {
  board.hidden = true;
  triggers[0].focus({ preventScroll: true });
  triggers[0].scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
});
