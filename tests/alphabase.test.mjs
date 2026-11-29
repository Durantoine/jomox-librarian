// Alpha Base format: decoding the kits measured on the machine, CC map.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const AB = createRequire(import.meta.url)("../web/js/alphabase.js");
const fixture = name => new Uint8Array(readFileSync(new URL(`fixtures/${name}`, import.meta.url)));

test("kit dump: recognised, 248 words, name and second text", () => {
  for (const [file, name] of [["kit-Clap4You.syx", "Clap4You"], ["kit-MiniMumm.syx", "MiniMumm"]]) {
    const m = fixture(file);
    assert.ok(AB.isKitDump(m));
    assert.equal(AB.words(m).length, 248);
    assert.equal(AB.kitName(m), name);
    assert.equal(AB.kitSubName(m), "Kick Drm");
  }
});

test("fingerprint: stable, different from one kit to another", () => {
  const a = fixture("kit-Clap4You.syx"), b = fixture("kit-MiniMumm.syx");
  assert.equal(AB.kitHash(a), AB.kitHash(a.slice()));
  assert.notEqual(AB.kitHash(a), AB.kitHash(b));
});

test("rejects anything that is not a kit dump", () => {
  const m = fixture("kit-Clap4You.syx");
  assert.ok(!AB.isKitDump(m.slice(0, 750)));
  const pattern = m.slice(); pattern[4] = 0x02;
  assert.ok(!AB.isKitDump(pattern));
  assert.ok(!AB.isKitDump(Uint8Array.from([0xF0, 0x7E, 0x7F, 0x06, 0x01, 0xF7])));
});

test("splitting a stream and hex round trip", () => {
  const a = fixture("kit-Clap4You.syx"), b = fixture("kit-MiniMumm.syx");
  const all = new Uint8Array([...a, 0xB0, 0x7A, 0x11, ...b]);
  const msgs = AB.splitSysex(all);
  assert.equal(msgs.length, 2);
  assert.deepEqual(AB.fromHex(AB.toHex(msgs[1])), b);
});

test("CC map: no duplicate per channel, values within the MIDI range", () => {
  for (const inst of [...AB.INSTRUMENTS, AB.GLOBAL]) {
    const ccs = inst.groups.flatMap(g => g.p.map(c => c.cc));
    assert.equal(new Set(ccs).size, ccs.length, inst.name);
    for (const g of inst.groups) for (const c of g.p) {
      assert.ok(c.cc >= 0 && c.cc < 128 && c.max > 0 && c.max < 128, `${inst.name} ${c.label}`);
    }
  }
  assert.deepEqual(AB.INSTRUMENTS.map(i => i.ch), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  // measured on the machine: Kick Pulse, Metallic Noise, LFO Rate
  const kick = AB.INSTRUMENTS[0].groups.flatMap(g => g.p.map(c => c.cc));
  for (const cc of [104, 115, 122]) assert.ok(kick.includes(cc));
});

test("measured DumpAllKits: 16 kits, AlphaOne first", () => {
  const kits = AB.splitSysex(fixture("dumpallkits-16.syx"));
  assert.equal(kits.length, 16);
  assert.ok(kits.every(AB.isKitDump));
  assert.equal(AB.kitName(kits[0]), "AlphaOne");
  assert.equal(AB.kitName(kits[15]), "Clap4One");
});
