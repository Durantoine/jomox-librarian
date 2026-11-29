// Machine database (data folder): load, save, Markdown note, .syx backups.
"use strict";

function emptyDb() { return { version: 1, machine: MACHINE, kits: {} }; }
async function loadDb() {
  try {
    const j = await (await fetch(`/api/db/${MACHINE}`)).json();
    db = j && j.kits ? j : emptyDb();
  } catch { db = emptyDb(); toast("Data folder unreachable: check dataDir in config.json"); }
}
const kit = n => db.kits[n] || (db.kits[n] = {});
const kitRaw = n => db.kits[n]?.raw ? AB.fromHex(db.kits[n].raw) : null;

let saveTimer = null;
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
async function saveNow() {
  saveTimer = null;
  db.updated = new Date().toISOString();
  try {
    await fetch(`/api/db/${MACHINE}`, { method: "POST", body: JSON.stringify(db, null, 1) });
    await fetch(`/api/markdown/${MACHINE}`, { method: "POST", body: buildMarkdown() });
  } catch { toast("Could not save to the data folder"); }
}
// Dated .syx file in Backups/ (kind: backup or export).
async function saveSyx(bytes, label, kind = "backup") {
  const r = await fetch(`/api/${kind}/${MACHINE}?label=${encodeURIComponent(label)}`, { method: "POST", body: bytes });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || "failed");
  return j.name;
}
function buildMarkdown() {
  const rows = [];
  for (let n = 0; n < KIT_COUNT; n++) {
    const k = db.kits[n];
    if (!k?.name && !k?.notes) continue;
    const cell = t => String(t || "").replace(/\|/g, "\\|").replace(/\n/g, " ");
    rows.push(`| ${pad3(n)} | ${cell(k.name)} | ${cell(k.type)} | ${k.protected ? "yes" : ""} | ${cell(k.notes)} |`);
  }
  return [
    "# Alpha Base MkII: kits", "",
    `_Updated on ${fmtDate(db.updated)} by Jomox Librarian._`, "",
    "| No. | Name | Type | Protected | Notes |", "| :- | :- | :- | :- | :- |",
    ...rows, "",
  ].join("\n");
}
