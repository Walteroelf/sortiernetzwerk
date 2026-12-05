"use strict";
// Fehler-Detektiv (Stufe 3): Im Schulhof-Netz fehlt ein Kreis. Zahlen finden, bei denen es schiefgeht, dann den Kreis ergänzen.

const D = { vollnetz: VORLAGEN.schulhof, idx: 0, netz: [], lay: null, werte: [5, 3, 6, 1, 4, 2], versuche: 0, gefunden: false, geschafft: false, wahl: null };
const hostD = $("diaDet");

function dMelde(t, art) { $("detErkl").textContent = t; $("detErkl").className = "erklaerung " + (art || ""); }

function dZeichne() {
  D.lay = layout(D.netz, N);
  zeichne(hostD, true, { lay: D.lay, netz: D.netz, werte: D.werte });
  setzeToken(hostD, D.lay, D.werte, 0, false);
}

function dNeu() {
  // Ein Kreis, ohne den das Netz wirklich Fehler macht
  const ok = D.vollnetz.map((_, i) => i).filter(i => fehler(D.vollnetz.filter((__, q) => q !== i)).length > 0);
  D.idx = ok[Math.floor(Math.random() * ok.length)];
  D.netz = D.vollnetz.filter((_, q) => q !== D.idx);
  D.versuche = 0; D.gefunden = false; D.geschafft = false; D.wahl = null;
  $("detRepar").hidden = true;
  D.werte = [5, 3, 6, 1, 4, 2]; dFelder();
  dZeichne();
  dMelde("Gib sechs Zahlen ein und drücke „Testen“. Sortiert das Netz sie richtig?", "");
  dKnoepfe();
}

function dKnoepfe() {
  document.querySelectorAll("#detLeit .knopf").forEach((b, k) => b.classList.toggle("gewaehlt", D.wahl === k));
  $("detTesten").disabled = D.geschafft;
  $("detBeispiel").disabled = D.geschafft;
}

function dFelder() {
  document.querySelectorAll("#detZahlen input").forEach((i, k) => { i.value = D.werte[k]; });
}

function dTesten() {
  if (D.geschafft) return;
  dZeichne();
  const ende = D.lay.ord.length;
  const { toks } = setzeToken(hostD, D.lay, D.werte, ende, false);
  const ok = sortiert(ablauf(D.lay, D.werte, ende).an.map(t => t.v));
  hostD.firstChild.querySelectorAll(".tok").forEach(g => { g.classList.toggle("sortiert", ok); g.classList.toggle("falsch", !ok); });
  D.versuche++;
  if (ok) {
    dMelde(`Hier klappt es. Alle sind sortiert. Versuch ${D.versuche}. Probier andere Zahlen.`, "");
  } else {
    D.gefunden = true;
    const aus = ablauf(D.lay, D.werte, ende).an.map(t => t.v).join(" ");
    dMelde(`Gefunden! Das Netz hat so sortiert: ${aus}. Das ist nicht richtig. Versuch ${D.versuche}. Jetzt such den fehlenden Kreis.`, "richtig");
    const vollLay = layout(D.vollnetz, N);
    $("detSchicht").textContent = `Der fehlende Kreis gehört in Schicht ${vollLay.items[D.idx].layer + 1}.`;
    $("detRepar").hidden = false;
  }
}

function dWahl(k) {
  if (D.geschafft) return;
  if (D.wahl === null) { D.wahl = k; dKnoepfe(); return; }
  if (D.wahl === k) { D.wahl = null; dKnoepfe(); return; }
  const c = [Math.min(D.wahl, k), Math.max(D.wahl, k)];
  D.wahl = null;
  const mit = D.netz.slice(); mit.splice(D.idx, 0, c);
  if (fehler(mit).length === 0) {
    D.netz = mit; D.geschafft = true;
    dZeichne();
    const ende = D.lay.ord.length;
    setzeToken(hostD, D.lay, D.werte, ende, false);
    hostD.firstChild.querySelectorAll(".tok").forEach(g => g.classList.add("sortiert"));
    dMelde(`Repariert! Das Netz sortiert jetzt alle ${REIHENFOLGEN.length} Reihenfolgen.`, "richtig");
    $("detRepar").hidden = true;
  } else {
    dMelde(`Noch nicht. Ein Kreis zwischen Leitung ${c[0] + 1} und ${c[1] + 1} reicht hier nicht. Probier andere Leitungen.`, "nochmal");
  }
  dKnoepfe();
}

// Zahlenfelder und Knöpfe
{
  const host = $("detZahlen");
  D.werte.forEach((v, k) => {
    const i = document.createElement("input");
    i.type = "number"; i.min = 1; i.max = 99; i.value = v; i.setAttribute("aria-label", `Zahl ${k + 1}`);
    i.oninput = () => {
      const n = parseInt(i.value, 10);
      if (Number.isFinite(n) && n >= 1 && n <= 99) { D.werte[k] = n; dZeichne(); }
    };
    host.appendChild(i);
  });
  const lh = $("detLeit");
  for (let k = 0; k < N; k++) {
    const b = document.createElement("button");
    b.className = "knopf leise"; b.textContent = k + 1; b.setAttribute("aria-label", `Leitung ${k + 1}`);
    b.onclick = () => dWahl(k);
    lh.appendChild(b);
  }
}
$("detMischen").onclick = () => {
  const w = [1, 2, 3, 4, 5, 6];
  for (let k = N - 1; k > 0; k--) { const m = Math.floor(Math.random() * (k + 1)); [w[k], w[m]] = [w[m], w[k]]; }
  D.werte = w; dFelder(); dZeichne();
};
$("detTesten").onclick = dTesten;
$("detBeispiel").onclick = () => {
  const f = fehler(D.netz);
  if (!f.length) return;
  D.werte = f[Math.floor(Math.random() * f.length)]; dFelder(); dZeichne();
  dMelde("Das ist ein Beispiel, bei dem es schiefgeht. Drücke „Testen“.", "");
};
$("detNeu").onclick = dNeu;

dNeu();
