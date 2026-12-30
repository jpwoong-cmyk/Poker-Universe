# Forest Walk

A first-person Japanese maple trail in the Grand Plaza Retreat cabin. The walk follows a looping 112 m section with room to sidestep. It uses WebGL 2. The still view supports listening on devices without WebGL 2. No network services are required beyond static file hosting.

## Controls

- Choose Begin walk to start the soundscape. Use WASD, arrow keys or the touch stick to move relative to the path. Drag to look around. R restores the forward view.
- Space toggles Auto walk. Manual input stops it. E or the nearby seat button lets you sit or stand. Trail controls can take you straight to the bench.
- The top left arrow and Escape return to the Plaza. Open the sliders to adjust the ambient audio or enable reduced motion. Reduced motion removes camera bob, moving foliage and falling leaves.

## Development

Serve the repository root with a static server and open /TheRetreats/forest-walk/. The room shares its controls stylesheet and brand mark with ../after-rain/. Enter through the cabin to test the same-origin iframe handshake and Plaza music handoff.

The browser loads the committed app.js. After editing src/, run npm install, npm test and npm run build here. Commit the rebuilt bundle with the source. Three.js licensing is in THREE-LICENSE.txt.

Movement, ground level, bridge and sound triggers share the coordinates in src/trail.js. src/move.js measures stride distance independently of frame rate. The forest is batched in 8 m sections. src/life.js handles the articulated squirrel and falling leaves.

## Assets

Maple foliage, ferns, terrain, furniture and squirrel are generated in code. The fallback image is a frame from this scene. The four original sound effects were generated with OpenAI Sound and edited for playback. The six leaf steps are cut into separate 640 ms regions in steps.mp3. No music plays in the retreat.

The light atlas is baked once from the generated branches, crown silhouettes and ground cover. The mist pass samples it along camera rays at one third of the display width and height, stopping at scene depth. Nearby folded leaves and grasses are culled by trail section. The wrap uses world coordinates for view distance and repeating coordinates for texture and light lookup.

Photographic sources from [Poly Haven](https://polyhaven.com/license), resized and converted to WebP.

- [Trident Maple Bark](https://polyhaven.com/a/trident_maple_bark)
- [Jolcham Oak Bark 01](https://polyhaven.com/a/jolcham_oak_bark_01)
- [Leaves Forest Ground](https://polyhaven.com/a/leaves_forest_ground)
- [Forest Leaves 04](https://polyhaven.com/a/forest_leaves_04)
- [Mossy Rock](https://polyhaven.com/a/mossy_rock)
- [Autumn Forest 01](https://polyhaven.com/a/autumn_forest_01)
