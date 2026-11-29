// Rendering: sidebar, kit grid, selected kit details.
"use strict";

function render() {
  document.body.classList.toggle("v-panel", view === "panel");
  for (const b of document.querySelectorAll("[data-view]")) b.classList.toggle("on", b.dataset.view === view);
  renderSide();
  renderNow();
  if (view === "panel") renderPanel();
  else { renderGrid(); renderDetail(); }
}

function renderSide() {
  $("connState").innerHTML = conn
    ? `<span class="led on"></span><span>${escapeHtml(conn.output.name)}</span>`
    : `<span class="led"></span><span>Not connected</span>`;
  $("btnReceive").disabled = !conn || !!receiving;
  $("btnConnect").lastChild.textContent = conn ? "Reconnect" : "Find the machine";
  const ks = Object.values(db.kits);
  const stat = (v, l, bad) => `<div class="stat${bad && v ? " bad" : ""}"><b>${v}</b><span>${l}</span></div>`;
  $("stats").innerHTML = stat(ks.filter(k => k.hash).length, `kits received / ${KIT_COUNT}`) + stat(ks.filter(k => k.protected).length, "protected")
    + stat(ks.filter(k => k.alert).length, "protected, changed", true) + stat(ks.filter(k => k.notes || k.type).length, "annotated");
  const last = ks.map(k => k.lastRead).filter(Boolean).sort().pop();
  $("footHint").textContent = `Last received: ${fmtDate(last)}`;
}

function renderNow() {
  const k = currentKit !== null ? db.kits[currentKit] : null;
  $("now").innerHTML = currentKit === null ? "" :
    `<button class="now-disp" id="nowBtn" title="Show this kit"><span class="lbl">Current kit</span><span class="n">${pad3(currentKit)}</span><span class="t${k?.name ? "" : " empty"}">${escapeHtml(k?.name || "not received yet")}</span></button>`;
  const b = $("nowBtn"); if (b) b.onclick = () => { view = "kits"; savePref("view", view); selected = currentKit; render(); };
  const alerts = Object.entries(db.kits).filter(([, k]) => k.alert);
  $("alertBanner").classList.toggle("show", alerts.length > 0);
  $("alertBanner").innerHTML = alerts.length ? `${icon("lock")}<b>Protected kits changed on the machine:</b> ${alerts.map(([n, k]) => `<span class="chip" data-kit="${n}">${pad3(n)} ${escapeHtml(k.name || "")}</span>`).join(" ")}` : "";
}

const matches = (k, q) => !!k && [k.name, k.notes, k.type].some(v => (v || "").toLowerCase().includes(q));
function renderGrid() {
  const q = $("search").value.trim().toLowerCase();
  let html = "";
  for (let n = 0; n < KIT_COUNT; n++) {
    const k = db.kits[n];
    const cls = ["cell", n === selected && "sel", n === currentKit && "cur", k?.protected && "prot", k?.alert && "alert", !k?.hash && "unread", q && !matches(k, q) && "dim"].filter(Boolean).join(" ");
    html += `<div class="${cls}" data-kit="${n}"><div class="num">${pad3(n)}${k?.protected ? icon("lock", "i lk") : ""}</div><div class="nm">${escapeHtml(k?.name || (k?.hash ? "unnamed" : "·"))}</div>${k?.type ? `<div class="ty">${escapeHtml(k.type)}</div>` : ""}</div>`;
  }
  $("grid").innerHTML = html;
}

function renderDetail() {
  const n = selected, k = db.kits[n] || {};
  const typeOpts = ["", ...TYPES].map(t => `<option value="${t}"${t === (k.type || "") ? " selected" : ""}>${t || "—"}</option>`).join("");
  $("detail").innerHTML = `
    <div class="dhead"><span class="dnum">${pad3(n)}</span><h2>${escapeHtml(k.name || (k.hash ? "unnamed" : "Not received yet"))}</h2></div>
    ${k.alert ? `<div class="banner bad show">This protected kit changed on the machine since it was protected.
      <button class="btn sm" id="dAccept">Accept the new version</button><button class="btn sm" id="dExportProt">${icon("down")}Export the protected version</button></div>` : ""}
    <div class="dbtns">
      <button class="btn primary" id="dLoad" ${conn ? "" : "disabled"}>${icon("play")}Load on the machine</button>
      <button class="btn${k.protected ? " on-amber" : ""}" id="dProtect">${icon(k.protected ? "lock" : "unlock")}${k.protected ? "Protected" : "Protect"}</button>
      <button class="btn" id="dExport" ${k.raw ? "" : "disabled"}>${icon("down")}.syx</button>
    </div>
    <label class="field">Type<select id="dType">${typeOpts}</select></label>
    <label class="field">Notes<textarea id="dNotes" placeholder="Track, use, ideas…">${escapeHtml(k.notes || "")}</textarea></label>
    <dl class="meta">
      <dt>Received</dt><dd>${fmtDate(k.lastRead)}</dd>
      ${k.changedAt ? `<dt>Changed</dt><dd>${fmtDate(k.changedAt)}</dd>` : ""}
      ${k.sub ? `<dt>Second name</dt><dd>${escapeHtml(k.sub)}</dd>` : ""}
      ${k.hash ? `<dt>Fingerprint</dt><dd class="mono">${k.hash}</dd>` : ""}
    </dl>
    <p class="hint">"Load" sends Program Change ${n} on channel ${AB.PC_CHANNEL.kit}. The name comes from the machine: rename the kit on the Alpha Base, then send it again with DumpKit.</p>`;
  $("dLoad").onclick = () => loadKit(n);
  $("dProtect").onclick = () => toggleProtect(n);
  $("dExport").onclick = () => exportKit(n);
  if ($("dAccept")) { $("dAccept").onclick = () => acceptChange(n); $("dExportProt").onclick = () => exportKit(n, "protected"); }
  $("dType").onchange = e => setField(n, "type", e.target.value);
  $("dNotes").oninput = e => setField(n, "notes", e.target.value.trim() ? e.target.value : "");
}
