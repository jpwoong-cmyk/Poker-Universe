/* Shared AI opponent gateway. The server owns API credentials; the engine owns rules. */
export function createLLMClient({ endpoint = '', testSecret = '', fetcher = globalThis.fetch } = {}) {
  return Object.freeze({
    configured: Boolean(endpoint),
    async chooseAction({ gameId, observation, legalActions, signal }) {
      if (!endpoint) throw new Error('AI opponent is not connected.');
      if (typeof gameId !== 'string' || !gameId || !Array.isArray(legalActions) || !legalActions.length || legalActions.some(a => !a || typeof a.id !== 'string' || !a.id) || new Set(legalActions.map(a => a.id)).size !== legalActions.length) {
        throw new Error('The game must supply a game ID and unique legal action IDs.');
      }
      // Only provide the opponent's permitted observation, never hidden human cards.
      const response = await fetcher(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...(testSecret ? { Authorization: `Bearer ${testSecret}` } : {}) },
        body: JSON.stringify({ gameId, observation, legalActions }), signal
      });
      if (!response.ok) throw new Error(`AI request failed (${response.status}).`);
      const result = await response.json();
      const chosen = legalActions.find(action => action.id === result?.actionId);
      if (!chosen) throw new Error('AI returned an illegal action.');
      return chosen; // The caller must validate again against current authoritative state.
    }
  });
}
// Future configuration: set a public Worker endpoint, NOT an API key.
export const llm = createLLMClient();
