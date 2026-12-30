# MerryGo@Round

Open Places → Retreat → MerryGo@Round from the Grand Plaza. Guest mode provides a local solo preview. Signed-in players see eight independently timed cabins. Four riders can share a five-minute loop, with late arrivals joining the existing clock. If all four seats empty, the next passenger starts a new ride. The camera shows the other riders using the Plaza sprite renderer in the parent window.

## Build

From this directory with Three.js 0.171.0 and esbuild 0.28.2 available, run

    esbuild src/main.js --bundle --minify --format=esm --outfile=app.js

The deployment serves the committed bundle and the existing After Rain skyline. See the in-room info panel for the image credit. WebGL 2 provides the animated view. Browsers without WebGL 2 show a static waterfront photo.

## Service

Apply the pu_merry_go_round migration once after the Plaza Phone and cosmetics migrations. It uses existing pg_cron for transient data cleanup. Deploy poker-universe-wheel with gateway JWT verification disabled because it authenticates Poker Universe sessions itself. Never put a session in a URL. See the function tests directory for rollback-only database checks.

No audio is sent through Supabase. With consent, WebRTC uses Google STUN for direct connections. Participants can learn one another's network addresses. Handshakes expire after 25 seconds and the cleanup job runs once a minute. The ride has no recording function. No TURN credentials are bundled. On restrictive networks a rider may need another network. The wheel remains available without voice.

## Release check

Use separate accounts on two devices over HTTPS. Join the same cabin, compare clocks and check the other person's clothing. Join voice on both devices and enable one microphone. Check the speaking indicator, local mute and unmute, background mic shutdown and early exit. Check that a different cabin receives no voice. Confirm automatic docking and return to the Plaza.
