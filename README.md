# Jomox Librarian

Kit librarian for the **Jomox Alpha Base MkII** drum machine, for macOS.

- **Kits**: grid of the 128 kits with their names read from the machine's dumps, type, notes, protection (alert when a protected kit changes, export of the protected version as `.syx`).
- **Load a kit** with a double-click (or Enter): Program Change on channel 12.
- **Panel**: the controls of the 11 instruments and the effects (channel 16), from the manual's CC map. Turn them with the mouse and the machine follows; with **TxCC = on**, the panel follows the machine.
- JSON database, Markdown note and `.syx` backups in the folder of your choice.

![Kit grid](docs/screenshots/kits.png)

| Panel: Kick | Panel: closed hi-hat |
| :-: | :-: |
| ![Panel, Kick](docs/screenshots/facade-kick.png) | ![Panel, closed hi-hat](docs/screenshots/facade-hihat.png) |

_The interface follows the machine's look: off-white face, wooden cheeks, black knobs, red rules, OLED display._

> Personal project, not affiliated with Jomox.

## Receiving kits

The Alpha Base answers no request: the machine sends its kits on its own.

- **Bank 000 to 015**: "Receive all kits" button, then on the machine **MIDI page 3 · DumpAllKits · Enter**. Despite the manual, the machine only sends **16 kits** (AlphaOne first). They are stored in arrival order and backed up as `.syx`.
- **One kit**: on the machine **MIDI page 3 · DumpKit · Enter**. The dump does not say which slot the kit comes from: the app suggests the current kit and asks for confirmation. The previous content is backed up before it is replaced.

Connecting only listens: nothing is sent to the machine unless you act.

## Format measured on the machine

| | |
| :- | :- |
| Kit dump | `F0 31 3F 5F 01 55 … F7`, 751 bytes (the manual gives `7F` as the 3rd byte) |
| Data | 248 16-bit words, 3 bytes each: `b0 << 14 \| b1 << 7 \| b2` |
| Kit name | words 239 to 242: 8 characters, 2 per word, low byte first |
| Second text | words 244 to 247 ("Kick Drm" on the kits measured, role to be confirmed) |
| Dump request | none: `F0 31 0E 5F F7` (the request of the XBASE 999 and AirBase99, with the Alpha Base product code) gets no reply |
| Device Inquiry | no reply |

## Roadmap

1. **Bank sent by DumpAllKits.** Select a kit in another bank (for example 020), then DumpAllKits: if AlphaOne still comes first, it is always 000 to 015; otherwise it is the current kit's bank, and the app will store it in the right place. Otherwise the other kits come one by one with DumpKit.
2. **Preset file from the SD card.** According to the manual, a preset file holds the 128 kits, the multi kits and the global settings. Importing it would fill the whole grid at once, with slot numbers.
3. **Controls inside the dump.** On one kit: DumpKit, turn a single knob to a known value (shown by the panel with TxCC = on), DumpKit again. The word that changes gives that control's position. Repeated per instrument, the panel can show every knob as soon as a kit is received or loaded.
4. **Sending a kit back to the machine.** Send a received dump and observe: edit buffer or write to a slot. Only after a `.syx` backup, on a kit of no value.
5. **Patterns.** Same steps with DumpSeq (`F0 31 3F 5F 02 55 …`) and the Program Change on channel 14.

## Installation

Requires macOS 12 or later, Apple's developer tools, Python 3 and Node.js.

1. Copy `config.example.json` to `config.json` and adapt it (`dataDir`: database and backups folder; `installDir`: where to install the app).
2. `make app`
3. On the Alpha Base, MIDI page: **TxCC = on** for the panel to follow the machine.

## Development

| Command | Purpose |
| :- | :- |
| `make test` | Tests (decoding of the measured kits, CC map) |
| `make check` | JavaScript, Python and Swift syntax |
| `make serve` | Opens the interface in Chrome (port 8766) |

The app reloads `web/` at each launch. Test mode, without touching the real data folder:

```bash
SP_DATA_DIR=/tmp/test "build/Jomox Librarian.app/Contents/MacOS/JomoxLibrarian" --test my-test.js result.txt
```

| Folder | Content |
| :- | :- |
| `web/` | Interface; `js/alphabase.js` holds the format and the CC map |
| `macos/` | Mac app (WebKit + CoreMIDI) |
| `scripts/` | App build, configuration |
| `tools/` | Development server |
| `tests/` | Tests; `fixtures/`: kits measured on the machine |
