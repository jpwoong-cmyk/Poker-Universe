# Poker Universe — v0.17 Live PU Credits

Baseline: GitHub commit `f476d4cb64a4e3763ae1cf65c53ce60693ea3c69` (v0.16).
The four changed/new frontend files are based on the matching Git blobs.

## Commit
Extract the ZIP to the root of Poker-Universe, retaining directory paths.
Replace `index.html`, `plaza/plaza.css`, `plaza/plaza.js`; add
`plaza/wallet.js`. Commit the accompanying Supabase migration and edge
function source for version control. They are already deployed; do not
re-run the migration on the same project. No other files need replacement.

## What changes
- Header now says PU Credits. Clicking it opens the wallet and recent activity.
- Registered users start with zero. Existing accounts were given empty wallets;
  new accounts obtain one on their first authenticated wallet request.
- The wallet balance is calculated server-side from the credit ledger.
- No browser-local credit values are read, stored, or converted. The old
  local demo inventory is not imported. Starter items and the existing
  server-persisted character are retained; old local demo data is left unused.
- Guests have no wallet. The UI displays an unavailable state rather than
  presenting a false zero if the server cannot be reached.
- Shop and capsule previews remain visible, but purchases, capsule opening,
  gifting and game rewards are deliberately not enabled. Starter clothing
  can still be equipped. Demo trophy displays remain separate from currency.
- Reward rates, persistent inventory, secure spending and admin adjustments
  remain future work. No user can currently mint or spend credits through
  the frontend.

## Database (already deployed)
- `pokeruniverse.player_wallets`
- `pokeruniverse.credit_ledger`
- Dedicated `poker-universe-wallet` Edge Function at the existing project.

The new tables have RLS enabled and direct grants revoked from public,
anon, authenticated, and service_role. The function validates the existing
custom hashed session, derives the account from it, and only accepts a
read request. It creates an empty wallet if necessary; the balance derives
from ledger entries. No keys or credentials are embedded in the browser.
Future server-side earn/spend commands must serialize transactions by locking
the wallet row, validate nonnegative resulting balance, and enforce idempotency
using the unique account/event key. No client-authored credit amount is accepted.
The RLS-without-policies advisory is intentional for these server-only tables.

No existing authentication, character, lounge, other schemas or project
configuration was modified. The new function alone uses custom session
authentication (gateway JWT verification disabled for this function).

## Verification
- GitHub source hash match for existing changed files.
- JS parser and mocked wallet tests passed: zero balance, old 120 demo credits
  ignored, no local balance persistence, guest wallet hidden, session/account
  mismatch rejected, local spending removed.
- Live database confirmed all existing users have wallets, 0 ledger entries,
  and jdeamouse has a wallet with 0 PU Credits.
- Live edge endpoint rejected missing/invalid sessions (401) and an attempt
  to submit a client-side credit action (400).
- Full browser session and authenticated live endpoint success were not
  exercised using your private credentials. After GitHub Pages updates,
  sign in and check the wallet shows 0 PU Credits, click it for transaction
  history, test a reload and Guest mode, and browse shop previews.
