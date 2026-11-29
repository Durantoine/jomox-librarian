// Alpha Base MkII MIDI format: kit dump and CC map (manual OS 1.0, §13.1).
// No dependencies: also loaded by the tests (node).
"use strict";

(function (root) {
  /* ---------- Kit dump (DumpKit / DumpAllKits, MIDI page 3) ----------
     Measured on the machine (29/11/2026):
       F0 31 3F 5F 01 55 <744 bytes> F7   (751 bytes; the manual says 7F instead of 3F)
     The 744 bytes are 248 16-bit words, 3 MIDI bytes each: b0 << 14 | b1 << 7 | b2.
     Words 239 to 242: kit name, 8 characters, 2 per word, low byte first.
     Words 244 to 247 (the last ones): a second 8-character text ("Kick Drm" on the kits measured).
     DumpAllKits only sends 16 kits (bank 000 to 015), and the machine answers no dump request
     (F0 31 0E 5F F7, the request used by other Jomox machines, gets no reply). */
  const KIT_LEN = 751;
  const KIT_HEADER = [0xF0, 0x31, 0x3F, 0x5F, 0x01, 0x55];
  const NAME_WORD = 239, SUB_WORD = 244;

  function isKitDump(m) {
    if (!m || m.length !== KIT_LEN || m[KIT_LEN - 1] !== 0xF7) return false;
    // byte 2: 3F measured, 7F per the manual; both are accepted
    return m[0] === 0xF0 && m[1] === 0x31 && (m[2] === 0x3F || m[2] === 0x7F) && m[3] === 0x5F && m[4] === 0x01 && m[5] === 0x55;
  }
  function words(m) {
    const w = [];
    for (let i = 6; i + 3 <= m.length - 1; i += 3) w.push((m[i] << 14) | (m[i + 1] << 7) | m[i + 2]);
    return w;
  }
  function text(w, from, count) {
    let s = "";
    for (let i = from; i < from + count; i++) {
      for (const c of [w[i] & 0xFF, w[i] >> 8]) {
        if (c === 0) return s.trimEnd();
        s += c >= 32 && c < 127 ? String.fromCharCode(c) : "?";
      }
    }
    return s.trimEnd();
  }
  const kitName = m => text(words(m), NAME_WORD, 4);
  const kitSubName = m => text(words(m), SUB_WORD, 4);
  // Content fingerprint (32-bit FNV-1a): spots a kit that changed between two receptions.
  function kitHash(m) {
    let h = 0x811c9dc5;
    for (let i = 6; i < m.length - 1; i++) { h ^= m[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, "0");
  }
  // Splits a byte stream (.syx file, received data) into complete SysEx messages.
  function splitSysex(bytes) {
    const out = [];
    let start = -1;
    for (let i = 0; i < bytes.length; i++) {
      if (bytes[i] === 0xF0) start = i;
      else if (bytes[i] === 0xF7 && start >= 0) { out.push(bytes.slice(start, i + 1)); start = -1; }
    }
    return out;
  }
  const toHex = m => Array.from(m, b => b.toString(16).padStart(2, "0")).join("");
  const fromHex = s => Uint8Array.from(s.match(/../g) || [], h => parseInt(h, 16));

  /* ---------- Program Change (§13.1.2) ---------- */
  const PC_CHANNEL = { kit: 12, multiKit: 13, pattern: 14 };   // channels 1 to 16

  /* ---------- Sound CCs (§13.1.3) ----------
     p(label, cc, max = 127, extra); bi = centred control (value of the centre). */
  const p = (label, cc, max = 127, extra = {}) => ({ label, cc, max, ...extra });

  const KICK = [
    { t: "Sound", p: [p("Tune", 100), p("Pitch", 101), p("Decay", 102), p("Harmonics", 103), p("Pulse", 104), p("Noise", 105), p("Attack", 106), p("Metallic", 115)] },
    { t: "Dynamics", p: [p("EQ", 107), p("Compression", 113), p("Gate time", 114), p("Volume", 7)] },
    { t: "Envelope", p: [p("Attack", 90), p("Decay", 91), p("Amount", 116)] },
    { t: "LFO", p: [p("Wave", 119, 63), p("Intensity", 121), p("Rate", 122)] },
  ];
  const MBRANE = [
    { t: "Membrane 1", p: [p("Pitch", 108), p("Dampen", 93), p("Metallic", 107)] },
    { t: "Membrane 2", p: [p("Pitch", 111), p("Dampen", 97), p("Metallic", 116)] },
    { t: "General", p: [p("Coupl. 1→2", 101), p("Coupl. 2→1", 103, 127, { bi: 63 }), p("Noise", 109), p("Decay", 110), p("Gate time", 114), p("Volume", 7)] },
    { t: "Envelope 1", p: [p("Attack", 90), p("Decay", 91), p("Amount", 92)] },
    { t: "Envelope 2", p: [p("Attack", 94), p("Decay", 95), p("Amount", 96)] },
    { t: "LFO 1", p: [p("Wave", 119, 63), p("Intensity", 121), p("Rate", 122)] },
    { t: "LFO 2", p: [p("Wave", 123, 63), p("Intensity", 124), p("Rate", 125)] },
  ];
  // Sample instruments (channels 3 to 10). The high-pass only exists on the hi-hats.
  function sample(hihat) {
    return [
      { t: "Sample", p: [p("Select", 103), p("Tune", 100), p("Cents", 99), p("Start", 101), p("Stop", 102), p("Loop", 97)] },
      { t: "VCA", p: [p("Attack", 104), p("Decay", 106), p("Sustain", 108), p("Release", 110)] },
      { t: "Filter", p: [p(hihat ? "Cutoff (LP)" : "Cutoff", 112), p("Resonance", 113), ...(hihat ? [p("Hi Pass", 114)] : []), p("Env amount", 115), p("Mode", 116, hihat ? 1 : 3)] },
      { t: "Filter envelope", p: [p("Attack", 105), p("Decay", 107), p("Sustain", 109), p("Release", 111)] },
      { t: "LFO", p: [p("Sync", 96, 1), p("Wave", 119, 63), p("Rate", 122), p("→ Tune", 121), p("→ VCA", 124), p("→ Filter", 125)] },
      { t: "General", p: [p("Metallic", 94), p("Volume", 7)] },
    ];
  }
  const FM = [
    { t: "Operators", p: [1, 2, 3, 4].map(i => p(`OP${i} Tune`, 99 + i)) },
    { t: "FM amount", p: [[1, 2], [1, 3], [1, 4], [2, 1], [2, 3], [2, 4], [3, 1], [3, 2], [3, 4], [4, 1], [4, 2], [4, 3]].map(([a, b], i) => p(`${a}→${b}`, 104 + i)) },
    { t: "Envelope attack", p: [1, 2, 3, 4].map(i => p(`OP${i}`, 13 + i)) },
    { t: "Envelope decay", p: [1, 2, 3, 4].map(i => p(`OP${i}`, 17 + i)) },
    { t: "EG → VCA", p: [1, 2, 3, 4].map(i => p(`OP${i}`, 21 + i)) },
    { t: "EG → FM", p: [1, 2, 3, 4].map(i => p(`OP${i}`, 25 + i)) },
    { t: "General", p: [p("Voices", 30, 5), p("Volume", 7)] },
  ];

  const INSTRUMENTS = [
    { ch: 1, short: "KD", name: "Kick", groups: KICK },
    { ch: 2, short: "MB", name: "Mbrane", groups: MBRANE },
    { ch: 3, short: "CH", name: "Closed HH", groups: sample(true) },
    { ch: 4, short: "OH", name: "Open HH", groups: sample(true) },
    { ch: 5, short: "CLP", name: "Clap", groups: sample(false) },
    { ch: 6, short: "RIM", name: "Rim", groups: sample(false) },
    { ch: 7, short: "CRH", name: "Crash", groups: sample(false) },
    { ch: 8, short: "RID", name: "Ride", groups: sample(false) },
    { ch: 9, short: "X1", name: "X1 Sample", groups: sample(false) },
    { ch: 10, short: "X2", name: "X2 Sample", groups: sample(false) },
    { ch: 11, short: "FM", name: "FM Synth", groups: FM },
  ];

  /* ---------- Global controls, channel 16 ----------
     Mute: CC 93, value 2·i (mute off: plays) or 2·i + 1 (mute on: silent), i = instrument index. */
  const SHORTS = INSTRUMENTS.map(x => x.short);
  const GLOBAL = {
    ch: 16, short: "FX", name: "Effects & mix",
    groups: [
      { t: "Reverb", p: [p("Room size", 100), p("LP reflect.", 101), p("HP reflect.", 102), p("Level", 103)] },
      { t: "Reverb sends", p: SHORTS.map((s, i) => p(s, 104 + i)) },
      { t: "Delay", p: [p("Time", 14), p("Feedback", 15), p("Spatial", 17), p("Level", 18)] },
      { t: "Delay sends", p: SHORTS.map((s, i) => p(s, 19 + i)) },
      { t: "Pan", p: SHORTS.slice(1).map((s, i) => p(s, 34 + i, 127, { bi: 64 })) },
    ],
    mutes: SHORTS.map((s, i) => ({ label: s, cc: 93, off: 2 * i, on: 2 * i + 1 })),
  };

  const api = { KIT_LEN, KIT_HEADER, isKitDump, words, text, kitName, kitSubName, kitHash, splitSysex, toHex, fromHex, PC_CHANNEL, INSTRUMENTS, GLOBAL };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AB = api;
})(this);
