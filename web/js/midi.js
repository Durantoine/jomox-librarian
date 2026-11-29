// MIDI connection to the Alpha Base and incoming messages.
// Connecting sends nothing: the machine may be playing.
"use strict";

const isMachinePort = p => PORT_MATCH.test(p.name) && !PORT_EXCLUDE.test(p.name) && p.state !== "disconnected";

async function ensureMidi() {
  if (midi) return true;
  if (!navigator.requestMIDIAccess) { toast("No MIDI here: open the app, or Chrome with make serve."); return false; }
  try { midi = await navigator.requestMIDIAccess({ sysex: true }); }
  catch { toast("MIDI access denied. Allow it in the site settings."); return false; }
  midi.onstatechange = onPortsChanged;
  return true;
}
async function connect(quiet = true) {
  if (!(await ensureMidi())) return;
  let input = null, output = null;
  midi.inputs.forEach(p => { if (!input && isMachinePort(p)) input = p; });
  midi.outputs.forEach(p => { if (!output && isMachinePort(p)) output = p; });
  if (conn?.input && conn.input !== input) conn.input.onmidimessage = null;
  if (!input || !output) {
    if (conn) toast("Alpha Base unplugged");
    else if (!quiet) toast("Alpha Base not found on USB: is it switched on and plugged in?");
    conn = null; render(); return;
  }
  const fresh = !conn;
  conn = { input, output };
  input.onmidimessage = onMidiMessage;
  if (!quiet) toast(fresh ? `Connected to ${output.name}` : `Alpha Base already connected (${output.name}): connection refreshed`);
  render();
}
let portTimer = null;
function onPortsChanged() { clearTimeout(portTimer); portTimer = setTimeout(() => connect(true), 600); }

function send(bytes) { if (conn) conn.output.send(bytes); }
function sendCC(ch, cc, v) { send([0xB0 | (ch - 1), cc, v]); }
function loadKit(n) {
  if (!conn) { toast("Alpha Base not connected"); return; }
  send([0xC0 | (AB.PC_CHANNEL.kit - 1), n]);
  currentKit = n;
  render();
}

function onMidiMessage(e) {
  const d = e.data, st = d[0] & 0xF0, ch = (d[0] & 0x0F) + 1;
  if (d[0] === 0xF0) { onSysex(d); return; }
  if (st === 0xB0) {
    if (ch === 16 && d[1] === 93) { const i = d[2] >> 1; mutes.set(i, (d[2] & 1) === 1); }
    else values.set(`${ch}:${d[1]}`, d[2]);
    onValue(ch, d[1]);
  } else if (st === 0xC0 && ch === AB.PC_CHANNEL.kit) { currentKit = d[1]; render(); }
}

/* ---------- Receiving kits ---------- */
function onSysex(m) {
  if (!AB.isKitDump(m)) return;
  if (receiving) {
    receiving.msgs.push(m);
    clearTimeout(receiving.timer);
    setReceiveText(`${receiving.msgs.length} kits received…`);
    if (receiving.msgs.length >= KIT_COUNT) finishReceiveAll();
    else receiving.timer = setTimeout(finishReceiveAll, 2500);
    return;
  }
  receiveSingle(m);
}
