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
// Buchstaben und Wörter: Der Wert ist die Stelle im Alphabet (A = 1 ... Z = 26). Wörter haben verschiedene Anfangsbuchstaben.
const BUCHSTABEN = [1, 2, 4, 5, 6, 7, 8, 11, 12, 13, 14, 15, 18, 19, 20];   // A B D E F G H K L M N O R S T
const WOERTER = { 1: "Apfel", 2: "Ball", 4: "Dach", 5: "Eis", 6: "Fisch", 7: "Gabel", 8: "Haus", 9: "Igel", 10: "Jacke", 11: "Katze",
  12: "Lampe", 13: "Maus", 14: "Nase", 15: "Ofen", 16: "Puppe", 18: "Rad", 19: "Sonne", 20: "Tisch", 21: "Uhr", 22: "Vogel", 23: "Wolke", 26: "Zug" };
const buchstabe = v => String.fromCharCode(64 + v);
const abc = () => einst.anzeige === "buchstaben" || einst.anzeige === "woerter";
function ziehe(k) {
  let pool;
  if (einst.anzeige === "buchstaben") pool = BUCHSTABEN.slice();
  else if (einst.anzeige === "woerter") pool = Object.keys(WOERTER).map(Number);
  else pool = Array.from({ length: einst.anzeige === "punkte" ? 6 : 10 }, (_, i) => i + 1);
  for (let m = pool.length - 1; m > 0; m--) { const q = Math.floor(Math.random() * (m + 1)); [pool[m], pool[q]] = [pool[q], pool[m]]; }
  return pool.slice(0, k);
}
function wort(v) {
  if (einst.anzeige === "punkte") return `${v} ${v === 1 ? "Punkt" : "Punkte"}`;
  if (einst.anzeige === "buchstaben") return buchstabe(v);
  if (einst.anzeige === "woerter") return WOERTER[v];
  return `${v}`;
}
function frageText() {
  return { zahlen: "Welche Zahl ist kleiner? Tippe darauf.", punkte: "Welche hat weniger Punkte? Tippe darauf.",
    buchstaben: "Welcher Buchstabe kommt zuerst im Alphabet? Tippe darauf.", woerter: "Welches Wort kommt zuerst im Alphabet? Tippe darauf." }[einst.anzeige];
}
function ergebnisText(getauscht) {
  const dieKleinere = { zahlen: "Die kleinere", punkte: "Die kleinere", buchstaben: "Der Buchstabe weiter vorne", woerter: "Das Wort weiter vorne" }[einst.anzeige];
  return getauscht ? `${dieKleinere} geht nach oben.` : `${dieKleinere} ist schon oben.`;
}
function nochmalText() {
  return { zahlen: "Schau noch mal. Die andere ist kleiner.", punkte: "Schau noch mal. Die andere hat weniger.",
    buchstaben: "Schau noch mal. Der andere kommt weiter vorne.", woerter: "Schau noch mal. Das andere kommt weiter vorne." }[einst.anzeige];
}
// Große Zahl-, Buchstaben- oder Wortkarte
function grosseZahl(v) {
  if (einst.anzeige === "woerter") {
    const t = text(WOERTER[v], {}); t.style.fontSize = "32px";
    const svg = el("svg", { viewBox: "-100 -40 200 80", "aria-hidden": "true" }, [el("rect", { x: -96, y: -34, width: 192, height: 68, rx: 34 }), t]);
    svg.style.width = "200px"; return svg;
  }
  const kinder = einst.anzeige === "punkte" ? punkte(v, 34) : [text(einst.anzeige === "buchstaben" ? buchstabe(v) : v, {})];
  return el("svg", { viewBox: "-40 -40 80 80", "aria-hidden": "true" }, [el("circle", { r: 36 }), ...kinder]);
}
// Karten füllen: Die erste liegt oben, die zweite unten
function fuelleKarten(host, vals) {
  vals.forEach((v, n) => {
    const b = host.children[n];
    b.replaceChildren(grosseZahl(v));
    b.dataset.wert = v;
    b.setAttribute("aria-label", `${n === 0 ? "Obere" : "Untere"} Karte: ${wort(v)}`);
  });
}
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
  zeichne(hostS1, true, { lay: S1.lay, netz: S1.netz, werte: S1.werte, anzeige: einst.anzeige, tr: 22, treff: 30 });
  setzeToken(hostS1, S1.lay, S1.werte, 0, true);
  waehlbar(hostS1, true, k => `Zahl: ${wort(S1.werte[k])}`);
  fuelleKarten($("kartenS1"), S1.werte);
  $("kartenS1").hidden = false;
  melde($("frageS1"), frageText(), "");
  const b = $("hauptS1"); b.textContent = "Zeig es mir"; b.className = "knopf gelb gross";
}
function s1Zeige(selbst) {
  S1.fertig = true;
  waehlbar(hostS1, false, null);
  $("kartenS1").hidden = true;
  setzeToken(hostS1, S1.lay, S1.werte, 1, true);
  hostS1.querySelector(".vgl").classList.add("aktiv");
  melde($("frageS1"), (selbst ? "Richtig! " : "") + ergebnisText(S1.werte[0] > S1.werte[1]), selbst ? "richtig" : "");
  const b = $("hauptS1"); b.textContent = "Weiter"; b.className = "knopf gruen gross";
}
function s1Antippen(wert, g) {
  if (S1.fertig) return;
  if (wert === Math.min(...S1.werte)) s1Zeige(true);
  else { wackeln(g); melde($("frageS1"), nochmalText(), "nochmal"); }
}
Array.from($("kartenS1").children).forEach(b => { b.onclick = () => s1Antippen(+b.dataset.wert, b); });
auswahlEreignis(hostS1, (k, g) => s1Antippen(S1.werte[k], g));
$("hauptS1").onclick = () => { if (S1.fertig) s1Neu(); else s1Zeige(false); };

// ---------- Stufe 2: kleines Netz ----------
// Bei jedem Kreis: Die zwei Zahlen, die dran sind, stehen groß unter dem Bild. Die kleinere antippen.
const NETZ4 = [[0, 1], [2, 3], [0, 2], [1, 3], [1, 2]];
const S2 = { netz: NETZ4, lay: layout(NETZ4, 4), werte: [], phase: "frage", pos: 0 };
const hostS2 = $("diaS2");

function s2Neu() {
  do { S2.werte = ziehe(4); } while (sortiert(S2.werte));
  S2.phase = "frage"; S2.pos = 0;
  zeichne(hostS2, true, { lay: S2.lay, netz: S2.netz, werte: S2.werte, anzeige: einst.anzeige, tr: 18, treff: 25 });
  s2Zeige(frageText(), "");
}
// Bild, Karten und Knopf passend zur Phase
function s2Zeige(t, art) {
  const L = S2.lay, ende = S2.pos >= L.ord.length;
  const fokus = S2.phase === "frage" ? L.ord[S2.pos] : null;
  const { an } = ablauf(L, S2.werte, S2.pos);
  const ok = sortiert(an.map(x => x.v));
  hostS2.firstChild.querySelectorAll(".tok").forEach(g => {
    const k = +g.dataset.t, tk = an.find(x => x.k === k);
    const dran = fokus && (tk.w === fokus.i || tk.w === fokus.j);
    const [x, y] = dran ? fokusPlatz(fokus, tk) : tokenPlatz(L, tk, ende);
    g.style.transform = `translate(${x}px, ${y}px)`;
    g.classList.toggle("fokus", !!dran);
    g.classList.toggle("dim", !!fokus && !dran);
    g.classList.toggle("sortiert", ende && ok);
  });
  const letzte = S2.pos > 0 ? L.ord[S2.pos - 1].idx : -1;
  hostS2.firstChild.querySelectorAll(".vgl").forEach(g => {
    const idx = +g.dataset.idx;
    g.classList.toggle("aktiv", idx === letzte && !fokus);
    g.classList.toggle("naechste", !!fokus && idx === fokus.idx);
    g.classList.toggle("zukunft", L.ord.findIndex(it => it.idx === idx) >= S2.pos && !(fokus && idx === fokus.idx));
  });
  // Antippbar sind nur die zwei Zahlen, die dran sind
  waehlbar(hostS2, !!fokus, k => `Zahl: ${wort(S2.werte[k])}`);
  hostS2.querySelectorAll(".tok:not(.fokus)").forEach(g => { g.removeAttribute("tabindex"); g.removeAttribute("role"); g.removeAttribute("aria-label"); });
  // Große Karten: oben liegt die Zahl auf der oberen Leitung, unten die auf der unteren
  const karten = $("kartenS2");
  karten.hidden = !fokus;
  if (fokus) fuelleKarten(karten, [an[fokus.i].v, an[fokus.j].v]);
  const b = $("hauptS2");
  if (S2.phase === "frage") { b.textContent = "Zeig es mir"; b.className = "knopf gelb gross"; }
  else if (S2.phase === "antwort") { b.textContent = "Weiter"; b.className = "knopf gruen gross"; }
  else { b.textContent = "Nochmal"; b.className = "knopf gruen gross"; }
  melde($("frageS2"), t, art);
}
// Der Kreis rechnet: Die kleinere geht nach oben
function s2Rechne(selbst) {
  const it = S2.lay.ord[S2.pos], vor = ablauf(S2.lay, S2.werte, S2.pos).an;
  const getauscht = vor[it.i].v > vor[it.j].v;
  S2.pos++;
  let t = (selbst ? "Richtig! " : "") + ergebnisText(getauscht);
  if (S2.pos >= S2.lay.ord.length) {
    S2.phase = "fertig";
    t += ` Fertig! Ganz oben liegt: ${wort(Math.min(...S2.werte))}.`;
  } else S2.phase = "antwort";
  s2Zeige(t, selbst ? "richtig" : "");
}
function s2Weiter() {
  S2.phase = "frage";
  s2Zeige(frageText(), "");
}
function s2Antippen(wert, g) {
  if (S2.phase !== "frage") return;
  const it = S2.lay.ord[S2.pos], an = ablauf(S2.lay, S2.werte, S2.pos).an;
  if (wert === Math.min(an[it.i].v, an[it.j].v)) s2Rechne(true);
  else { wackeln(g); melde($("frageS2"), nochmalText(), "nochmal"); }
}
Array.from($("kartenS2").children).forEach(b => { b.onclick = () => s2Antippen(+b.dataset.wert, b); });
auswahlEreignis(hostS2, (k, g) => { if (g.classList.contains("fokus")) s2Antippen(S2.werte[k], g); });
$("hauptS2").onclick = () => {
  if (S2.phase === "frage") s2Rechne(false);
  else if (S2.phase === "antwort") s2Weiter();
  else s2Neu();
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
