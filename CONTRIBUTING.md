# Contributing

Thanks for helping! Small, focused pull requests are the easiest to merge. For bigger ideas, please open an issue first.

## Run it

```bash
npm install
npm run dev
cd src-tauri && cargo test --lib
```

Set `VIBE_VOICE_LANG=en` or `VIBE_VOICE_LANG=de` to force the UI language.

## How a dictation works

1. `hotkey.rs` sees the record keys through a low-level Windows hook.
2. `focus.rs` remembers the window you were in.
3. `audio.rs` records, including 250 ms from before the key press, and trims the silent tail.
4. `transcription.rs` sends the audio to Groq Whisper, translates if needed and drops phrases Whisper made up.
5. `clipboard.rs` puts the text at your cursor.

`lib.rs` ties this together. The UI in `src/` is plain HTML, CSS and JavaScript without a build step:
`main.js` is the window, `overlay.js` the recording pill, `orb.js` the glass orb.

## Add text or a language

Every visible text exists in English and German: `t()` in JavaScript, `tr()` in Rust, `data-de` in HTML.
Spoken languages are listed in `src/modes.js`.
