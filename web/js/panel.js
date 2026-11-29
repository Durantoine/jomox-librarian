// Panel: the controls of each instrument, from the manual's CC map.
// A value is known once the machine sends it (TxCC = on) or the knob is turned here.
"use strict";

const instruments = () => [...AB.INSTRUMENTS, AB.GLOBAL];
const instOf = ch => instruments().find(x => x.ch === ch) || AB.INSTRUMENTS[0];

/* ---------- Knob ---------- */
const A0 = -150, A1 = 150;
function arc(a, b, r) {
  const pt = x => { const t = (x - 90) * Math.PI / 180; return [25 + r * Math.cos(t), 25 + r * Math.sin(t)]; };
  const [x0, y0] = pt(a), [x1, y1] = pt(b);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
// Black Alpha Base knob, white pointer; red arc for the value. f: 0 to 1, null if unknown; bi: centred.
function knobSvg(f, bi) {
  let val = "", ind = "";
  if (f !== null) {
    const a = A0 + Math.max(0, Math.min(1, f)) * (A1 - A0), t = (a - 90) * Math.PI / 180, from = bi ? 0 : A0;
    if (Math.abs(a - from) > .5) val = `<path class="val" d="${arc(Math.min(from, a), Math.max(from, a), 22)}"/>`;
    ind = `<line class="ind" x1="${(25 + 7 * Math.cos(t)).toFixed(2)}" y1="${(25 + 7 * Math.sin(t)).toFixed(2)}" x2="${(25 + 15.5 * Math.cos(t)).toFixed(2)}" y2="${(25 + 15.5 * Math.sin(t)).toFixed(2)}"/>`;
  }
  return `<svg viewBox="0 0 50 50"><path class="track" d="${arc(A0, A1, 22)}"/>${val}<circle class="skirt" cx="25" cy="25" r="18.5"/><circle class="cap" cx="25" cy="25" r="16"/>${ind}</svg>`;
}
const valueOf = (ch, c) => values.get(`${ch}:${c.cc}`);
function valText(c, v) {
  if (v === undefined) return "—";
  if (c.bi !== undefined) { const d = v - c.bi; return (d > 0 ? "+" : "") + d; }
  return String(v);
}
function knobHtml(ch, c) {
  const v = valueOf(ch, c);
  return `<div class="knob${v === undefined ? " unknown" : ""}" data-ch="${ch}" data-cc="${c.cc}" title="CC ${c.cc} · channel ${ch}">
    <div class="kl">${escapeHtml(c.label)}</div>
    ${knobSvg(v === undefined ? null : v / c.max, c.bi !== undefined)}
    <div class="kv">${valText(c, v)}</div></div>`;
}

/* ---------- Panel, drawn like the machine ---------- */
// Labels under the instrument pads, as on the machine.
const PAD_LABELS = { 1: "Kick Drum", 2: "Mbrane", 3: "Clsd Hi Hat", 4: "Open Hi Hat", 5: "Clap", 6: "Rim Shot", 7: "Crash", 8: "Ride", 9: "X Sample 1", 10: "X Sample 2", 11: "FM Synth", 16: "Effects" };

// Tags under the display bars, as on the machine.
const OLED_TAGS = ["KD", "MB", "CH", "OH", "CP", "RM", "CR", "RD", "X1", "X2", "FM"];
// Display: current kit, displayed instrument, and one volume bar (CC 7) per instrument.
function displayHtml(I) {
  const k = currentKit !== null ? db.kits[currentKit] : null;
  const kitTxt = currentKit === null ? "Kit ?" : `${k?.name || "Kit"} ${pad3(currentKit)}`;
  const bars = AB.INSTRUMENTS.map(x => {
    const v = values.get(`${x.ch}:7`);
    return `<div class="ob${x.ch === I.ch ? " on" : ""}" title="${escapeHtml(x.name)} · volume ${v ?? "unknown"}"><i style="height:${v === undefined ? 0 : Math.max(4, Math.round(100 * v / 127))}%"></i><b>${OLED_TAGS[x.ch - 1][0]}<br>${OLED_TAGS[x.ch - 1][1]}</b></div>`;
  }).join("");
  return `<div class="oled" id="abOled"><div class="l1"><span>${escapeHtml(kitTxt)}</span><span>${escapeHtml(I.name)} · ch ${I.ch}</span></div><div class="bars">${bars}</div></div>`;
}
function renderPanel() {
  const I = instOf(inst);
  const groups = I.groups.map(g => `<section class="ab-group"><h4>${escapeHtml(g.t)}</h4><div class="knobs">${g.p.map(c => knobHtml(I.ch, c)).join("")}</div></section>`).join("");
  const muteRow = I.mutes ? `<section class="ab-group"><h4>Mute <small>click = mutes the track</small></h4><div class="mutes">${I.mutes.map((m, i) =>
    `<button class="mute${mutes.get(i) ? " on" : ""}" data-mute="${i}" title="${mutes.has(i) ? "" : "Unknown until the machine sends it"}"><span class="cap"></span><span class="led"></span>${m.label}</button>`).join("")}</div></section>` : "";
  const pads = instruments().map(x => `<button class="pad itab${x.ch === I.ch ? " on" : ""}${x.ch === 16 ? " fx" : ""}" data-inst="${x.ch}" title="${escapeHtml(x.name)} · channel ${x.ch}"><span class="sq"></span><span class="led"></span><span class="pl">${PAD_LABELS[x.ch]}</span></button>`).join("");
  $("panel").innerHTML = `<div class="ab">
    <div class="ab-face">
      <header class="ab-head">
        <div class="ab-title"><b>ALPHA BASE <small>mk II</small></b><span>ANALOG DRUM SYNTHESIZER</span></div>
        ${displayHtml(I)}
      </header>
      <div class="ab-rule"></div>
      <div class="ab-groups">${groups}${muteRow}</div>
      <div class="ab-strip"><span>Instrument</span></div>
      <div class="ab-pads">${pads}</div>
    </div></div>
    <p class="hint pfoot">Drag vertically to adjust (Shift: fine), or use the wheel. For the panel to follow the machine: MIDI page, <b>TxCC = on</b>. Values show "—" until the control moves: kit contents are not decoded yet.</p>`;
}
// Updates a single knob (incoming CC) without redrawing everything.
function onValue(ch, cc) {
  if (view !== "panel") return;
  if (ch === 16 && cc === 93) { if (inst === 16) renderPanel(); return; }
  if (cc === 7 && ch <= 11) { const o = $("abOled"); if (o) o.outerHTML = displayHtml(instOf(inst)); }
  const el = document.querySelector(`.knob[data-ch="${ch}"][data-cc="${cc}"]`);
  if (!el) { if (ch !== inst) flashTab(ch); return; }
  const c = instOf(ch).groups.flatMap(g => g.p).find(x => x.cc === cc);
  el.outerHTML = knobHtml(ch, c);
}
function flashTab(ch) {
  const t = document.querySelector(`.itab[data-inst="${ch}"]`);
  if (!t) return;
  t.classList.remove("ping"); void t.offsetWidth; t.classList.add("ping");
}

/* ---------- Mouse ---------- */
let drag = null;
function initPanel() {
  const P = $("panel");
  P.addEventListener("click", e => {
    const t = e.target.closest(".itab");
    if (t) { inst = +t.dataset.inst; savePref("inst", inst); renderPanel(); return; }
    const m = e.target.closest(".mute");
    if (m) {
      const i = +m.dataset.mute, def = AB.GLOBAL.mutes[i], on = !mutes.get(i);
      mutes.set(i, on); sendCC(16, def.cc, on ? def.on : def.off); renderPanel();
    }
  });
  P.addEventListener("pointerdown", e => {
    const k = e.target.closest(".knob");
    if (!k || e.button !== 0) return;
    const ch = +k.dataset.ch, cc = +k.dataset.cc, c = instOf(ch).groups.flatMap(g => g.p).find(x => x.cc === cc);
    const v0 = valueOf(ch, c) ?? (c.bi ?? 0);
    drag = { ch, c, y: e.clientY, v0, last: v0 };
    k.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  P.addEventListener("pointermove", e => {
    if (!drag) return;
    const speed = (e.shiftKey ? 0.15 : 0.6) * drag.c.max / 127;
    setKnob(drag.ch, drag.c, Math.round(drag.v0 + (drag.y - e.clientY) * speed));
  });
  const end = () => { drag = null; };
  P.addEventListener("pointerup", end);
  P.addEventListener("pointercancel", end);
  P.addEventListener("wheel", e => {
    const k = e.target.closest(".knob");
    if (!k) return;
    e.preventDefault();
    const ch = +k.dataset.ch, c = instOf(ch).groups.flatMap(g => g.p).find(x => x.cc === +k.dataset.cc);
    setKnob(ch, c, (valueOf(ch, c) ?? c.bi ?? 0) + (e.deltaY < 0 ? 1 : -1));
  }, { passive: false });
}
function setKnob(ch, c, v) {
  v = Math.max(0, Math.min(c.max, v));
  if (valueOf(ch, c) === v) return;
  values.set(`${ch}:${c.cc}`, v);
  sendCC(ch, c.cc, v);
  const el = document.querySelector(`.knob[data-ch="${ch}"][data-cc="${c.cc}"]`);
  if (el) { el.querySelector("svg").outerHTML = knobSvg(v / c.max, c.bi !== undefined); el.querySelector(".kv").textContent = valText(c, v); el.classList.remove("unknown"); }
  if (c.cc === 7 && ch <= 11) { const o = $("abOled"); if (o) o.outerHTML = displayHtml(instOf(inst)); }
}
