import { multiplayer } from './multiplayer.js';

const dialog = document.getElementById('universe-lobby');
const trigger = document.getElementById('join-universe');
const status = document.getElementById('lobby-status');
const list = document.getElementById('waiting-games');
const refresh = document.getElementById('refresh-lobby');
const explore = document.getElementById('lobby-explore');
const games = new Map([['capitalism','CAPITALISM'], ['war','WAR'], ['black-or-red','BLACK OR RED']]);
let request = 0;

async function loadLobby() {
    const current = ++request;
    list.replaceChildren();
    list.hidden = true;
    if (!multiplayer.configured) {
        status.textContent = 'Online matchmaking is not connected yet. Waiting games from all universes will appear here once the service is available.';
        refresh.disabled = false;
        return;
    }
    refresh.disabled = true;
    status.textContent = 'Checking waiting games…';
    try {
        const rooms = await multiplayer.listWaiting(null);
        if (current !== request || !dialog.open) return;
        if (!Array.isArray(rooms)) throw new Error('Invalid lobby response.');
        const waiting = rooms.filter(room => room && games.has(room.gameId) && room.status === 'waiting' && Number.isInteger(room.playerCount) && Number.isInteger(room.capacity) && room.playerCount >= 1 && room.playerCount < room.capacity);
        for (const room of waiting) {
            const row = document.createElement('li');
            const title = document.createElement('strong');
            const detail = document.createElement('span');
            title.textContent = games.get(room.gameId);
            detail.textContent = `${room.playerCount} / ${room.capacity} players · Waiting`;
            row.append(title, detail);
            list.append(row);
        }
        list.hidden = waiting.length === 0;
        status.textContent = waiting.length ? 'Waiting games found. Joining rooms will be enabled when match handoff is implemented.' : 'No waiting games right now.';
    } catch {
        if (current === request && dialog.open) status.textContent = 'Unable to retrieve waiting games. Try refreshing the lobby.';
    } finally {
        if (current === request) refresh.disabled = false;
    }
}
trigger.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
    loadLobby();
});
refresh.addEventListener('click', loadLobby);
explore.addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
    ++request;
    refresh.disabled = false;
    trigger.focus({ preventScroll: true });
});
