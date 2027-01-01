# Fifty 2 • Grand Plaza 3D • RC1

Staging only. The baseline was `32c59f8`. No schema, account, payment, deployment or server configuration changes are included. **The inherited service URLs still point to the live project.** Serving this branch as-is does not isolate accounts. During testing, a local runner intercepted browser traffic, routed supported API calls to local handlers and prevented external service requests.

## Fixes to verify on each future build

1. With both players ready, start WAR during a pending room poll. The host button used to disable between pointer down and pointer up. One press should now send one start request. A slow response from the previous poll must leave the new match alone. Repeat with Black or Red and each Classic.
2. Interrupt a character download. The client retries the asset once. With a second failure or a partial file, players can reload or try software 3D without overwriting their preferred GPU setting. Session and wallet requests are outside this retry logic.
3. Regenerating the WebAssembly rasterizer or character geometry requires updating the byte counts where each asset is read. Run the verifier after building.

## Local results

| Coverage | Result |
|---|---|
| Browser profiles | Chromium desktop 1366 × 768 and touch emulation 390 × 844. Software 3D flow and separate WebGL2 frame checks using SwiftShader with a test driver override. |
| Plaza | Guest entry, character selector, movement, interaction, seats, stairs, phone, room panels, graphics menu and reset passed. Geometry checks covered 82 catalogue items, 127 build combinations, 10 visitors, 10 hosts, 54 seats and 20 viewport/quality pairs. |
| Recovery | Both profiles exercised failed and truncated model downloads, retry controls and recovery after a failed WebAssembly download. |
| Account | Four local accounts registered, signed out, invalidated their sessions and signed back in. The desktop and touch forms loaded their own characters and zero starting balances. |
| Browser multiplayer | Desktop hosted WAR inside the Plaza and both browsers received five cards. A separate touch host opened all five games with desktop peers. All 14 browser seats reached a hand or scoreboard. |
| Handler multiplayer | WAR and Black or Red with two seats, Big Two with four, Ban Luck and In-Between with three. Ran all five to completion, checked ready and host restrictions, hidden opposing duel hands, and final revision agreement. |
| Rules | 300 simulated Classics matches, 20 duel simulations, reward checks, nine-tile rank and refresh tests, and five poll timing regressions passed. No paid model calls. |
| Lounge and decks | A second account received a local message. Leaving cleared it. Two concurrent attempts to buy the same 150 PU deck charged once and equipping succeeded. |
| MerryGo@Round | Local cabin SQL tests used fixtures for appearance and blocks. Two Chromium clients used synthetic microphones and loopback-only STUN. Both received audio with nonzero energy and mute controls toggled. |
| Boot and Retreats | Landscape boot finished. Portrait boot hit its timeout under concurrent rendering load and finished on a standalone rerun. Both profiles entered After Rain, Forest Walk and the MerryGo@Round preview. Forest ambient assets were present on the successful pass. These are entry checks only. |
| Fixtures | Plaza presence and cosmetics used local stand-ins. UI checks covered guest restrictions, teddy, deck selection, robot equipment and expiry. |

The isolated runner used PostgreSQL on loopback and loaded repository handlers in Node with a local Deno adapter. The browser and database runs above are recorded results. The commands below repeat the in-repository automated checks only.

```sh
node tests/classics.mjs
node tests/duels.mjs
node tests/rewards.mjs
npm install --prefix TheRetreats/forest-walk --no-package-lock
node --test tests/start-during-sync.mjs tests/nine-down.mjs TheRetreats/forest-walk/tests/*.js
cd plaza/three/src
npm ci
sh build.sh
node verify.mjs
```

## Still required for launch sign-off

- Check physical phones, iOS Safari, actual GPU performance, prolonged play, GPU context restoration and production media playback.
- Test a separately isolated deployment with its own service configuration, access policies and full backend. Confirm cross-network presence, invites, private messaging, gifts, trades, cosmetics, community submissions, machine queues, Nine Down payouts and hosted AI.
- Test direct voice across different networks, including mobile data. The local test cannot establish whether two distant players can connect.
