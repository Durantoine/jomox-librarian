// Constants, global state, preferences and small UI helpers.
"use strict";

const MACHINE = "AlphaBase-MkII";                       // folder name inside the data folder
const PORT_MATCH = /jomox|alpha\s*base/i;
const PORT_EXCLUDE = /\biac\b|gestionnaire/i;          // IAC buses named "… Alpha Base" are not the machine
const KIT_COUNT = 128;
const TYPES = ["techno", "house", "electro", "breaks", "industrial", "minimal", "acid", "experimental", "other"];

const $ = id => document.getElementById(id);
const pad3 = n => String(n).padStart(3, "0");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtDate = iso => iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" }) : "never";
const icon = (id, cls = "i") => `<svg class="${cls}"><use href="#i-${id}"/></svg>`;
const escapeHtml = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let db = null;              // machine database (JSON file in the data folder)
let midi = null;            // MIDI access
let conn = null;            // { input, output } while the machine is plugged in
let view = loadPref("view", "kits");             // "kits" or "panel"
let inst = +loadPref("inst", "1");               // channel of the displayed instrument (16: effects)
let selected = 0;           // kit selected in the grid
let currentKit = null;      // kit currently loaded on the machine (last known Program Change)
let receiving = null;       // { msgs, timer } during "Receive all kits"
const values = new Map();   // "channel:cc" -> last known value
const mutes = new Map();    // instrument index -> true if muted

function loadPref(k, d) { try { return localStorage.getItem("jl." + k) ?? d; } catch { return d; } }
function savePref(k, v) { try { localStorage.setItem("jl." + k, v); } catch {} }

let toastTimer;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 4200); }
// Confirmation dialog. onOpen can set up a field; read(), called on confirm, returns its value.
function askConfirm({ title, html, ok = "Confirm", cancel = "Cancel", onOpen, read }) {
  return new Promise(resolve => {
    $("mTitle").textContent = title; $("mBody").innerHTML = html; $("mOk").textContent = ok; $("mCancel").textContent = cancel;
    const m = $("modal"); m.classList.add("show"); $("mOk").focus();
    if (onOpen) onOpen();
    const close = v => { m.classList.remove("show"); document.removeEventListener("keydown", onKey); resolve(v); };
    const onKey = e => { if (e.key === "Escape") close(false); if (e.key === "Enter") close(read ? read() : true); };
    document.addEventListener("keydown", onKey);
    $("mOk").onclick = () => close(read ? read() : true);
    $("mCancel").onclick = () => close(false);
    m.onclick = e => { if (e.target === m) close(false); };
  });
}
