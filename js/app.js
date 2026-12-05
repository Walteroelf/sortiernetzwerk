"use strict";
// Sortiernetzwerk: 6 Leitungen. Ein Netzwerk ist eine Liste von Vergleichen [links, rechts] (Leitung 0 bis 5).
// An jedem Vergleich geht die kleinere Zahl auf die linke Leitung, die größere auf die rechte.

const N = 6;
const VORLAGEN = {
  // Das Netz aus der Spielanleitung (Schulhof): 3 + 3 + 3 + 2 + 1 Vergleiche in 5 Schichten
  schulhof: [[0,1],[2,3],[4,5],[0,2],[1,4],[3,5],[0,1],[2,3],[4,5],[1,2],[3,4],[2,3]],
  optimal: [[0,5],[1,3],[2,4],[1,2],[3,4],[0,3],[2,5],[0,1],[2,3],[4,5],[1,2],[3,4]],
  blasen: (() => { const l = []; for (let k = N - 1; k >= 1; k--) for (let i = 0; i < k; i++) l.push([i, i + 1]); return l; })(),
};
const SPEICHER = "sortiernetzwerk-netz-v2";

const $ = id => document.getElementById(id);
const SVGNS = "http://www.w3.org/2000/svg";

// ---------- Rechnen ----------
function schichten(netz, n = N) {
  // Beim Selberbauen hat jeder Vergleich seine Runde schon: [i, j, runde]
  if (netz.length && netz.every(c => c.length > 2)) return netz.map((c, idx) => ({ i: c[0], j: c[1], idx, layer: c[2] }));
  const letzte = Array(n).fill(-1);
  return netz.map((c, idx) => {
    const l = Math.max(letzte[c[0]], letzte[c[1]]) + 1;
    letzte[c[0]] = letzte[c[1]] = l;
    return { i: c[0], j: c[1], idx, layer: l };
  });
}

// Bild: Zahlen laufen von links (IN) nach rechts (OUT). Jeder Kreis ist ein Vergleich.
const LANE = 60, OBEN = 70, SP = 96, ERSTE = 140, RK = 20, INX = 40, KASTEN = 34;
const laneY = w => OBEN + w * LANE;

function layout(netz, n = N, mindestRunden = 0) {
  const items = schichten(netz, n);
  const nl = items.reduce((m, it) => Math.max(m, it.layer + 1), mindestRunden);
  let maxY = laneY(n - 1);
  for (let l = 0; l < nl; l++) {
    const gr = items.filter(it => it.layer === l).sort((a, b) => (a.i + a.j) - (b.i + b.j) || a.i - b.i);
    let prev = -1e9;
    for (const it of gr) {
      it.x = ERSTE + l * SP;
      it.y = Math.max((laneY(it.i) + laneY(it.j)) / 2, prev + 2 * RK + 8);
      prev = it.y; maxY = Math.max(maxY, it.y);
    }
  }
  const ord = items.slice().sort((a, b) => a.layer - b.layer || a.idx - b.idx);
  const outX = ERSTE + (Math.max(nl, 1) - 1) * SP + 96;
  return { n, items, ord, nl, outX, breite: outX + 50, hoehe: maxY + 60 };
}

function ablauf(lay, werte, pos) {
  const toks = werte.map((v, k) => ({ k, v, w: k, node: null }));
  const an = toks.slice();
  let getauscht = false;
  for (let s = 0; s < pos; s++) {
    const it = lay.ord[s], a = an[it.i], b = an[it.j];
    getauscht = a.v > b.v;
    if (getauscht) { an[it.i] = b; an[it.j] = a; b.w = it.i; a.w = it.j; }
    a.node = b.node = it;
  }
  return { toks, an, getauscht };
}

// Platz einer Zahl: im Eingangskasten, hinter dem letzten Kreis oder im Ausgangskasten
function tokenPlatz(lay, t, ende) {
  if (ende) return [lay.outX, laneY(t.w)];
  if (!t.node) return [INX, laneY(t.w)];
  return [t.node.x + 40, t.node.y + (t.w === t.node.i ? -22 : 22)];
}
// Die zwei Zahlen, die als Nächstes verglichen werden, warten direkt vor dem Kreis
function fokusPlatz(it, t) { return [it.x - 50, it.y + (t.w === it.i ? -22 : 22)]; }

function sortiert(a) { return a.every((x, k) => k === 0 || a[k - 1] <= x); }
function laeuft(netz, arr) {
  const a = arr.slice();
  for (const [i, j] of netz) if (a[i] > a[j]) { const t = a[i]; a[i] = a[j]; a[j] = t; }
  return sortiert(a);
}
function alleReihenfolgen() {
  const out = [];
  (function bau(rest, acc) {
    if (!rest.length) { out.push(acc); return; }
    rest.forEach((v, k) => bau(rest.filter((_, m) => m !== k), acc.concat(v)));
  })([1, 2, 3, 4, 5, 6], []);
  return out;
}
const REIHENFOLGEN = alleReihenfolgen();
function fehler(netz) { return REIHENFOLGEN.filter(p => !laeuft(netz, p)); }

// ---------- Zustand ----------
const MAXR = 9;
let netz = [];
let werte = [5, 3, 6, 1, 4, 2];
let verlauf = [0];          // Positionen im Ablauf
let vorgemerkt = null;      // erste gewählte Leitung beim Bauen
let runden = 1;             // Anzahl Runden beim Bauen (abgeleitet)
let aktiv = 0;              // gerade bearbeitete Runde beim Bauen
let rueck = [];             // Rückgängig-Speicher
let ueberfl = new Set();    // überflüssige Vergleiche (Index)
netz = laden();
normal();
let lay = layout(netz);

// Vergleiche ohne Runde bekommen die frühestmögliche Runde
function mitRunden(v) {
  const L = schichten(v.map(c => [c[0], c[1]]));
  return v.map((c, k) => [c[0], c[1], L[k].layer]);
}
function normal() { runden = Math.min(MAXR, Math.max(1, aktiv + 1, ...netz.map(c => c[2] + 1))); aktiv = Math.min(aktiv, runden - 1); }
function laden() {
  try {
    const t = JSON.parse(localStorage.getItem(SPEICHER));
    if (Array.isArray(t) && t.every(c => Array.isArray(c) && c.length === 3 && c[0] >= 0 && c[1] < N && c[0] < c[1] && c[2] >= 0 && c[2] < MAXR)) return t;
  } catch (e) { /* kein Speicher */ }
  return mitRunden(VORLAGEN.schulhof);
}
function speichern() { try { localStorage.setItem(SPEICHER, JSON.stringify(netz)); } catch (e) { /* ok */ } }

// ---------- Bild zeichnen ----------
function el(name, attrs, kind) {
  const e = document.createElementNS(SVGNS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (kind) for (const c of kind) e.appendChild(c);
  return e;
}
function text(s, attrs) { const t = el("text", attrs); t.textContent = s; return t; }

function kante(ax, ay, bx, by, pfeil, w) {
  const d = (bx - ax) * 0.5;
  return el("path", { class: "kante", "data-w": w, d: `M${ax} ${ay} C${ax + d} ${ay} ${bx - d} ${by} ${bx} ${by}`, "marker-end": `url(#${pfeil})` });
}

// Würfelbild: 1 bis 6 Punkte im Kreis
const PUNKTE = { 1: [[0,0]], 2: [[-1,-1],[1,1]], 3: [[-1,-1],[0,0],[1,1]], 4: [[-1,-1],[1,-1],[-1,1],[1,1]],
  5: [[-1,-1],[1,-1],[0,0],[-1,1],[1,1]], 6: [[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]] };
function punkte(v, r) {
  return (PUNKTE[v] || []).map(([a, b]) => el("circle", { class: "pt", cx: a * r * 0.42, cy: b * r * 0.42, r: r * 0.16 }));
}

function zeichne(host, mitZahlen, ctx = {}) {
  const L = ctx.lay || lay, n = L.n, vals = ctx.werte || werte, nc = ctx.netz || netz;
  const pf = "pfeil-" + host.id;
  const svg = el("svg", { viewBox: `0 0 ${L.breite} ${L.hoehe}`, role: "img",
    "aria-label": `Sortiernetzwerk mit ${n} Leitungen, ${nc.length} Vergleichen und ${L.nl} Runden` });
  svg.appendChild(el("defs", {}, [el("marker", { id: pf, viewBox: "0 0 12 12", refX: 11, refY: 6, markerWidth: 12, markerHeight: 12, markerUnits: "userSpaceOnUse", orient: "auto" },
    [el("path", { class: "spitze", d: "M1 1 L11 6 L1 11 Z" })])]));
  svg.appendChild(text("IN", { class: "etikett", x: INX, y: 26, "text-anchor": "middle" }));
  svg.appendChild(text("OUT", { class: "etikett", x: L.outX, y: 26, "text-anchor": "middle" }));
  for (let l = 0; l < L.nl; l++) {
    if (ctx.runden) svg.appendChild(el("rect", { class: "band" + (l === ctx.aktiv ? " aktiv" : ""), "data-runde": l, x: ERSTE + l * SP - SP / 2 + 2, y: 38, width: SP - 4, height: L.hoehe - 50, rx: 10 }));
    svg.appendChild(text("Runde " + (l + 1), { class: "schichtname", "data-runde": ctx.runden ? l : null, x: ERSTE + l * SP, y: 26, "text-anchor": "middle" }));
  }
  // Kästen (beim Bauen antippbar: so wählt man die Leitungen)
  for (let w = 0; w < n; w++) for (const x of [INX, L.outX]) {
    const teile = [el("rect", { class: "kasten", "data-w": w, x: x - KASTEN / 2, y: laneY(w) - KASTEN / 2, width: KASTEN, height: KASTEN, rx: 4 }),
      text(w + 1, { class: "kastenzahl", x, y: laneY(w) + 1 })];
    teile.forEach(t => svg.appendChild(t));
  }
  // Kanten: je Leitung vom Eingang über alle Kreise bis zum Ausgang
  for (let w = 0; w < n; w++) {
    const folge = L.items.filter(it => it.i === w || it.j === w).sort((a, b) => a.layer - b.layer);
    let ax = INX + KASTEN / 2, ay = laneY(w);
    for (const it of folge) {
      const oben = w === it.i;
      const bx = it.x - RK * 0.8, by = it.y + (oben ? -RK * 0.6 : RK * 0.6);
      svg.appendChild(kante(ax, ay, bx, by, pf, w));
      ax = it.x + RK * 0.8; ay = it.y + (oben ? -RK * 0.6 : RK * 0.6);
    }
    svg.appendChild(kante(ax, ay, L.outX - KASTEN / 2 - 3, laneY(w), pf, w));
  }
  // Kreise
  for (const it of L.items) {
    const g = el("g", { class: "vgl", "data-idx": it.idx });
    g.appendChild(el("circle", { class: "halo", cx: it.x, cy: it.y, r: RK + 7 }));
    g.appendChild(el("circle", { class: "knoten", cx: it.x, cy: it.y, r: RK }));
    if (!mitZahlen) {
      g.setAttribute("tabindex", "0"); g.setAttribute("role", "button");
      g.setAttribute("aria-label", `Vergleich Leitung ${it.i + 1} und ${it.j + 1}, Runde ${it.layer + 1}`);
    }
    svg.appendChild(g);
  }
  if (mitZahlen) {
    const r = ctx.tr || 17;
    vals.forEach((v, k) => {
      const inhalt = ctx.anzeige === "punkte" ? punkte(v, r) : [text(ctx.anzeige === "buchstaben" || ctx.anzeige === "woerter" ? String.fromCharCode(64 + v) : v, {})];
      const treff = ctx.treff ? [el("circle", { class: "treff", r: ctx.treff })] : [];
      svg.appendChild(el("g", { class: "tok", "data-t": k }, [el("circle", { r }), ...inhalt, ...treff]));
    });
  }
  host.replaceChildren(svg);
}

// ---------- Durchlauf ----------
const hostLauf = $("diaLauf"), hostBau = $("diaBau");
hostBau.classList.add("bau");
const raten = () => $("raten").checked;
const einzeln = () => raten() || $("schritt").value === "einzeln";
const pos = () => verlauf[verlauf.length - 1];
let meldung = null;   // { text, art } für Rückmeldung beim Raten

function baueLauf() {
  zeichne(hostLauf, true);
  verlauf = [0]; meldung = null;
  aktualisiereLauf();
}

function naechsterPos() {
  const p = pos(); if (p >= lay.ord.length) return p;
  if (einzeln()) return p + 1;
  let q = p; const l = lay.ord[p].layer;
  while (q < lay.ord.length && lay.ord[q].layer === l) q++;
  return q;
}

function aktualisiereLauf() {
  const p = pos(), ende = p >= lay.ord.length;
  const von = verlauf.length > 1 ? verlauf[verlauf.length - 2] : p;
  const { toks, an } = ablauf(lay, werte, p);
  const fertigAbl = ende && lay.ord.length > 0;
  const ok = sortiert(an.map(t => t.v));
  const svg = hostLauf.firstChild;
  const fokus = raten() && !ende ? lay.ord[p] : null;
  toks.forEach(t => {
    const g = svg.querySelector(`.tok[data-t="${t.k}"]`);
    const dran = fokus && (t.w === fokus.i || t.w === fokus.j);
    const [px, py] = dran ? fokusPlatz(fokus, t) : tokenPlatz(lay, t, ende);
    g.style.transform = `translate(${px}px, ${py}px)`;
    g.classList.toggle("sortiert", ende && ok);
    g.classList.toggle("falsch", ende && !ok);
    g.classList.toggle("null", nullEins && t.v === 0);
    g.classList.toggle("eins", nullEins && t.v === 1);
    g.classList.toggle("fokus", !!dran);
    g.classList.toggle("dim", !!fokus && !dran);
  });
  const aktivSet = new Set(lay.ord.slice(von, p).map(it => it.idx));
  const naechste = raten() && !ende ? lay.ord[p].idx : -1;
  svg.querySelectorAll(".vgl").forEach(g => {
    const idx = +g.dataset.idx, pl = lay.ord.findIndex(it => it.idx === idx);
    g.classList.toggle("aktiv", aktivSet.has(idx));
    g.classList.toggle("naechste", idx === naechste);
    g.classList.toggle("zukunft", pl >= p && idx !== naechste);
  });

  // Zählerzeile: Ein Kind macht jeden Vergleich einzeln, das Netz alle Vergleiche einer Schicht zugleich
  {
    const gesamt = lay.ord.length, runde = p === 0 ? 0 : lay.ord[p - 1].layer + 1;
    $("balkenKind").style.width = gesamt ? (100 * p / gesamt) + "%" : "0%";
    $("balkenNetz").style.width = lay.nl ? (100 * runde / lay.nl) + "%" : "0%";
    $("zahlKind").textContent = gesamt ? `${p} von ${gesamt}` : "–";
    $("zahlNetz").textContent = lay.nl ? `${runde} von ${lay.nl}` : "–";
    $("wettText").textContent = ende && gesamt
      ? `${gesamt} gegen ${lay.nl} Runden: Das Netz ist ${(gesamt / lay.nl).toLocaleString("de-DE", { maximumFractionDigits: 1 })}-mal so schnell.`
      : "Eine Runde: alle Kinder zugleich.";
  }
  $("zurueck").disabled = verlauf.length <= 1;
  $("weiter").disabled = ende; $("durch").disabled = ende;
  $("gehKnoepfe").hidden = raten();
  $("ratenKnoepfe").hidden = !raten() || ende;
  $("schritt").disabled = raten();
  $("vonVorn").disabled = p === 0 && verlauf.length === 1;

  const e = $("erklaerung"); e.className = "erklaerung";
  if (meldung) { e.textContent = meldung.text; e.classList.add(meldung.art); return; }
  if (ende) {
    if (!lay.ord.length) e.textContent = "Dieses Netzwerk hat noch keine Vergleiche. Baue eins unter „Selbst bauen“.";
    else if (ok) { e.textContent = "Fertig! Die Zahlen sind sortiert. Die kleinste ist oben."; e.classList.add("richtig"); }
    else { e.textContent = "Fertig, aber die Zahlen sind nicht sortiert. Dieses Netzwerk hat hier einen Fehler."; e.classList.add("nochmal"); }
  } else if (p === 0) {
    e.textContent = raten() ? fragetext(an) : "Drücke „Weiter“. In jedem Kreis geht die kleinere Zahl nach oben.";
  } else if (einzeln()) {
    e.textContent = erklaere(p - 1);
  } else {
    const sl = lay.ord.slice(von, p);
    const t = sl.filter(it => ablauf(lay, werte, lay.ord.indexOf(it) + 1).getauscht).length;
    e.textContent = `Runde ${sl[0].layer + 1}: ${sl.length} ${sl.length === 1 ? "Vergleich" : "Vergleiche"} gleichzeitig, ${t} ${t === 1 ? "Tausch" : "Tausche"}.`;
  }
}

function erklaere(s) {
  const it = lay.ord[s], vor = ablauf(lay, werte, s).an, a = vor[it.i].v, b = vor[it.j].v;
  const kopf = `Oben ${a}, unten ${b}. `;
  if (a > b) return kopf + `${a} ist größer. Darum tauschen die Zahlen: ${b} geht nach oben.`;
  if (a === b) return kopf + "Beide sind gleich. Nichts ändert sich.";
  return kopf + `${a} ist schon kleiner. Nichts ändert sich.`;
}
function fragetext(an) {
  const it = lay.ord[pos()];
  return `Oben ${an[it.i].v}, unten ${an[it.j].v}. Tauschen oder bleiben?`;
}

function schrittVor() {
  meldung = null;
  const q = naechsterPos(); if (q === pos()) return;
  verlauf.push(q); aktualisiereLauf();
}
function raten_(tausch) {
  const p = pos(); if (p >= lay.ord.length) return;
  const it = lay.ord[p], an = ablauf(lay, werte, p).an, a = an[it.i].v, b = an[it.j].v;
  const soll = a > b;
  if (tausch === soll) {
    verlauf.push(p + 1);
    const nach = pos() < lay.ord.length ? "  " + fragetext(ablauf(lay, werte, p + 1).an) : "";
    aktualisiereLauf();
    meldung = null;
    const e = $("erklaerung");
    if (pos() < lay.ord.length) { e.textContent = "Richtig! " + nach.trim(); e.className = "erklaerung richtig"; }
  } else {
    meldung = { art: "nochmal", text: `Schau noch mal: oben ${a}, unten ${b}. Die kleinere Zahl muss nach oben. ` + (soll ? `${a} ist größer, also tauschen.` : a === b ? "Beide sind gleich, also bleiben." : `${a} ist schon kleiner, also bleiben.`) };
    aktualisiereLauf();
    meldung = null;
  }
}

$("weiter").onclick = schrittVor;
$("zurueck").onclick = () => { if (verlauf.length > 1) { meldung = null; verlauf.pop(); aktualisiereLauf(); } };
$("vonVorn").onclick = () => { verlauf = [0]; meldung = null; aktualisiereLauf(); };
$("durch").onclick = () => { meldung = null; verlauf.push(lay.ord.length); aktualisiereLauf(); };
$("tauschen").onclick = () => raten_(true);
$("bleiben").onclick = () => raten_(false);
$("schritt").onchange = $("raten").onchange = () => { verlauf = [0]; meldung = null; aktualisiereLauf(); };

// Zahlenfelder: Zahlen 1 bis 6 (frei eingebbar) oder nur 0 und 1 (Schalter)
const zahlenHost = $("zahlen");
let nullEins = false;
function baueFelder() {
  zahlenHost.replaceChildren();
  zahlenHost.classList.toggle("nulleins", nullEins);
  werte.forEach((v, k) => {
    if (nullEins) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "knopf leise"; b.textContent = v;
      b.setAttribute("aria-label", `Leitung ${k + 1}: ${v}, antippen zum Wechseln`);
      b.onclick = () => { werte[k] = 1 - werte[k]; baueFelder(); baueLauf(); };
      zahlenHost.appendChild(b);
    } else {
      const i = document.createElement("input");
      i.type = "number"; i.min = 1; i.max = 99; i.value = v; i.setAttribute("aria-label", `Zahl ${k + 1}`);
      i.oninput = () => {
        const n = parseInt(i.value, 10);
        if (Number.isFinite(n) && n >= 1 && n <= 99) { werte[k] = n; baueLauf(); }
      };
      zahlenHost.appendChild(i);
    }
  });
  $("alle64").hidden = !nullEins;
  if (nullEins) baueAlle64();
}
function setzeWerte(w) {
  werte = w.slice();
  nullEins = werte.every(v => v === 0 || v === 1);
  $("zahlenArt").value = nullEins ? "nullEins" : "zahlen";
  baueFelder();
  baueLauf();
}
$("zahlenArt").onchange = () => {
  setzeWerte($("zahlenArt").value === "nullEins" ? [1, 0, 1, 1, 0, 0] : [5, 3, 6, 1, 4, 2]);
};
$("mischen").onclick = () => {
  if (nullEins) {
    let w; do { w = Array.from({ length: N }, () => Math.round(Math.random())); } while (sortiert(w));
    setzeWerte(w); return;
  }
  const w = [1, 2, 3, 4, 5, 6];
  do { for (let k = N - 1; k > 0; k--) { const m = Math.floor(Math.random() * (k + 1)); [w[k], w[m]] = [w[m], w[k]]; } } while (sortiert(w));
  setzeWerte(w);
};
$("umgekehrt").onclick = () => setzeWerte(nullEins ? [1, 1, 1, 0, 0, 0] : [6, 5, 4, 3, 2, 1]);

// Alle 64 Folgen aus 0 und 1 testen (0-1-Trick)
function alle01() { return Array.from({ length: 1 << N }, (_, n) => Array.from({ length: N }, (__, b) => (n >> (N - 1 - b)) & 1)); }
const FOLGEN01 = alle01();
function baueAlle64() {
  const gitter = $("gitter64"); gitter.replaceChildren();
  let schlecht = 0;
  for (const f of FOLGEN01) {
    const ok = laeuft(netz, f); if (!ok) schlecht++;
    const b = document.createElement("button");
    b.type = "button"; b.className = "feld64 " + (ok ? "ok" : "fehl");
    b.innerHTML = "<span></span><small></small>";
    b.firstChild.textContent = f.join("");
    b.lastChild.textContent = ok ? "klappt" : "Fehler";
    b.setAttribute("aria-label", `${f.join(" ")}: ${ok ? "klappt" : "Fehler"}. Antippen zum Ansehen.`);
    b.onclick = () => { setzeWerte(f); $("durch").click(); window.scrollTo({ top: 0 }); };
    gitter.appendChild(b);
  }
  $("summe64").textContent = schlecht === 0
    ? `Alle 64 klappen. Dann klappen auch alle ${REIHENFOLGEN.length} Reihenfolgen mit den Zahlen 1 bis 6.`
    : `${64 - schlecht} von 64 klappen. ${schlecht} ${schlecht === 1 ? "Folge geht" : "Folgen gehen"} schief (orange).`;
}

// ---------- Bauen ----------
// Runde für Runde: In jeder Runde darf jede Leitung nur einmal vorkommen (dann laufen alle Vergleiche zugleich).
function zaehlerText() {
  const v = netz.length;
  $("zaehler").textContent = `${v} ${v === 1 ? "Vergleich" : "Vergleiche"} · ${lay.nl} ${lay.nl === 1 ? "Runde" : "Runden"}`;
}
function benutzt() {
  const s = new Set();
  netz.forEach(c => { if (c[2] === aktiv) { s.add(c[0]); s.add(c[1]); } });
  return s;
}

function rundenKarte() {
  const tabs = $("rundenTabs"); tabs.replaceChildren();
  for (let k = 0; k < runden; k++) {
    const b = document.createElement("button");
    b.className = "knopf leise rtab"; b.textContent = k + 1;
    b.setAttribute("aria-label", `Runde ${k + 1}`); b.setAttribute("aria-pressed", k === aktiv);
    b.classList.toggle("gewaehlt", k === aktiv);
    b.onclick = () => setzeRunde(k);
    tabs.appendChild(b);
  }
  const leer = !netz.some(c => c[2] === aktiv);
  const plus = document.createElement("button");
  plus.className = "knopf leise rtab"; plus.textContent = "+"; plus.setAttribute("aria-label", "Neue Runde");
  plus.disabled = runden >= MAXR || (aktiv === runden - 1 && leer);
  plus.onclick = () => setzeRunde(runden);
  tabs.appendChild(plus);

  const ch = $("chips"); ch.replaceChildren();
  netz.forEach((c, idx) => {
    if (c[2] !== aktiv) return;
    const b = document.createElement("button");
    b.className = "chip"; b.classList.toggle("ueberfluessig", ueberfl.has(idx));
    b.textContent = `${c[0] + 1} – ${c[1] + 1} ×`;
    b.setAttribute("aria-label", `Vergleich Leitung ${c[0] + 1} und ${c[1] + 1} löschen`);
    b.onclick = () => neuesNetz(netz.filter((_, m) => m !== idx));
    ch.appendChild(b);
  });

  const used = benutzt();
  document.querySelectorAll("#leitungen .knopf").forEach((b, k) => {
    b.disabled = used.has(k); b.classList.toggle("gewaehlt", vorgemerkt === k);
  });
  $("bauHinweis").textContent = vorgemerkt !== null ? `Leitung ${vorgemerkt + 1} ist gewählt. Welche ist die zweite?`
    : used.size >= N ? "In dieser Runde ist jede Leitung dran. Tippe oben auf „+“ für die nächste Runde."
    : "Tippe zwei Leitungen. Zwischen ihnen entsteht ein Kreis.";
}

function baueBau() {
  normal();
  const LB = layout(netz, N, runden);
  zeichne(hostBau, false, { lay: LB, runden: true, aktiv });
  hostBau.querySelectorAll(".vgl").forEach(g => {
    g.classList.toggle("ueberfluessig", ueberfl.has(+g.dataset.idx));
  });
  zaehlerText();
  $("rueckgaengig").disabled = rueck.length === 0;
  $("leeren").disabled = netz.length === 0;
  $("drucken").disabled = netz.length === 0;
  hostBau.querySelectorAll(".kasten, .kante").forEach(g => g.classList.toggle("gewaehlt", vorgemerkt !== null && +g.dataset.w === vorgemerkt));
  rundenKarte();
}

function neuesNetz(n, merken = true, akt = aktiv) {
  if (merken) { rueck.push({ netz, aktiv }); if (rueck.length > 50) rueck.shift(); }
  netz = n; aktiv = akt; lay = layout(netz); ueberfl = new Set(); vorgemerkt = null;
  normal();
  speichern();
  $("ergebnis").replaceChildren();
  baueBau(); baueLauf();
  if (nullEins) baueAlle64();
}
function setzeRunde(k) { aktiv = k; vorgemerkt = null; baueBau(); }

function leitungTippen(k) {
  if (benutzt().has(k)) return;
  if (vorgemerkt === null) { vorgemerkt = k; baueBau(); return; }
  if (vorgemerkt === k) { vorgemerkt = null; baueBau(); return; }
  neuesNetz(netz.concat([[Math.min(vorgemerkt, k), Math.max(vorgemerkt, k), aktiv]]));
}
const lh = $("leitungen");
for (let k = 0; k < N; k++) {
  const b = document.createElement("button");
  b.className = "knopf leise"; b.textContent = k + 1; b.setAttribute("aria-label", `Leitung ${k + 1}`);
  b.onclick = () => leitungTippen(k);
  lh.appendChild(b);
}

// Im Bild: einen Kreis oder eine Spalte antippen wählt die Runde
function bildTipp(e) {
  const g = e.target.closest(".vgl"); if (g) { e.preventDefault(); setzeRunde(netz[+g.dataset.idx][2]); return; }
  const r = e.target.closest("[data-runde]"); if (r) { e.preventDefault(); setzeRunde(+r.dataset.runde); }
}
hostBau.addEventListener("click", bildTipp);
hostBau.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") bildTipp(e); });

$("rueckgaengig").onclick = () => { if (rueck.length) { const z = rueck.pop(); neuesNetz(z.netz, false, z.aktiv); } };
$("leeren").onclick = () => neuesNetz([], true, 0);
document.querySelectorAll("[data-vorlage]").forEach(b => {
  b.onclick = () => neuesNetz(mitRunden(VORLAGEN[b.dataset.vorlage]), true, 0);
});

function meldeErgebnis(teile) {
  $("ergebnis").replaceChildren(...teile);
}
function absatz(art, s, knopf) {
  const p = document.createElement("p"); p.className = art; p.textContent = s;
  if (knopf) { p.appendChild(document.createElement("br")); p.appendChild(knopf); }
  return p;
}

function druckVorbereiten() {
  const L = layout(netz, N);
  zeichne($("druckDia"), true, { lay: L, netz, werte: [] });
  $("druckDia").firstChild.removeAttribute("role");
  $("druckInfo").textContent = `${netz.length} ${netz.length === 1 ? "Vergleich" : "Vergleiche"} in ${L.nl} ${L.nl === 1 ? "Runde" : "Runden"}`;
}
$("drucken").onclick = () => { druckVorbereiten(); window.print(); };

$("pruefen").onclick = () => {
  ueberfl = new Set(); baueBau();
  const f = fehler(netz);
  if (!f.length) {
    meldeErgebnis([absatz("gut", `Super! Dein Netzwerk hat alle ${REIHENFOLGEN.length} Reihenfolgen sortiert. Es braucht ${netz.length} Vergleiche in ${lay.nl} Runden.`),
      absatz("info", "Der 0-1-Trick: Es hätten schon die 64 Folgen aus 0 und 1 gereicht. Probier es im Durchlauf bei „Zahlen“ mit „nur 0 und 1“.")]);
    return;
  }
  const bsp = f[0];
  const k = document.createElement("button");
  k.className = "knopf leise"; k.textContent = "Beispiel ansehen";
  k.onclick = () => { setzeTab("lauf"); setzeWerte(bsp); $("durch").click(); };
  meldeErgebnis([absatz("schief", `Noch nicht. Bei ${f.length} von ${REIHENFOLGEN.length} Reihenfolgen bleiben die Zahlen durcheinander. Zum Beispiel bei ${bsp.join(" ")}.`, k),
    absatz("info", `Nur mit 0 und 1: ${FOLGEN01.filter(f => !laeuft(netz, f)).length} von 64 Folgen gehen schief.`)]);
};

$("noetig").onclick = () => {
  if (!netz.length) { meldeErgebnis([absatz("info", "Es gibt noch keinen Vergleich.")]); return; }
  if (fehler(netz).length) { meldeErgebnis([absatz("info", "Dein Netzwerk sortiert noch nicht alles. Mach es zuerst fertig, dann kannst du fragen, ob jeder Vergleich nötig ist.")]); return; }
  ueberfl = new Set();
  netz.forEach((_, m) => { if (!fehler(netz.filter((__, q) => q !== m)).length) ueberfl.add(m); });
  baueBau();
  if (ueberfl.size) {
    meldeErgebnis([absatz("schief", `${ueberfl.size} ${ueberfl.size === 1 ? "Vergleich ist" : "Vergleiche sind"} überflüssig (orange). Ohne ${ueberfl.size === 1 ? "ihn" : "sie einzeln"} sortiert das Netzwerk immer noch alles. Tippe den Kreis an und lösche ihn in der Liste mit ×.`)]);
  } else {
    meldeErgebnis([absatz("gut", "Jeder Vergleich ist nötig. Nimmst du irgendeinen weg, bleiben bei manchen Reihenfolgen die Zahlen durcheinander.")]);
  }
};

// ---------- Reiter ----------
function setzeTab(t) {
  for (const [name, tab] of [["lauf", "tabLauf"], ["bau", "tabBau"], ["det", "tabDet"]]) {
    $(name).hidden = name !== t;
    $(tab).setAttribute("aria-selected", name === t);
    $(tab).classList.toggle("leise", name !== t);
  }
}
$("tabDet").onclick = () => setzeTab("det");
$("tabLauf").onclick = () => setzeTab("lauf");
$("tabBau").onclick = () => setzeTab("bau");

// ---------- Offline ----------
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready)
    .then(() => { $("offline").textContent = " · Bereit für offline."; }).catch(() => {});
}

setzeTab("lauf");
baueFelder();
baueBau();
baueLauf();
