"use strict";
// Stufe 1 (ein Kreis), Stufe 2 (kleines Netz mit 4 Leitungen) und die Stufenwahl hinter dem Zahnrad.
// Stufe 3 (großes Netz) steckt in app.js.

const EINST = "sortiernetzwerk-einst-v1";
const einst = { stufe: 3, anzeige: "zahlen", vorlesen: false, toene: false };
try { Object.assign(einst, JSON.parse(localStorage.getItem(EINST)) || {}); } catch (e) { /* ok */ }
{
  const pm = new URLSearchParams(location.search).get("stufe");   // ?stufe=1 legt die Stufe fest
  if (["1", "2", "3"].includes(pm)) einst.stufe = +pm;
}
function sichern() { try { localStorage.setItem(EINST, JSON.stringify(einst)); } catch (e) { /* ok */ } }

// ---------- Ton und Sprache ----------
let audio = null;
function ton(gut) {
  if (!einst.toene) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = "sine"; o.frequency.value = gut ? 660 : 220; g.gain.value = 0.15;
    o.connect(g); g.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + (gut ? 0.25 : 0.35));
  } catch (e) { /* kein Ton */ }
}
function sag(t) {
  if (!einst.vorlesen || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t); u.lang = "de-DE";
  speechSynthesis.speak(u);
}
// Meldung im Textfeld. art: "" | "richtig" | "nochmal"
function melde(feld, t, art) {
  feld.textContent = t; feld.className = "erklaerung " + (art || "");
  sag(t);
  if (art === "richtig") ton(true); else if (art === "nochmal") ton(false);
}

// ---------- Hilfen ----------
function ziehe(k) {
  const max = einst.anzeige === "punkte" ? 6 : 10;
  const pool = Array.from({ length: max }, (_, i) => i + 1);
  for (let m = pool.length - 1; m > 0; m--) { const q = Math.floor(Math.random() * (m + 1)); [pool[m], pool[q]] = [pool[q], pool[m]]; }
  return pool.slice(0, k);
}
const wort = v => einst.anzeige === "punkte" ? `${v} ${v === 1 ? "Punkt" : "Punkte"}` : `${v}`;
function setzeToken(host, lay, werte, pos, nurEnde) {
  const { toks } = ablauf(lay, werte, pos);
  const svg = host.firstChild, ende = pos >= lay.ord.length;
  toks.forEach(t => {
    const g = svg.querySelector(`.tok[data-t="${t.k}"]`);
    const [x, y] = nurEnde ? tokenPlatz(lay, t, pos > 0) : tokenPlatz(lay, t, ende);
    g.style.transform = `translate(${x}px, ${y}px)`;
  });
  return { toks, ende };
}
function waehlbar(host, an, namen) {
  host.classList.toggle("waehlbar", an);
  host.querySelectorAll(".tok").forEach(g => {
    if (an) { g.setAttribute("tabindex", "0"); g.setAttribute("role", "button"); g.setAttribute("aria-label", namen(+g.dataset.t)); }
    else { g.removeAttribute("tabindex"); g.removeAttribute("role"); g.removeAttribute("aria-label"); }
  });
}
function wackeln(g) { g.classList.remove("wackel"); void g.getBoundingClientRect(); g.classList.add("wackel"); }
function auswahlEreignis(host, f) {
  host.addEventListener("click", e => { const g = e.target.closest(".tok"); if (g && host.classList.contains("waehlbar")) f(+g.dataset.t, g); });
  host.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const g = e.target.closest(".tok"); if (g && host.classList.contains("waehlbar")) { e.preventDefault(); f(+g.dataset.t, g); }
  });
}

// ---------- Stufe 1: ein Kreis ----------
const S1 = { netz: [[0, 1]], lay: layout([[0, 1]], 2), werte: [1, 2], fertig: false };
const hostS1 = $("diaS1");
function s1Neu() {
  S1.werte = ziehe(2); S1.fertig = false;
  zeichne(hostS1, true, { lay: S1.lay, netz: S1.netz, werte: S1.werte, anzeige: einst.anzeige, tr: 22 });
  setzeToken(hostS1, S1.lay, S1.werte, 0, true);
  waehlbar(hostS1, true, k => einst.anzeige === "punkte" ? `${wort(S1.werte[k])}` : `Zahl ${S1.werte[k]}`);
  melde($("frageS1"), einst.anzeige === "punkte" ? "Welche hat weniger Punkte? Tippe darauf." : "Welche Zahl ist kleiner? Tippe darauf.", "");
  const b = $("hauptS1"); b.textContent = "Zeig es mir"; b.className = "knopf gelb gross";
}
function s1Zeige(selbst) {
  S1.fertig = true;
  waehlbar(hostS1, false, null);
  setzeToken(hostS1, S1.lay, S1.werte, 1, true);
  hostS1.querySelector(".vgl").classList.add("aktiv");
  const getauscht = S1.werte[0] > S1.werte[1];
  melde($("frageS1"), (selbst ? "Richtig! " : "") + (getauscht ? "Die kleinere geht nach oben." : "Die kleinere ist schon oben."), selbst ? "richtig" : "");
  const b = $("hauptS1"); b.textContent = "Weiter"; b.className = "knopf gruen gross";
}
auswahlEreignis(hostS1, (k, g) => {
  if (S1.fertig) return;
  if (S1.werte[k] === Math.min(...S1.werte)) s1Zeige(true);
  else { wackeln(g); melde($("frageS1"), "Schau noch mal. Die andere ist kleiner.", "nochmal"); }
});
$("hauptS1").onclick = () => { if (S1.fertig) s1Neu(); else s1Zeige(false); };

// ---------- Stufe 2: kleines Netz ----------
const NETZ4 = [[0, 1], [2, 3], [0, 2], [1, 3], [1, 2]];
const S2 = { netz: NETZ4, lay: layout(NETZ4, 4), werte: [], phase: "tipp", pos: 0, tipp: -1 };
const hostS2 = $("diaS2");

function s2Frage() {
  const it = S2.lay.ord[S2.pos], an = ablauf(S2.lay, S2.werte, S2.pos).an;
  return `Oben ${wort(an[it.i].v)}, unten ${wort(an[it.j].v)}. Tauschen oder bleiben?`;
}
function s2Neu() {
  do { S2.werte = ziehe(4); } while (sortiert(S2.werte));
  S2.phase = "tipp"; S2.pos = 0; S2.tipp = -1;
  zeichne(hostS2, true, { lay: S2.lay, netz: S2.netz, werte: S2.werte, anzeige: einst.anzeige, tr: 17 });
  s2Zeige("Welche landet ganz oben? Tippe darauf.", "");
}
// Bild und Knöpfe passend zur Phase
function s2Zeige(t, art) {
  const L = S2.lay, ende = S2.pos >= L.ord.length;
  const { toks } = setzeToken(hostS2, L, S2.werte, S2.pos, false);
  const ok = sortiert(ablauf(L, S2.werte, S2.pos).an.map(x => x.v));
  toks.forEach(tk => {
    const g = hostS2.firstChild.querySelector(`.tok[data-t="${tk.k}"]`);
    g.classList.toggle("sortiert", ende && ok);
    g.classList.toggle("getippt", tk.k === S2.tipp && !ende);
  });
  const naechste = S2.phase === "lauf" && !ende ? L.ord[S2.pos].idx : -1;
  const letzte = S2.pos > 0 ? L.ord[S2.pos - 1].idx : -1;
  hostS2.firstChild.querySelectorAll(".vgl").forEach(g => {
    const idx = +g.dataset.idx, pl = L.ord.findIndex(it => it.idx === idx);
    g.classList.toggle("aktiv", idx === letzte);
    g.classList.toggle("naechste", idx === naechste);
    g.classList.toggle("zukunft", pl >= S2.pos && idx !== naechste);
  });
  waehlbar(hostS2, S2.phase === "tipp", k => wort(S2.werte[k]));
  $("knoepfeS2").hidden = S2.phase !== "lauf";
  const b = $("hauptS2");
  if (S2.phase === "tipp") { b.textContent = "Ohne Tipp starten"; b.className = "knopf leise gross"; }
  else if (S2.phase === "lauf") { b.textContent = "Zeig es mir"; b.className = "knopf leise gross"; }
  else { b.textContent = "Nochmal"; b.className = "knopf gruen gross"; }
  melde($("frageS2"), t, art);
}
function s2Los(vorsatz) { S2.phase = "lauf"; s2Zeige(vorsatz + s2Frage(), ""); }
function s2Schritt(vorsatz, art) {
  S2.pos++;
  if (S2.pos >= S2.lay.ord.length) {
    S2.phase = "fertig";
    const lo = Math.min(...S2.werte);
    let t = `Fertig! Ganz oben liegt ${wort(lo)}.`;
    if (S2.tipp >= 0) t += S2.werte[S2.tipp] === lo ? " Du hattest recht!" : ` Du hattest ${wort(S2.werte[S2.tipp])} getippt.`;
    s2Zeige((vorsatz || "") + t, "richtig");
  } else s2Zeige(vorsatz + s2Frage(), art);
}
function s2Antwort(tausch) {
  const it = S2.lay.ord[S2.pos], an = ablauf(S2.lay, S2.werte, S2.pos).an, a = an[it.i].v, b = an[it.j].v;
  const soll = a > b;
  if (tausch === soll) s2Schritt("Richtig! ", "richtig");
  else melde($("frageS2"), `Schau noch mal: oben ${wort(a)}, unten ${wort(b)}. Die kleinere muss nach oben. ` + (soll ? `${wort(a)} ist größer, also tauschen.` : `${wort(a)} ist schon kleiner, also bleiben.`), "nochmal");
}
auswahlEreignis(hostS2, k => { if (S2.phase === "tipp") { S2.tipp = k; s2Los(`Du tippst auf ${wort(S2.werte[k])}. `); } });
$("tauschen2").onclick = () => s2Antwort(true);
$("bleiben2").onclick = () => s2Antwort(false);
$("hauptS2").onclick = () => {
  if (S2.phase === "tipp") s2Los("");
  else if (S2.phase === "fertig") s2Neu();
  else {
    const it = S2.lay.ord[S2.pos], an = ablauf(S2.lay, S2.werte, S2.pos).an, a = an[it.i].v, b = an[it.j].v;
    s2Schritt(`Oben ${wort(a)}, unten ${wort(b)}: ` + (a > b ? "Tauschen. " : "Bleiben. "), "");
  }
};

// ---------- Stufe wählen ----------
const NAMEN = { 1: "Stufe 1 · Ein Kreis", 2: "Stufe 2 · Kleines Netz", 3: "Stufe 3 · Großes Netz" };
function zeigeStufe() {
  const st = einst.stufe;
  $("s1").hidden = st !== 1; $("s2").hidden = st !== 2;
  document.querySelector(".reiter").hidden = st !== 3;
  $("stufenname").textContent = NAMEN[st];
  if (st === 3) setzeTab("lauf"); else { $("lauf").hidden = true; $("bau").hidden = true; $("det").hidden = true; }
  if (st === 1) s1Neu();
  if (st === 2) s2Neu();
  document.querySelectorAll("#stufenWahl .knopf").forEach(b => b.setAttribute("aria-pressed", +b.dataset.stufe === st));
  $("anzeigeBox").hidden = st === 3;
}

const menue = $("menue");
document.querySelectorAll("#stufenWahl .knopf").forEach(b => {
  b.onclick = () => { einst.stufe = +b.dataset.stufe; sichern(); zeigeStufe(); };
});
$("anzeige").onchange = () => { einst.anzeige = $("anzeige").value; sichern(); zeigeStufe(); };
$("vorlesen").onchange = () => { einst.vorlesen = $("vorlesen").checked; sichern(); if (!einst.vorlesen && window.speechSynthesis) speechSynthesis.cancel(); };
$("toene").onchange = () => { einst.toene = $("toene").checked; sichern(); ton(true); };
$("menueZu").onclick = () => menue.close();

// Zahnrad: 2 Sekunden halten (oder Eingabetaste), damit Kinder nichts verstellen
const zr = $("zahnrad");
let halt0 = 0, haltRaf = 0;
function oeffneMenue() {
  $("anzeige").value = einst.anzeige; $("vorlesen").checked = einst.vorlesen; $("toene").checked = einst.toene;
  menue.showModal();
}
function haltEnde() { cancelAnimationFrame(haltRaf); zr.classList.remove("haelt"); zr.style.removeProperty("--anteil"); }
function haltTick() {
  const a = Math.min(1, (performance.now() - halt0) / 2000);
  zr.style.setProperty("--anteil", (a * 100) + "%");
  if (a >= 1) { haltEnde(); oeffneMenue(); } else haltRaf = requestAnimationFrame(haltTick);
}
zr.addEventListener("pointerdown", e => { e.preventDefault(); halt0 = performance.now(); zr.classList.add("haelt"); haltRaf = requestAnimationFrame(haltTick); });
["pointerup", "pointerleave", "pointercancel"].forEach(n => zr.addEventListener(n, haltEnde));
zr.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); oeffneMenue(); } });

zeigeStufe();
