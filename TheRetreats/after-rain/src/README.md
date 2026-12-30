# After Rain

A first-person room for Poker Universe, set in an imagined Tokyo apartment at 02:17 AM. No account, analytics, database or external runtime assets. Host the after-rain folder as a static site over HTTPS or localhost. All URLs are relative, so a subfolder works too. Opening the HTML via file:// may block the room geometry.

Click Enter apartment to start sound. Drag to look around. Walk with WASD, arrows or the touch joystick. Click markers or press E to interact. R opens room controls. The controls in the top right include shortcuts for changing seats, visiting the balcony and returning inside. The interface fades away after eight seconds of rest. Tap or move the mouse to bring it back.

## Record player

Place `track-1.wav` and `track-2.wav` next to `index.html` in `TheRetreats/after-rain/`. Use PCM WAV and keep the filenames lowercase. No rebuild is required for audio updates. Leave `rain.mp3` in place for the independent rain ambience.

Open Room controls → Record player or interact with the turntable. Choose a starting track. At the end of each track the other one plays. If only one file is playable, that track repeats. If neither file is playable the room stays on rain alone. Tap either track to retry after adding files.

## Development

The parent directory contains the ready-to-play room. From this src directory, run node check.mjs after building. To change the JS or software renderer, install dependencies with npm install and run npm run build. Three.js uses the GPU when available. Append ?software to the URL to test the WebAssembly path. The second path renders fewer pixels when the player moves and resolves a sharper view on stopping.

The optional rebuild.sh regenerates the baked Cycles assets. Run it from this src directory with Blender 4.3.2, Python 3, scipy, xatlas, numpy, g++ and FFmpeg installed. It replaces the geometry and lighting maps. The model buffers store unindexed triangles, each vertex with x, y, z, u, v float32 values. The apartment has two baked light states. The floor and windows use mirrored camera passes. Beads move in glass coordinates and sample the view for refraction. The software renderer uses simplified rain and skips reflection passes until the camera stops. The floor lamp, vinyl and sliding panel are separate meshes.

The jDeaMouse logo belongs to the project owner. Three.js license is included in the parent directory. Rain and Two Seventeen are original generated audio for this room.


## Skyline credit

[Tokyo Tower, Minato City](https://commons.wikimedia.org/wiki/File:Tokyo_Tower,_Minato_City.jpg) by David Kernan, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The photograph was resized, cropped, colour graded and extended for a cylindrical background. The nearby towers are separate 3D geometry. The apartment and view are fictional.
