// Event wiring and startup.
"use strict";

for (const b of document.querySelectorAll("[data-view]")) b.onclick = () => { view = b.dataset.view; savePref("view", view); render(); };
$("btnReceive").onclick = startReceiveAll;
$("btnCancelReceive").onclick = cancelReceive;
$("btnConnect").onclick = () => connect(false);
$("search").oninput = renderGrid;

// Click a kit: select; double-click: load it on the machine.
$("grid").addEventListener("click", e => { const c = e.target.closest("[data-kit]"); if (c) { selected = +c.dataset.kit; render(); } });
$("grid").addEventListener("dblclick", e => { const c = e.target.closest("[data-kit]"); if (c) loadKit(+c.dataset.kit); });
$("alertBanner").addEventListener("click", e => { const c = e.target.closest("[data-kit]"); if (c) { view = "kits"; selected = +c.dataset.kit; render(); } });

document.addEventListener("keydown", e => {
  if ($("modal").classList.contains("show") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || view !== "kits") return;
  const cols = getComputedStyle($("grid")).gridTemplateColumns.split(" ").length;   // 8 or 16 depending on the width
  const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols };
  if (moves[e.key] !== undefined) { e.preventDefault(); selected = Math.min(KIT_COUNT - 1, Math.max(0, selected + moves[e.key])); render(); }
  if (e.key === "Enter") loadKit(selected);
  if (e.key === "/") { e.preventDefault(); $("search").focus(); }
});
window.addEventListener("beforeunload", () => { if (saveTimer) saveNow(); });
// Heartbeat for the development server (it stops by itself when no window is open).
setInterval(() => fetch("/api/ping").catch(() => {}), 20000);

initPanel();
loadDb().then(() => { render(); connect(true); });
