# jDeaMouse boot screen

Copy this entire folder into any static game. Keep the script and both MP4s together.
Put this tag immediately inside the opening `<body>` and before the game interface.
Use a distinct game name for each project.

```html
<script src="jDeaMouse-boot/boot.js" data-game="my-game"></script>
```

The clip runs for 4.5 seconds. It contains the logo, two squeaks and scurrying feet.
There are no dependencies on the host game. Only one MP4 loads, chosen by orientation
at startup. Rotating mid-clip keeps the video centred without restarting it.

The script shows a modal while the game loads. Where autoplay with audio is blocked,
the visitor can choose **Start with sound** or **Play silently**. Skip intro or Escape
closes it immediately. Reduced motion, embedded frames and unsupported browsers bypass
the intro. Playback errors and stalls release the game automatically.

## Integration options

- `data-direct` tries sound first, then automatically plays muted if blocked. Press Escape twice or double-tap to reveal the skip button. The next screen can reuse `window.bindIntroSkip(surface, button, enabled)` and call the returned cleanup function when leaving.
- `data-game` separates the once-per-tab flag for games sharing the same origin.
  The folder path is the default. If session storage is disabled, playback can repeat.
- `data-skip-when=".returning"` skips playback if the document's HTML element matches
  this selector when the script runs. Set the class before loading the script.
- `data-focus="#startButton"` restores focus to a game control when available.
- Append `?boot=replay` to the launch URL to replay within the same tab.
  Return routes and reduced motion still take priority.

Game assets can load behind the intro. Games with their own animation, controls or
music on startup can wait for the following promise in an existing module:

```js
await window.jDeaMouseBoot;
// Start the game interface here.
```

The promise resolves to `ended`, `skipped`, `bypassed`, `unavailable`, `timeout`,
`pagehide` or `reduced-motion`. The browser can still require a separate user gesture
for game audio. Serve the files over HTTP(S) with the MP4s as `video/mp4`.
