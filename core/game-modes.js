/* Shared accessible mode chooser. Theme and game-specific actions belong to each game. */
export function setupGameModes({ dialog, triggers, onSinglePlayer, onMultiplayer }) {
  if (!dialog || !triggers.length) throw new Error('Mode menu is missing.');
  const menu = dialog.querySelector('[data-mode-menu]');
  const waiting = dialog.querySelector('[data-mode-waiting]');
  const single = dialog.querySelector('[data-mode="single"]');
  const multi = dialog.querySelector('[data-mode="multi"]');
  const cancel = dialog.querySelector('[data-mode-cancel]');
  const status = dialog.querySelector('[data-waiting-status]');
  let opener = null;
  let focusBoard = false;
  function reset() {
    menu.hidden = false;
    waiting.hidden = true;
    status.textContent = '';
  }
  for (const trigger of triggers) {
    trigger.addEventListener('click', () => {
      opener = trigger;
      focusBoard = false;
      reset();
      if (!dialog.open) dialog.showModal();
      single.focus();
    });
  }
  single.addEventListener('click', () => {
    focusBoard = true;
    dialog.close('single');
    onSinglePlayer();
  });
  multi.addEventListener('click', () => {
    menu.hidden = true;
    waiting.hidden = false;
    // At this stage onMultiplayer returns an honest preview status, not a room.
    status.textContent = onMultiplayer();
    cancel.focus();
  });
  cancel.addEventListener('click', () => {
    reset();
    single.focus();
  });
  dialog.addEventListener('close', () => {
    reset();
    if (!focusBoard) opener?.focus();
    focusBoard = false;
  });
}
