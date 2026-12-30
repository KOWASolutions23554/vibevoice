<div align="center">

<img src="src/assets/logo.svg" width="88" alt="Vibe Voice logo" />

# Vibe Voice

**Speak any language. Get an English prompt, right at your cursor.**

Free, open-source voice typing for Windows, made for Claude Code, Cursor, ChatGPT and every other text field.

[![Latest release](https://img.shields.io/github/v/release/KOWASolutions23554/vibevoice?color=0F5132)](https://github.com/KOWASolutions23554/vibevoice/releases/latest)
[![Tests](https://github.com/KOWASolutions23554/vibevoice/actions/workflows/test.yml/badge.svg)](https://github.com/KOWASolutions23554/vibevoice/actions/workflows/test.yml)
![Windows 10 and 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0F5132)
[![MIT license](https://img.shields.io/badge/license-MIT-0F5132)](LICENSE)

### [⬇ Download for Windows](https://github.com/KOWASolutions23554/vibevoice/releases/latest/download/Vibe-Voice-Setup.msi)

5 MB · no account · no subscription

<img src="docs/demo.gif" width="800" alt="Holding Ctrl+Win and speaking a German sentence. After letting go, the English translation appears in the prompt field." />

</div>

## Why

You think faster than you type, and your AI agent is waiting. Hold `Ctrl+Win`, say what you want, let go. The text lands where your cursor is, usually in under two seconds.

And if English is not your first language: **think in yours, prompt in English.** Vibe Voice translates while it types.

## What you get

- **Works in every app.** Terminal, editor, browser, chat. If it has a cursor, you can talk to it.
- **Any language → English.** Tap `Ctrl+Alt` anywhere to switch translation on or off.
- **Hold or hands-free.** Hold to talk, or double-tap to keep recording.
- **Mouse button 4 or 5**, if you would rather not touch the keyboard.
- **Clean text.** The first word is not cut off, and common phrases Whisper invents during silence are filtered out.
- **A glass orb that moves with your voice.** Pretty, and useful: no waves means your mic is muted.
- **Remote mode** types real keystrokes, so it also works through Parsec.
- **Small.** Built with Rust and Tauri instead of Electron.

<img src="docs/banner.png" alt="The Vibe Voice window with its glass orb while listening" />

## Get started

1. [Download the installer](https://github.com/KOWASolutions23554/vibevoice/releases/latest/download/Vibe-Voice-Setup.msi) and run it.
2. Get a [free Groq API key](https://console.groq.com/keys) and paste it into the settings window.
3. Hold `Ctrl+Win` and talk.

> [!NOTE]
> The installer is not code-signed yet, so Windows SmartScreen may warn you. Choose **More info → Run anyway**, or [build it yourself](#build-from-source). Every release is built from this repository by [GitHub Actions](.github/workflows/release.yml).

The app speaks German on a German Windows and English everywhere else.

## Controls

| Do this | And this happens |
|---|---|
| Hold `Ctrl+Win` | Records until you let go, then types the text |
| Double-tap `Ctrl+Win` | Keeps recording hands-free, tap once more to stop |
| Tap `Ctrl+Alt` | Turns translation to English on or off |
| Click the tray icon | Opens the window |

You can change the record keys to `Ctrl+Shift`, `Alt+Win` or `Shift+Win`, and add mouse button 4 or 5.
`Ctrl+Alt+<key>` shortcuts and `AltGr` keep working as usual.

## Privacy

- Your audio goes to [Groq](https://groq.com/) to be transcribed. When translation is on, the text goes there too. Nothing is sent anywhere else.
- No telemetry, no analytics, no account.
- Your API key is stored in plain text in `%APPDATA%\vibe-voice-tool\config.json` on your PC and is only sent to Groq.
- Your last dictation is kept in memory so you can copy it again. Vibe Voice never writes it to disk and, when inserting it, keeps it out of the Windows clipboard history and cloud clipboard.
- The microphone stays open so your first word is not lost. Only the last 250 ms are held in memory until you press the keys, and Windows shows the mic as in use.

## Questions

<details>
<summary><b>Is it really free?</b></summary>

The app is free and MIT-licensed. It uses your own Groq key, and Groq has a free tier with [rate limits](https://console.groq.com/docs/rate-limits).
</details>

<details>
<summary><b>Does it work offline?</b></summary>

No. Groq is what keeps it fast and tiny. If you need everything to stay on your machine, have a look at [Handy](https://github.com/cjpais/Handy).
</details>

<details>
<summary><b>Mac or Linux?</b></summary>

Windows only for now. The hotkeys and text insertion use Windows features directly.
</details>

<details>
<summary><b>It hears nothing, or the wrong language</b></summary>

Open the window and speak. If the liquid does not move, pick another microphone in the settings. If the wrong language is detected, choose yours in the list instead of **Auto-detect**.
</details>

## Build from source

You need Windows, [Rust](https://rustup.rs/) and Node.js 20 or newer.

```bash
git clone https://github.com/KOWASolutions23554/vibevoice.git
cd vibevoice
npm install
npm run dev               # run it
npm run build:installer   # build the .msi
```

Curious how it works? [CONTRIBUTING.md](CONTRIBUTING.md) has a short tour of the code.

## Contributing

Ideas, bug reports and pull requests are welcome. [Open an issue](https://github.com/KOWASolutions23554/vibevoice/issues/new/choose) or say hello in the [discussions](https://github.com/KOWASolutions23554/vibevoice/discussions).

If Vibe Voice saves you some typing, a star helps other people find it.

## License

[MIT](LICENSE)
