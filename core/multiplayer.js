/* Shared matchmaking interface. A future server adapter provides authoritative rooms. */
export function createMultiplayerClient({ transport = null } = {}) {
  const call = async (method, args) => {
    if (!transport || typeof transport[method] !== 'function') {
      throw new Error('Online matchmaking is not connected.');
    }
    return transport[method](args);
  };
  return Object.freeze({
    configured: Boolean(transport),
    listWaiting: (gameId = null) => call('listWaiting', { gameId }),
    createRoom: (gameId) => call('createRoom', { gameId }),
    joinRoom: (roomId) => call('joinRoom', { roomId }),
    leaveRoom: (roomId) => call('leaveRoom', { roomId }),
    watchRoom(roomId, onChange, onError) {
      if (!transport || typeof transport.watchRoom !== 'function') {
        throw new Error('Online matchmaking is not connected.');
      }
      // Adapter must return an unsubscribe function and send authoritative updates.
      return transport.watchRoom({ roomId, onChange, onError });
    }
  });
}
// No localStorage room list: it cannot represent other players' devices.
export const multiplayer = createMultiplayerClient();
