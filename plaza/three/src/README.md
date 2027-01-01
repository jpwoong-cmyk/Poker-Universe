# Fifty 2 Grand Plaza

This branch serves the 3D Plaza at the existing index page. Use the whole game repository over HTTP or HTTPS. The integration ZIP contains only the changes to the game. Keep the existing assets, game folders and service configuration.

## Development

The checked-in bundle and WebAssembly are ready for a static host. Developers changing the renderer can run these commands from this directory with Node 22 or later.

```sh
npm ci
node verify.mjs
sh build.sh
```

The app loads the controller in `../../plaza.js`. It owns accounts, saved position, seats, stair motion, crowd, chat, multiplayer presence, shops and venue actions. The renderer consumes that state once per frame. Avoid creating another network loop in the renderer. Server verification and wallet behaviour remain in their current services.

- `scene.js` handles the camera, world, character meshes, attachments, WebGL quality, interaction targets and labels.
- `materials.js` paints the original signs, animated banner and floor textures.
- `software.js` and `soft.ts` provide a software 3D renderer for browsers without an accelerated WebGL2 context. WebGL2 is needed for high quality modes. Performance on the software path depends on the CPU.
- `../cast.bin` contains packed character geometry. `../view.css` styles labels, controls and graphics preferences.
- `verify.mjs` checks build and catalogue compatibility, seat pose geometry and quality settings. It reads selected world definitions from the current controller. Recheck the selected definitions when reorganising that file.

## Use

Drag to turn. Use the wheel or pinch to zoom. Click or tap a name, a character, an object or open floor. WASD and arrow keys move relative to the camera. E or the mobile action button interacts. Fit map gives an overhead 3D view. The graphics button offers Auto, Performance, Balanced, High and Max on supported hardware. The account portraits, wardrobe previews and map retain their original artwork.

## Asset credits

Skyline texture adapted from [Tokyo Tower, Minato City](https://commons.wikimedia.org/wiki/File:Tokyo_Tower,_Minato_City.jpg) by David Kernan. Resized and encoded as WebP. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The game also displays attribution in Graphics. See the adjacent Three.js licence.

## Character styles

Run `blender -b -t 2 --python-exit-code 1 -P styles.py` here to regenerate `../styles.bin`. Update the byte count in `scene.js` if the mesh size changes, then rebuild. The original character meshes in `cast.bin` still provide the Classic head and existing cuts. Both 3D and portrait rendering use the same style definitions. The creator uses the original build IDs for compatibility.

Run `node tests/character-starters.mjs` from the repository root with Node 24 to check the creator options against the character function using an in-memory test session. When adding options, deploy the compatible character validator before publishing the client.

## PETS companions

Run `blender -b -t 2 --python-exit-code 1 -P companions.py` here to regenerate `../companions.bin`. If the file size changes, update its expected byte count in `scene.js`. Run `node verify.mjs`, `node pets.test.mjs`, then `sh build.sh`. The shop, holograms and Plaza use the same seven models. Greetings and idle affection are simulated locally.

From the repository root, run `CHROME=/path/to/chromium node tests/pet-load.cjs` with Playwright installed for a 20-player desktop and mobile viewport comparison. The default exercises the CPU fallback. Set `GL=1` for a SwiftShader check. Neither mode measures physical phone GPU performance. Set `PET_BASE` to a directory containing the previous view.js, robot-pets.js and cosmetic-catalog.js for the baseline.
