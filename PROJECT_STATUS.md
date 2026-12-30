# Projektstatus – Vibe Voice Tool

## Stand: 30.12.2026

**Fertig:**
- Version 0.3.0 für den internationalen Start (30.12.): Oberfläche Deutsch auf deutschem Windows, sonst
  Englisch (`i18n.rs`, `src/i18n.js`, `data-de` im HTML; `VIBE_VOICE_LANG=en|de` erzwingt eine Sprache).
  Übersetzung ins Englische aus jeder Sprache (Modus `<sprache>-en`, auch `auto-en`), live mit Groq getestet.
  Strg+Alt schaltet die Übersetzung der aktuellen Sprache an/aus. Diktate bleiben aus Win+V-Verlauf und
  Cloud-Zwischenablage heraus. Alle Bausteine aktualisiert (nur kompatible Versionen), Dependabot monatlich.
  GitHub: neue README mit Demo-GIF (`docs/`), Tests bei jedem Push, Vorlagen, Diskussionen, Suchbegriffe.
  Release bleibt Entwurf, bis `Vibe-Voice-Setup.msi` (fester Download-Name) hochgeladen ist.
- Komplett neues Design „Glas“ (30.12., Version 0.2.0), von Fabian abgenommen, am 30.12. auf dem PC installiert:
  Glaskugel mit grüner Flüssigkeit (`src/orb.js`, WebGL), die sich mit dem echten Mikrofonpegel
  bewegt (`src/mic.js`, `mic_level` in lib.rs). Fenster ohne Windows-Rahmen, Desktop scheint
  verschwommen durch (acrylic in tauri.conf.json). Sprachschalter mit echter Lichtbrechung
  (`src/lens.js`). Einstellungen als eigenes Blatt. Neues Logo (`src/assets/logo.svg`, alle Icons daraus).
  Dazu: letzter Text zum Kopieren (nur Arbeitsspeicher), sofortiges Speichern, alles auf Deutsch,
  Linksklick aufs Tray-Symbol öffnet das Fenster, Warnung bei stummem Mikrofon.
  Animationen und Mikrofonabfrage stoppen, sobald das Fenster zu oder minimiert ist (Klasse `awake`).
- Maustaste 4 / 5 als zusätzlicher Aufnahme-Auslöser (30.12., Version 0.1.12): Auswahl
  „Maustaste (zusätzlich)“ im Einstellungsfenster (`config.mouse_button`, Standard: Aus).
  Halten = aufnehmen, Doppelklick = Dauerbetrieb, Tastenkombination geht weiter. Die gewählte
  Taste wird verschluckt (kein „Zurück“/„Vor“ im Browser). Umsetzung: `mouse_proc` in hotkey.rs.
  Tests 19/19 grün, Live-Test mit simulierten Maustasten bestanden. Am 30.12. auf dem PC installiert, auf dem Laptop noch nicht.
- Remote-Modus für Parsec (02.10., Version 0.1.11): neuer Schalter „Remote-Modus (Parsec)“
  im Einstellungsfenster (`config.remote_typing`). Ist er an, wird der Text nicht über die
  Zwischenablage eingefügt, sondern als echte Tastendrücke (Scancodes, passend zum
  Tastaturlayout) getippt (`InjectMethod::ScancodeType` in clipboard.rs). AltGr-Zeichen
  (@ € \) gehen als Strg+RECHTS-Alt raus, damit der Strg+Alt-Modusumschalter nicht
  auslöst. Tests 18/18 grün, auf PC und Laptop installiert, über Parsec getestet: funktioniert.
- Bugfix Deutsch→Englisch-Übersetzung (24.09., final): Groq hat ALLE alten Chat-Modelle
  abgeschaltet — zuerst `groq/compound-mini`, dann auch den Zwischenfix
  `llama-3.1-8b-instant` (daher funktionierte der erste Fix nicht). Jetzt aktiv:
  `openai/gpt-oss-20b` (src-tauri/src/transcription.rs, Zeile 136) — mit Fabians
  API-Schlüssel live getestet, Übersetzung funktioniert. Exe neu gebaut, Tests (15/15) grün,
  neue Exe in "C:\Program Files\Vibe Voice Tool" ausgetauscht, App läuft.
- Alte, defekte Windows-Installation (24.09. entfernt; Installer-Cache von Windows war
  beschädigt, LocalPackage fehlte) manuell bereinigt und danach sauber neu installiert.

**In Arbeit:**
- Nichts.

**Nächster konkreter Schritt:**
- Fabian: v0.3.0 auf PC und Laptop installieren, echtes Diktat testen (auch Maustaste und Parsec).
- Fabian: Vorschaubild `launch/social-preview.png` bei GitHub unter Settings → Social preview hochladen.
- Beiträge aus `launch/BEITRAEGE.md` posten (Ordner liegt nur lokal, nicht in Git).
- Danach sinnvoll: Installer signieren (Windows-Warnung), Aufnahme in winget.

**Entscheidungen:**
- 24.09.2026: Linux-Support analysiert, aber von Fabian bewusst NICHT umgesetzt.
  (Analyse nachzulesen in dieser Datei-Historie / Git. Größte Hürde: Wayland erlaubt
  keine globalen Modifier-Hold-Hotkeys; X11-Port wäre machbar, gewünscht ist er nicht.)

**Offene Fragen:**
- Soll der Remote-Modus später automatisch anspringen, wenn das Parsec-Fenster vorne ist
  (statt per Schalter)? Erst nach dem Test entscheiden.

**Stolpersteine:**
- Windows Installer-Cache war beschädigt (fehlende LocalPackage) — Deinstallation per
  msiexec schlug mit 1603 fehl. Lösung: manuelle Bereinigung (Programmordner + Registry)
  in einer erhöhten PowerShell, danach normale MSI-Installation.
- Startet man eine selbst gebaute Exe mit `autostart: true`, zeigt der Autostart-Eintrag
  (HKCU\...\Run) danach auf diese Exe → hinterher auf "C:\Program Files\..." zurücksetzen.
- Fabians USB-Mikrofon liefert bei Stille exakt 0 (eigene Rauschsperre). Eine flache Linie ist dann kein Fehler.
- Live-Vorschau: `npm run dev -- --no-watch` mit eigenem APPDATA + WEBVIEW2_USER_DATA_FOLDER starten;
  Änderungen in `src/` erscheinen sofort. In der Vorschau eine ANDERE Aufnahmetaste einstellen als
  in der installierten Version (Fabian nutzt Umschalt+Win und Maus 5), sonst reagieren beide. Danach Autostart-Eintrag prüfen (siehe oben).
