// Live, read-only PU Credits. Never cache balances in browser storage.
window.PUWallet = Object.freeze({
  async read() {
    const token = sessionStorage.getItem('poker-universe.session.v1') || '';
    if (!token) throw new Error('Sign in to access your wallet.');
    const response = await fetch('https://fbkftuscwsghpxgeqgqk.supabase.co/functions/v1/poker-universe-wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-pu-session': token },
      body: JSON.stringify({ action: 'get' }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000)
    });
    if (sessionStorage.getItem('poker-universe.session.v1') !== token) throw new Error('Session changed.');
    if (response.status === 401) throw new Error('Session expired. Please sign in again.');
    if (!response.ok) throw new Error('Wallet temporarily unavailable. Try again.');
    const data = await response.json();
    if (!Number.isSafeInteger(data.balance) || data.balance < 0 || typeof data.user_id !== 'string' || !Array.isArray(data.activity)) throw new Error('Wallet unavailable. Try again.');
    return data;
  }
});
