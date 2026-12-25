# Poker Universe — Grand Plaza v0.16
## Update from verified GitHub commit
Baseline: `72f6100d2ccf383a435c56d5e1264231c0e1c704` (Grand Plaza v0.11).

This package contains only added and modified files. Extract at the root of
Poker-Universe, preserve directory paths, replace existing files, and commit.
Do not delete other files. No npm install or build step. GitHub Pages runs
the original native HTML/CSS/JavaScript.

### Included phases
- v0.12: remove the ivory plaque behind the existing transparent jDeaMouse mark
  in the Grand Plaza header, popup headers, game pages, and company wall sign.
  The original PNG has not been changed.
- v0.13: perspective-projected first-person arrival, six original plaza game
  banners, timed narration subtitles, animated hall walk, fade to black.
  Begin with narration or choose silent mode. Signed-in players with a verified
  session can skip. The entrance runs on each full opening of the homepage.
- v0.14: enter, create, sign in, guest, and recover screens. Username only;
  optional chosen six-character alphanumeric passcode (at least one of each),
  or a randomly generated code. Existing longer passcodes remain accepted.
  Recovery uses the existing private recovery code. Codes are not saved to
  localStorage; the account service stores credential digests.
- v0.15: creator includes the actual Gridwright plaza sprite renderer, skin,
  body, hair, top, bottom, shoes, turning and walking preview. Starter appearance
  is persisted to the account and restored on sign-in, including other devices.
  Existing accounts without a character select one the first time.
- v0.16: guest wears a white outfit, displays Guest, can explore, sit, read
  game briefings and speak with attendants. Game starts, room/chat participation,
  shop purchases, gacha, gifts, wardrobe, suggestions and trophy changes require
  a signed-in player. WAR/Black or Red retain their existing game engines
  and desktop/mobile presentation; game-start gating happens at the UI boundary.
  Guest reads of existing Lounge/room services remain allowed where supported.
  Transitions use existing plaza popup animations plus fade/slide entrance sheets.

### Supabase
Already deployed to the existing project, schema `pokeruniverse`:
* Table `pokeruniverse.player_characters` (references existing users, RLS on,
  no direct anon/authenticated/service-role client grants).
* New edge function `poker-universe-character` verifies the existing custom
  session token before reading or creating the caller's starter appearance.
  Its session authentication is custom; gateway JWT check is disabled for this
  function only, matching the existing custom account service pattern.

The corresponding migration and edge source are included for version control.
No existing auth, community, lounge, rooms, cron or other schema/config was
modified. Do not redeploy the existing account function. Do not run the
migration again unless deploying a separate environment.

### Narration
Copy your Suno speech recording to `assets/audio/plaza-arrival.mp3`.
The detailed script is in `assets/audio/ARRIVAL-AUDIO.md`. Fallback is silent
31-second cinematic. Actual audio duration drives timing once supplied. Cue
fractions can be tuned in `entrance/timing.js` after listening to the recording.
Sound requires a browser user gesture, hence the Begin experience button.

### Scope and pending systems
- Existing tab-scoped login sessions remain as-is, not extended to permanent login.
- The starter character is account-persistent, not the entire game economy.
  Plaza credits, cosmetics, gifting to simulated bots and demo trophy displays
  remain local prototypes. Local data is now keyed by the authenticated player ID;
  pre-v0.16 unassigned shared browser data is left untouched and not imported
  automatically. Guests do not get a persistent inventory.
- Guests are gated on the client for local single-player games; this is not a
  server-authoritative anti-cheat system. Existing room/chat endpoints already
  require authenticated sessions for writes. Classic gameplay engines are
  still as previously implemented; this is not a multiplayer-engine release.
- No speech recording is included; no new music was generated.
- Original sprites and their license/attribution are retained in existing files.

### Verification
- JS syntax checks for all changed scripts.
- Native Canvas render of the actual hallway posters at 1366×768 and 390×844.
- Full plaza initialization with existing sprite textures in Canvas test:
  player/Guest identities, account-level local storage, character preview.
- Mocked account flow: register, change passcode, code acknowledgement, create
  persisted appearance, login, logout, guest.
- Deployed edge function verified public caller with no or invalid session
  receives HTTP 401. Verified RLS and no direct client SELECT privileges.
- A full interactive browser test was not possible because the local Chromium
  launcher had no browser executable. Actual registered-account login and mobile
  touch UI should be tested on GitHub Pages after commit.

### Quick acceptance test after GitHub Pages updates
1. Open site in a new tab. Begin silently; check banners, subtitles, fade.
2. Select Guest; verify Guest and white outfit, walk/sit, interact with an
   attendant. Try wardrobe and a WAR/BoR game start: sign-in prompt.
3. Sign in with the existing account; select starter character if prompted.
   Reload, use Skip entrance; confirm same appearance and username.
4. Open a new account only if desired. Verify code acknowledgement before entry.
5. Test real Lounge messages, waiting rooms, and community office as before.
6. Check phone portrait/landscape; verify desktop game banners remain unchanged.
7. Add narration MP3 and confirm subtitles against the recording.
