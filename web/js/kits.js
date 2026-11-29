// Kits: dumps sent by the machine, protection, export.
// The machine answers no request: it sends on its own (MIDI page 3, DumpKit or DumpAllKits).
"use strict";

// Stores a dump in slot n. Returns true if a protected kit changed.
function storeKit(n, m, at = new Date().toISOString()) {
  const k = kit(n), h = AB.kitHash(m);
  if (k.hash && k.hash !== h) k.changedAt = at;
  k.hash = h;
  k.name = AB.kitName(m);
  k.sub = AB.kitSubName(m);
  k.raw = AB.toHex(m);
  k.lastRead = at;
  if (k.protected && k.protectedHash) k.alert = k.protectedHash !== h;
  return !!k.alert;
}

/* ---------- All kits (DumpAllKits) ---------- */
function startReceiveAll() {
  if (!conn) { toast("Alpha Base not connected"); return; }
  receiving = { msgs: [], timer: null };
  $("receiveBox").classList.add("show");
  setReceiveText("Waiting… On the Alpha Base: MIDI page 3, DumpAllKits, then Enter.");
  render();
}
function cancelReceive() { if (receiving) clearTimeout(receiving.timer); receiving = null; $("receiveBox").classList.remove("show"); render(); }
function setReceiveText(t) { $("receiveText").textContent = t; }
async function finishReceiveAll() {
  const msgs = receiving.msgs;
  cancelReceive();
  if (!msgs.length) return;
  // Kits arrive in slot order.
  const at = new Date().toISOString();
  let alerts = 0;
  msgs.slice(0, KIT_COUNT).forEach((m, n) => { if (storeKit(n, m, at)) alerts++; });
  scheduleSave();
  render();
  const total = new Uint8Array(msgs.reduce((s, m) => s + m.length, 0));
  let o = 0; for (const m of msgs) { total.set(m, o); o += m.length; }
  let file = "";
  try { file = await saveSyx(total, `${msgs.length} kits`); } catch { toast("Kits received, but the .syx backup failed"); return; }
  // Measured on the machine: DumpAllKits only sends 16 kits, AlphaOne first (bank 000 to 015).
  const where = `stored in 000 to ${pad3(Math.min(msgs.length, KIT_COUNT) - 1)}`;
  toast(`${msgs.length} kits received, ${where}, backed up as "${file}"` + (alerts ? ` · ${alerts} protected kit(s) changed` : ""));
}

/* ---------- One kit (DumpKit) ---------- */
// The dump does not say where the kit comes from: the current kit is suggested, to be confirmed.
async function receiveSingle(m) {
  const name = AB.kitName(m) || "unnamed";
  const guess = currentKit ?? Object.keys(db.kits).find(n => db.kits[n].hash === AB.kitHash(m)) ?? selected;
  const n = await askConfirm({
    title: `Kit received: "${name}"`,
    html: `<p>The machine does not tell which slot this kit comes from. Where should it go?</p>
      <label class="field">Slot (000 to 127)<input type="text" id="slotIn" inputmode="numeric" value="${pad3(guess)}"></label>
      <p class="hint">The slot's previous content, if any, is backed up as .syx first.</p>`,
    ok: "Store",
    onOpen: () => { const i = $("slotIn"); i.focus(); i.select(); },
    read: () => { const v = parseInt($("slotIn").value, 10); return v >= 0 && v < KIT_COUNT ? v : null; },
  });
  if (n === false) return;
  if (n === null) { toast("Invalid slot: kit ignored"); return; }
  const old = kitRaw(n);
  if (old && db.kits[n].hash !== AB.kitHash(m)) {
    try { await saveSyx(old, `kit ${pad3(n)} ${db.kits[n].name || ""} before replacement`); } catch { toast("Could not back up the previous kit: kit ignored"); return; }
  }
  const alert = storeKit(n, m);
  selected = n;
  scheduleSave();
  render();
  toast(alert ? `Protected kit ${pad3(n)}: its content changed` : `"${name}" stored in ${pad3(n)}`);
}

/* ---------- Actions on the selected kit ---------- */
function toggleProtect(n) {
  const k = kit(n);
  if (!k.protected && !k.hash) { toast("Receive this kit first to protect it"); return; }
  k.protected = !k.protected;
  if (k.protected) { k.protectedHash = k.hash; k.protectedRaw = k.raw; k.alert = false; }
  else { delete k.protectedHash; delete k.protectedRaw; delete k.alert; }
  scheduleSave(); render();
}
// Accept the new version of a protected kit.
function acceptChange(n) { const k = kit(n); k.protectedHash = k.hash; k.protectedRaw = k.raw; k.alert = false; scheduleSave(); render(); }
async function exportKit(n, which = "raw") {
  const k = db.kits[n], hex = which === "protected" ? k?.protectedRaw : k?.raw;
  if (!hex) return;
  try {
    const f = await saveSyx(AB.fromHex(hex), `kit ${pad3(n)} ${k.name || ""}${which === "protected" ? " (protected)" : ""}`, "export");
    toast(`Exported: ${f}`);
  } catch { toast("Export failed"); }
}
function setField(n, f, v) { const k = kit(n); if (v) k[f] = v; else delete k[f]; scheduleSave(); renderGrid(); }
