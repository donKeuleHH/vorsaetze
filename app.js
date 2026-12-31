/* Vorsätze-App: Oberfläche, Speicherung auf dem Gerät und (optional) Abgleich mit Supabase. */
(function () {
"use strict";
const L = window.Logik;
const SPEICHER = "vorsaetze.daten";
const KONFIG = window.VORSAETZE_CONFIG || {};
const ICONS = {
  Glas: "M8 3h8l-1 8a3 3 0 0 1-6 0zM12 14v7M9 21h6",
  Tasse: "M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 9h1.5a2.5 2.5 0 0 1 0 5H16M8 3v2M12 3v2",
  Hantel: "M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10",
  Tropfen: "M12 3.5c3 3.8 5.5 6.6 5.5 10a5.5 5.5 0 0 1-11 0c0-3.4 2.5-6.2 5.5-10z",
  Buch: "M12 6.5C10 5 7 4.7 4 5v13c3-.3 6 0 8 1.5 2-1.5 5-1.8 8-1.5V5c-3-.3-6 0-8 1.5zM12 6.5v13",
  Mond: "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z",
  Berg: "M3 19l6-11 4 7 2.5-4L21 19z",
  Schuh: "M3 17V9.5c1.5 1 3.5 1 5-1 2 3 4.5 4.3 7.5 4.7 3 .4 5.5 1.3 5.5 3.8zM3 20h18M11 11l-1.5 1.5M13.5 12.5L12 14"
};
const FARBEN = { Salbei: "#9ccfae", Bernstein: "#f5b73c", Blau: "#6db3f0", Flieder: "#c3a6f0", Koralle: "#f49a86", Türkis: "#6fd0cf" };
const P = { haken: "M5 12.5l4.5 4.5L19 7.5", plus: "M12 5v14M5 12h14", minus: "M5 12h14", kreuz: "M6 6l12 12M18 6L6 18", links: "M15 5l-7 7 7 7", rechts: "M9 5l7 7-7 7",
  zahnrad: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" };
const TAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const TAGE_OFT = ["montags", "dienstags", "mittwochs", "donnerstags", "freitags", "samstags", "sonntags"];
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const ARTEN = [
  ["weglassen", "Weglassen", "x Tage ohne"], ["taeglich", "Abhaken", "an festen Tagen"],
  ["woche", "Pro Woche", "x Mal, Tage egal"], ["menge", "Menge am Tag", "Liter, Seiten, Schritte"],
  ["summe", "Gesamtziel", "z. B. 300.000 Schritte bis Monatsende"]
];
// Vorschlag, wenn eine Erinnerung eingeschaltet wird
const VORSCHLAG = { weglassen: "22:00", taeglich: "09:00", woche: "18:00", menge: "16:00", summe: "21:30" };
const IDEEN = [
  { name: "Kein Alkohol", art: "weglassen", ziel: 60, icon: "Glas", farbe: FARBEN.Salbei },
  { name: "Frühstücksroutine", art: "taeglich", ziel: 1, icon: "Tasse", farbe: FARBEN.Bernstein },
  { name: "Sport", art: "woche", ziel: 3, icon: "Hantel", farbe: FARBEN.Blau },
  { name: "Schritte", art: "summe", ziel: 300000, einheit: "Schritte", icon: "Schuh", farbe: FARBEN.Koralle },
  { name: "Wasser trinken", art: "menge", ziel: 2, einheit: "Liter", icon: "Tropfen", farbe: FARBEN.Türkis },
  { name: "Lesen", art: "menge", ziel: 20, einheit: "Seiten", icon: "Buch", farbe: FARBEN.Koralle },
  { name: "Meditieren", art: "taeglich", ziel: 1, icon: "Mond", farbe: FARBEN.Flieder }
];

/* ---------- Kleine Helfer ---------- */
const $ = (s) => document.querySelector(s);
function el(name, attribute, ...kinder) {
  const e = document.createElement(name);
  for (const [k, v] of Object.entries(attribute || {})) {
    if (v == null || v === false) continue;
    if (k === "tipp") e.addEventListener("click", v);
    else if (k === "f") e.style.setProperty("--f", v);
    else if (k === "stil") e.style.cssText += v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...kinder.flat().filter((k) => k != null && k !== false));
  return e;
}
function bild(d, groesse, staerke) {
  const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
  const a = { viewBox: "0 0 24 24", width: groesse || 24, height: groesse || 24, fill: "none", stroke: "currentColor", "stroke-width": staerke || 1.8, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" };
  for (const k in a) s.setAttribute(k, a[k]);
  p.setAttribute("d", d); s.append(p);
  return s;
}
const zahl = (n) => (Math.round(n * 100) / 100).toLocaleString("de-DE");
const zahlLesen = (t) => { const s = String(t).trim(); return Number(/,/.test(s) ? s.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s); };
const heute = () => L.iso(new Date());
const langesDatum = (t) => L.datum(t).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
const kurzesDatum = (t) => L.datum(t).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "long" });
const mehrzahl = (n, eins, viele) => n + " " + (n === 1 ? eins : viele);
const icon = (z) => ICONS[z.icon] || ICONS.Berg;
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// Wie viel ein Tipp auf Plus dazuzählt
const schritt = (z) => (z.art === "summe" ? 500 : z.ziel <= 5 ? 0.25 : z.ziel <= 20 ? 1 : z.ziel <= 100 ? 5 : Math.max(10, Math.round(z.ziel / 10)));

let meldungUhr;
function melden(text) {
  const m = $("#meldung"); m.textContent = text; m.hidden = false;
  clearTimeout(meldungUhr); meldungUhr = setTimeout(() => { m.hidden = true; }, 3200);
}
function fragen(titel, text, ja, nein, gefahr) {
  return new Promise((fertig) => {
    const d = el("dialog", { "aria-label": titel }, el("h2", {}, titel), el("p", {}, text),
      el("button", { class: "knopf " + (gefahr ? "gefahr still" : "voll"), type: "button", tipp: () => { d.returnValue = "ja"; d.close("ja"); } }, ja),
      el("button", { class: "knopf still", type: "button", tipp: () => d.close("nein") }, nein || "Abbrechen"));
    d.addEventListener("close", () => { d.remove(); fertig(d.returnValue === "ja"); });
    document.body.append(d); d.showModal();
  });
}

/* ---------- Daten ---------- */
let daten = laden();
function laden() {
  try { return L.mischen(L.leer(), JSON.parse(localStorage.getItem(SPEICHER)) || L.leer()); } catch (f) { return L.leer(); }
}
function sichern() {
  try { localStorage.setItem(SPEICHER, JSON.stringify(daten)); }
  catch (f) { melden("Speichern hat nicht geklappt. Ist der Speicher voll?"); }
}
function geaendert() { sichern(); zeichnen(); abgleichBald(); }
function setzen(z, tag, w) { daten.eintraege[z.id + "|" + tag] = { w, geaendert: Date.now() }; geaendert(); }
const zieleAlle = () => Object.values(daten.ziele).filter((z) => !z.geloescht).sort((a, b) => a.reihe - b.reihe);
const letzterTag = (z) => [heute(), z.beendet, z.ende].filter(Boolean).sort()[0];
const monatsende = (t) => { const d = L.datum(t); return L.iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };
// Farbe z über den Kartenhintergrund legen
function blass(hex, anteil) {
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), b = [0x32, 0x3a, 0x47];
  return "rgb(" + a.map((x, i) => Math.round(x * anteil + b[i] * (1 - anteil))).join(",") + ")";
}

async function rueckfall(z, tag) {
  const s = L.serie(daten, z, heute());
  const ok = await fragen("Zurück auf null?", s.aktuell
    ? "Dein Zähler steht bei " + mehrzahl(s.aktuell, "Tag", "Tagen") + (tag === heute() ? " und springt auf 0." : " und zählt dann erst ab dem Tag danach.") + " Dein Rekord bleibt stehen."
    : "Der Tag wird als Rückfall eingetragen.", "Ja, ich hab's vermasselt", "Doch nicht", true);
  if (ok) { setzen(z, tag, -1); melden(tag === heute() ? "Zurück auf null. Morgen ist Tag 1." : "Rückfall eingetragen. Gezählt wird ab dem Tag danach."); }
}

// Tageswerte eines Gesamtziels eintragen: heute und, falls noch vergessen, gestern
function eintragen(z) {
  const bis = letzterTag(z), t = heute(), tage = [bis, L.plus(bis, -1)].filter((x) => x >= z.start);
  const wort = (x) => (x === t ? "Heute" : x === L.plus(t, -1) ? "Gestern" : kurzesDatum(x));
  const felder = tage.map((x) => {
    const w = L.wert(daten, z, x), f = el("input", { class: "eingabe", inputmode: "decimal", id: "tag-" + x, placeholder: "0", autocomplete: "off" });
    f.value = w ? zahl(w) : ""; return [x, f];
  });
  const fehler = el("p", { class: "fehler", role: "alert", hidden: true }, "Das ist keine Zahl.");
  const d = el("dialog", { "aria-label": z.name + " eintragen" }, el("form", {}, el("h2", {}, z.einheit || z.name),
    el("p", {}, "Trag den Wert für den ganzen Tag ein. Du kannst ihn später überschreiben."),
    felder.map(([x, f]) => el("div", { class: "feld" }, el("label", { for: "tag-" + x }, wort(x)), f)), fehler,
    el("button", { class: "knopf voll", type: "submit" }, "Speichern"), el("button", { class: "knopf still", type: "button", tipp: () => d.close() }, "Abbrechen")));
  d.querySelector("form").addEventListener("submit", (e) => {
    e.preventDefault();
    const werte = felder.map(([x, f]) => [x, f.value.trim() ? zahlLesen(f.value) : 0]);
    if (werte.some(([, n]) => !Number.isFinite(n) || n < 0)) { fehler.hidden = false; return; }
    for (const [x, n] of werte) if (n !== L.wert(daten, z, x)) daten.eintraege[z.id + "|" + x] = { w: n, geaendert: Date.now() };
    d.close(); geaendert();
  });
  d.addEventListener("close", () => d.remove());
  document.body.append(d); d.showModal();
}

/* ---------- Challenge ---------- */
// Den Stand rechnet der Server aus; hier wird er nur gelesen und fürs Offline-Öffnen gemerkt.
const merken = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (f) { /* nur Komfort */ } };
const gemerkt = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) || sonst; } catch (f) { return sonst; } };
let staende = gemerkt("vorsaetze.challenge", []);
async function challengeLaden() {
  const a = await sb.from("challenge_stand").select("*");
  if (a.error || !Array.isArray(a.data)) return;
  if (JSON.stringify(a.data) !== JSON.stringify(staende)) { staende = a.data; merken("vorsaetze.challenge", staende); zeichnenWennFrei(); }
}
const mitspieler = (z) => staende.filter((s) => s.challenge === z.challenge && (!sitzung || s.user_id !== sitzung.user.id));
function vergleich(z) {
  const beste = mitspieler(z).sort((a, b) => b.geschafft - a.geschafft)[0];
  if (!beste) return "Wartet auf Mitspieler";
  const d = Math.round(L.gesamt(daten, z, heute()).geschafft - beste.geschafft);
  return d === 0 ? "Gleichstand mit " + beste.person : d > 0 ? "Du führst mit " + zahl(d) + " vor " + beste.person : beste.person + " führt mit " + zahl(-d);
}
function nameFragen(titel, text, knopf) {
  return new Promise((fertig) => {
    let name = null;
    const f = el("input", { class: "eingabe", type: "text", maxlength: 30, id: "person", autocomplete: "given-name" });
    f.value = gemerkt("vorsaetze.person", "");
    const d = el("dialog", { "aria-label": titel }, el("form", {}, el("h2", {}, titel), el("p", {}, text),
      el("div", { class: "feld" }, el("label", { for: "person" }, "Dein Vorname"), f),
      el("button", { class: "knopf voll", type: "submit" }, knopf), el("button", { class: "knopf still", type: "button", tipp: () => d.close() }, "Abbrechen")));
    d.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); if (!f.value.trim()) return; name = f.value.trim(); merken("vorsaetze.person", name); d.close(); });
    d.addEventListener("close", () => { d.remove(); fertig(name); });
    document.body.append(d); d.showModal();
  });
}
async function challengeStarten(z) {
  const name = await nameFragen("Challenge starten", "Alle mit einem Konto in dieser App bekommen eine Einladung. Sie sehen nur deinen Namen und deinen Gesamtstand.", "Starten");
  if (name) { Object.assign(daten.ziele[z.id], { challenge: "ch-" + neueId(), person: name, geaendert: Date.now() }); geaendert(); melden("Die Challenge steht."); }
}
async function challengeAnnehmen(s) {
  const name = await nameFragen("Mitmachen", s.person + " sieht nur deinen Namen und deinen Gesamtstand.", "Bin dabei");
  if (!name) return;
  // Wer sich dasselbe Ziel schon selbst angelegt hat, behält es samt Einträgen.
  const da = zieleAlle().find((z) => z.art === "summe" && !z.challenge && !z.beendet && z.start === s.start && z.ende === s.ende && Number(z.ziel) === Number(s.ziel));
  const id = da ? da.id : neueId();
  daten.ziele[id] = Object.assign(da || { id, name: s.ziel_name, art: "summe", ziel: Number(s.ziel), einheit: s.einheit, tage: [1, 1, 1, 1, 1, 1, 1], start: s.start, ende: s.ende, reihe: Date.now(),
    icon: ICONS[s.icon] ? s.icon : "Schuh", farbe: Object.values(FARBEN).includes(s.farbe) ? s.farbe : FARBEN.Koralle }, { challenge: s.challenge, person: name, geaendert: Date.now() });
  geaendert(); melden("Du bist dabei!");
}
function einladungen() {
  const meine = new Set(Object.values(daten.ziele).map((z) => z.challenge).filter(Boolean)), nein = gemerkt("vorsaetze.nein", []), gesehen = new Set();
  return staende.filter((s) => sitzung && s.user_id !== sitzung.user.id && s.ende >= heute() && !meine.has(s.challenge) && !nein.includes(s.challenge) && !gesehen.has(s.challenge) && gesehen.add(s.challenge)).map((s) =>
    el("section", { class: "karte" }, el("h2", {}, s.person + " fordert dich heraus"),
      el("p", { stil: "margin-bottom:14px" }, zahl(Number(s.ziel)) + " " + s.einheit + " vom " + kurzesDatum(s.start) + " bis " + kurzesDatum(s.ende) + ". Machst du mit?"),
      el("button", { class: "knopf voll", type: "button", tipp: () => challengeAnnehmen(s) }, "Mitmachen"),
      el("button", { class: "knopf still", type: "button", tipp: () => { merken("vorsaetze.nein", nein.concat(s.challenge)); zeichnen(); } }, "Nein danke")));
}
function challengeKarte(z) {
  if (!sb || (z.beendet && !z.challenge)) return null;
  if (!z.challenge) return el("section", { class: "karte" }, el("h2", {}, "Challenge"), el("p", { stil: "margin-bottom:14px" }, sitzung ? "Fordere jemanden heraus, dasselbe Ziel zu schaffen. Jeder zählt für sich, ihr seht gegenseitig den Stand." : "Melde dich in den Einstellungen an, dann kannst du jemanden herausfordern."),
    sitzung ? el("button", { class: "knopf voll", type: "button", tipp: () => challengeStarten(z) }, "Challenge starten") : null);
  const alle = [{ person: z.person + " (du)", geschafft: L.gesamt(daten, z, heute()).geschafft, ziel: z.ziel, ich: true }].concat(mitspieler(z)).sort((a, b) => b.geschafft - a.geschafft);
  return el("section", { class: "karte", f: z.farbe }, el("h2", {}, "Challenge"), el("p", { stil: "margin-bottom:12px" }, vergleich(z)),
    alle.map((s) => el("div", { class: "spieler" + (s.ich ? " ich" : "") }, el("div", { class: "ziel-zeile" }, el("strong", {}, s.person), el("span", {}, zahl(Number(s.geschafft)) + " · " + Math.floor((s.geschafft / s.ziel) * 100) + " %")),
      el("span", { class: "balken" }, el("i", {}, el("b", { stil: "width:" + Math.min(100, Math.round((s.geschafft / s.ziel) * 100)) + "%" }))))));
}

/* ---------- Schritte aus Health ---------- */
function healthKarte(z) {
  return el("section", { class: "karte" }, el("h2", {}, "Schritte aus Health"), el("p", { stil: "margin-bottom:14px" }, "Ein Kurzbefehl auf deinem iPhone kann die Schritte für dich eintragen."),
    el("button", { class: "knopf still", type: "button", tipp: () => healthAnleitung(z.id) }, "Einrichten"));
}
function healthAnleitung(id) {
  const inhalt = blatt("Health verbinden", "Zurück"), schluessel = () => gemerkt("vorsaetze.health", {})[id];
  let zuletzt = "";
  const adresse = () => KONFIG.url + "/functions/v1/schritte?k=" + schluessel();
  async function neu() {
    if (schluessel() && !(await fragen("Neuen Link erstellen?", "Der alte hört dann auf zu funktionieren. Du musst den neuen im Kurzbefehl eintragen.", "Neu erstellen"))) return;
    await abgleichen();
    let a; try { a = await sb.rpc("health_link_neu", { p_ziel: id }); } catch (f) { a = { error: f }; }
    if (a.error || !a.data) { melden("Das hat nicht geklappt. Bist du online?"); return; }
    merken("vorsaetze.health", Object.assign(gemerkt("vorsaetze.health", {}), { [id]: a.data })); malen();
  }
  async function kopieren() {
    try { await navigator.clipboard.writeText(adresse()); melden("Link kopiert."); } catch (f) { const e = inhalt.querySelector("#link"); if (e) { e.focus(); e.select(); } melden("Halte den Link gedrückt und kopier ihn."); }
  }
  const schritt = (n, titel, ...text) => el("li", {}, el("strong", {}, titel), text.map((t) => el("p", {}, t)));
  function malen() {
    const k = schluessel(), link = k ? el("input", { class: "eingabe", id: "link", readonly: true, "aria-label": "Dein Link" }) : null;
    if (link) link.value = adresse();
    inhalt.replaceChildren(
      el("section", { class: "karte" }, el("h2", {}, "Was hier passiert"),
        el("p", {}, "Diese App darf Health nicht lesen, Apples App „Kurzbefehle“ schon. Der Kurzbefehl holt deine Schritte der letzten Tage aus Health und schickt sie an deinen persönlichen Link. Dort werden sie in dieses Ziel eingetragen."),
        el("p", { stil: "margin-top:8px" }, "Verschickt werden nur Datum und Schrittzahl. Der Link kann nur Schritte eintragen und nichts auslesen. Behalte ihn trotzdem für dich.")),
      el("section", { class: "karte" }, el("h2", {}, "Dein Link"), zuletzt ? el("p", { stil: "margin-bottom:12px" }, zuletzt) : null, link,
        k ? el("button", { class: "knopf voll", type: "button", stil: "margin-top:12px", tipp: kopieren }, "Link kopieren") : null,
        el("button", { class: "knopf " + (k ? "still" : "voll"), type: "button", tipp: neu }, k ? "Neuen Link erstellen" : "Link erstellen")),
      el("section", { class: "karte" }, el("h2", {}, "Kurzbefehl bauen"), el("ol", { class: "schritte" },
        schritt(1, "Neuer Kurzbefehl", "App „Kurzbefehle“ öffnen, oben auf Plus tippen und ihn „Schritte senden“ nennen."),
        schritt(2, "Aktion „Health-Messungen suchen“", "Typ: Schritte. Filter: Startdatum ist in den letzten 3 Tagen. Aufklappen und bei „Gruppieren nach“ Tag wählen.", "Trägst du auch eine Apple Watch? Dann füg den Filter „Quelle ist“ mit deiner Watch hinzu, sonst zählen Schritte doppelt."),
        schritt(3, "Aktion „Inhalte von URL abrufen“", "Den kopierten Link als URL einsetzen. Aufklappen: Methode POST, Anfragetext JSON."),
        schritt(4, "Zwei Felder vom Typ Text", "Schlüssel „tage“: als Wert die Variable „Health-Messungen“ einsetzen, sie antippen und „Startdatum“ wählen.", "Schlüssel „werte“: noch mal „Health-Messungen“, hier „Wert“ wählen."),
        schritt(5, "Aktion „Ergebnis anzeigen“", "Zeigt die Antwort der App. Jetzt einmal ausführen und den Zugriff auf Health erlauben. Später kannst du diese Aktion löschen."))),
      el("section", { class: "karte" }, el("h2", {}, "Automatisch ausführen"),
        el("p", {}, "In „Kurzbefehle“ auf Automation, Plus, dann „App“. Wähl eine App, die du jeden Tag öffnest, dazu „Wird geöffnet“ und „Sofort ausführen“, und als Aktion „Schritte senden“."),
        el("p", { stil: "margin-top:8px" }, "Eine feste Uhrzeit ist unzuverlässig: Bei gesperrtem iPhone gibt Health nichts heraus.")));
  }
  malen();
  if (schluessel()) sb.from("health_links").select("zuletzt").eq("ziel_id", id).maybeSingle().then((a) => {
    if (!a.data || !$("#link")) return;
    zuletzt = a.data.zuletzt ? "Zuletzt empfangen: " + new Date(a.data.zuletzt).toLocaleString("de-DE", { weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "Noch nichts empfangen."; malen();
  }, () => {});
}

/* ---------- Ansichten ---------- */
let ansicht = "heute", monatJ, monatM, wahl = null, blattNeu = null;
{ const d = new Date(); monatJ = d.getFullYear(); monatM = d.getMonth(); }

function zeichnen() {
  ansicht === "heute" ? heuteZeichnen() : auswertungZeichnen();
  document.querySelectorAll("nav button").forEach((b) => { b.dataset.ziel === ansicht ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"); });
  if (blattNeu) blattNeu();
}

function zeile(z) {
  const t = heute(), ok = L.erledigt(daten, z, t), w = L.wert(daten, z, t);
  let text, teile = [ok ? 1 : 0], hinweis = null, neben = null, tipp = () => setzen(z, t, ok ? 0 : 1), zeichen = P.haken, name = z.name + " heute abhaken", klasse = ok ? " an" : "";
  if (z.art === "weglassen") {
    const s = L.serie(daten, z, t);
    text = s.aktuell >= z.ziel ? "geschafft, Tag " + s.aktuell : s.aktuell + " von " + z.ziel + " Tagen";
    teile = [Math.min(1, s.aktuell / z.ziel)];
    if (w < 0) { zeichen = P.kreuz; klasse = " rueck"; tipp = () => detail(z.id); name = z.name + ": heute Rückfall"; hinweis = "Rückfall. Morgen geht's neu los."; }
    else if (s.offen) hinweis = mehrzahl(s.offen, "Tag", "Tage") + " noch nicht eingetragen";
  } else if (z.art === "taeglich") text = ok ? "erledigt" : "offen";
  else if (z.art === "woche") {
    const n = L.woche(daten, z, t).length;
    text = n + " von " + z.ziel; teile = Array.from({ length: z.ziel }, (_, i) => (i < n ? 1 : 0));
  } else if (z.art === "summe") {
    const g = L.gesamt(daten, z, t);
    text = g.rest ? "noch " + zahl(g.rest) : "geschafft"; teile = [Math.min(1, g.geschafft / z.ziel)];
    if (g.rest) hinweis = g.fehlend ? mehrzahl(g.fehlend, "Tag", "Tage") + " noch nicht eingetragen" : g.vorbei ? "Zeit ist um" : "Nötig: " + zahl(g.noetig) + " am Tag";
    if (z.challenge) neben = vergleich(z);
    if (!ok) zeichen = P.plus;
    name = z.name + " eintragen"; tipp = () => eintragen(z);
  } else {
    text = zahl(w) + " von " + zahl(z.ziel) + " " + (z.einheit || ""); teile = [Math.min(1, w / z.ziel)];
    if (!ok) { zeichen = P.plus; name = z.name + ": " + zahl(schritt(z)) + " " + (z.einheit || "") + " dazu"; tipp = () => setzen(z, t, Math.round((w + schritt(z)) * 100) / 100); }
    else { name = z.name + ": geschafft, Details öffnen"; tipp = () => detail(z.id); }
  }
  return el("div", { class: "ziel", f: z.farbe },
    el("button", { class: "ziel-info", type: "button", tipp: () => detail(z.id) },
      el("span", { class: "ziel-icon" }, bild(icon(z))),
      el("span", { class: "ziel-mitte" },
        el("span", { class: "ziel-zeile" }, el("span", { class: "ziel-name" }, z.name), el("span", { class: "ziel-text" }, text)),
        hinweis ? el("span", { class: "ziel-hinweis" }, hinweis) : null,
        neben ? el("span", { class: "ziel-hinweis neben" }, neben) : null,
        el("span", { class: "balken" }, teile.map((x) => el("i", {}, el("b", { stil: "width:" + Math.round(x * 100) + "%" })))))),
    el("button", { class: "haken" + klasse, type: "button", "aria-label": name, "aria-pressed": ok ? "true" : "false", tipp }, bild(zeichen, 22, 2.6)));
}
function ruhezeile(z, text) {
  return el("div", { class: "ziel ruht", f: z.farbe }, el("button", { class: "ziel-info", type: "button", tipp: () => detail(z.id) },
    el("span", { class: "ziel-icon" }, bild(icon(z))),
    el("span", { class: "ziel-mitte" }, el("span", { class: "ziel-zeile" }, el("span", { class: "ziel-name" }, z.name), el("span", { class: "ziel-text" }, text)))));
}
function gruppe(titel, stand, zeilen) {
  return zeilen.length ? [el("div", { class: "gruppe" }, el("h2", {}, titel), el("span", {}, stand)), ...zeilen] : [];
}

function heuteZeichnen() {
  const t = heute(), aktiv = zieleAlle().filter((z) => !z.beendet);
  $("#titel").textContent = "Heute"; $("#untertitel").textContent = langesDatum(t);
  const laeuft = aktiv.filter((z) => z.start <= t);
  const taeglich = laeuft.filter((z) => z.art !== "woche" && z.art !== "summe" && L.faellig(z, t)), summen = laeuft.filter((z) => z.art === "summe"), woche = laeuft.filter((z) => z.art === "woche");
  const frei = laeuft.filter((z) => z.art !== "woche" && z.art !== "summe" && !L.faellig(z, t)), bald = aktiv.filter((z) => z.start > t);
  const main = $("#inhalt");
  if (!aktiv.length) {
    main.replaceChildren(...einladungen(), el("section", { class: "karte" }, el("h2", {}, "Was nimmst du dir vor?"),
      el("p", {}, "Tipp eine Idee an und pass sie an, oder leg über das Plus oben ein eigenes Ziel an."),
      IDEEN.slice(0, 4).map((i) => el("button", { class: "idee", type: "button", tipp: () => formular(null, i) },
        el("span", { class: "ziel-icon", f: i.farbe }, bild(ICONS[i.icon])),
        el("span", {}, el("strong", {}, i.name), el("small", {}, ARTEN.find((a) => a[0] === i.art)[1]))))));
    return;
  }
  main.replaceChildren(...einladungen(),
    ...gruppe("Täglich", taeglich.filter((z) => L.erledigt(daten, z, t)).length + " von " + taeglich.length + " geschafft", taeglich.map(zeile)),
    ...gruppe("Diese Woche", L.wochentag(t) === 6 ? "nur noch heute" : "noch bis Sonntag", woche.map(zeile)),
    ...gruppe("Gesamtziel", summen.length === 1 ? (summen[0].ende < t ? "beendet" : "bis " + L.datum(summen[0].ende).toLocaleDateString("de-DE", { day: "numeric", month: "long" })) : "", summen.map(zeile)),
    ...gruppe("Heute frei", "", frei.map((z) => ruhezeile(z, "Pause"))),
    ...gruppe("Startet bald", "", bald.map((z) => ruhezeile(z, kurzesDatum(z.start)))));
}

/* Ein Kalendermonat; tagFn liefert zu jedem Tag Klasse, Farbe und optional einen Tipp */
function kalender(j, m, tagFn) {
  const tage = L.monatstage(j, m);
  return el("div", { class: "kal" }, TAGE.map((t) => el("span", {}, t)),
    Array.from({ length: L.wochentag(tage[0]) }, () => el("i")),
    tage.map((t, i) => {
      const e = tagFn(t);
      return el(e.tipp ? "button" : "div", { class: "tag " + (e.klasse || "") + (t === heute() ? " heute" : ""), type: e.tipp ? "button" : null,
        stil: e.farbe ? "background:" + e.farbe + ";color:" + (e.schrift || "var(--auf-farbe)") : "", "aria-label": e.tipp ? langesDatum(t) + (e.wort ? ", " + e.wort : "") : null, tipp: e.tipp }, String(i + 1));
    }));
}
function monatswahl(j, m, wechsel, fruehestens) {
  const h = new Date(), amEnde = j * 12 + m >= h.getFullYear() * 12 + h.getMonth(), amAnfang = L.monatstage(j, m)[0] <= fruehestens;
  const gehe = (n) => () => { const d = new Date(j, m + n, 1); wechsel(d.getFullYear(), d.getMonth()); };
  return el("div", { class: "monatswahl" },
    el("button", { type: "button", "aria-label": "Voriger Monat", disabled: amAnfang, tipp: gehe(-1) }, bild(P.links, 22, 2.2)),
    el("span", { class: "m" }, MONATE[m] + (j === h.getFullYear() ? "" : " " + j)),
    el("button", { type: "button", "aria-label": "Nächster Monat", disabled: amEnde, tipp: gehe(1) }, bild(P.rechts, 22, 2.2)));
}
function einzelTag(z, t) {
  const w = L.wert(daten, z, t), ok = L.erledigt(daten, z, t);
  if (t < z.start || t > heute() || (z.beendet && t > z.beendet) || (z.ende && t > z.ende)) return { klasse: "frei" };
  if (z.art === "summe") {
    if (!ok) return { klasse: "leer", wort: "nicht eingetragen" };
    const voll = w >= L.gesamt(daten, z, t).schnitt;
    return { farbe: voll ? z.farbe : blass(z.farbe, 0.4), schrift: voll ? null : "#fff", wort: zahl(w) + " " + (z.einheit || "") };
  }
  if (ok) return { farbe: z.farbe, wort: "geschafft" };
  if (w < 0) return { klasse: "rueckfall", wort: "Rückfall" };
  if (!L.faellig(z, t)) return { klasse: "frei", wort: "frei" };
  return { klasse: "leer", wort: "nicht geschafft" };
}
const prozent = (a, b) => (b ? Math.round((a / b) * 100) + " %" : "–");
function urteil(z, m) {
  if (z.art === "woche") return m.wochen ? "Wochenziel " + m.wochenGeschafft + " von " + m.wochen + " Mal erreicht" : "Noch keine volle Woche";
  if (z.art === "summe") { const g = L.gesamt(daten, z, heute()); return zahl(g.geschafft) + " von " + zahl(z.ziel); }
  if (z.art === "weglassen") return m.rueckfaelle ? mehrzahl(m.rueckfaelle, "Rückfall", "Rückfälle") : m.faellig ? "Kein Rückfall" : "Noch keine Daten";
  const s = L.schwacherTag(m.verpasst);
  return s >= 0 ? "Fällt oft " + TAGE_OFT[s] + " aus" : m.faellig ? "An " + m.geschafft + " von " + mehrzahl(m.faellig, "Tag", "Tagen") : "Noch keine Daten";
}

function auswertungZeichnen() {
  $("#titel").textContent = "Auswertung"; $("#untertitel").textContent = "Wie läuft's?";
  const t = heute(), letzter = L.monatstage(monatJ, monatM).at(-1), erster = L.monatstage(monatJ, monatM)[0];
  const alle = zieleAlle(), da = alle.filter((z) => z.start <= letzter && z.start <= t && !(z.beendet && z.beendet < erster) && !(z.ende && z.ende < erster));
  const main = $("#inhalt");
  const start = alle.reduce((a, z) => (z.start < a ? z.start : a), t);
  if (!da.some((z) => z.id === wahl)) wahl = null;
  const wechsel = (j, m) => { monatJ = j; monatM = m; zeichnen(); };
  const zahlen = new Map(da.map((z) => [z.id, L.monat(daten, z, monatJ, monatM, letzterTag(z))]));
  const z = wahl && daten.ziele[wahl];
  let q = "–", qText = "geschafft", farbe = "var(--akzent)";
  if (z) {
    const m = zahlen.get(z.id); farbe = z.farbe;
    if (z.art === "summe") { q = zahl(L.monatstage(monatJ, monatM).reduce((a, d) => a + (d >= z.start && d <= z.ende ? L.wert(daten, z, d) : 0), 0)); qText = z.einheit || "gesamt"; }
    else { q = z.art === "woche" ? String(m.geschafft) : prozent(m.geschafft, m.faellig); qText = z.art === "woche" ? "Mal" : "geschafft"; }
  } else {
    let g = 0, f = 0; for (const x of da) if (x.art !== "woche" && x.art !== "summe") { g += zahlen.get(x.id).geschafft; f += zahlen.get(x.id).faellig; }
    q = prozent(g, f);
  }
  const kopf = el("div", { class: "aus-kopf" }, monatswahl(monatJ, monatM, wechsel, start),
    el("div", { class: "quote" }, el("strong", { stil: "color:" + farbe }, q), el("small", {}, qText)));
  if (!da.length) {
    main.replaceChildren(kopf, el("section", { class: "karte" }, el("h2", {}, "Noch nichts auszuwerten"),
      el("p", {}, alle.length ? "Sobald dein erstes Ziel startet und du abhakst, siehst du hier deinen Monat." : "Leg zuerst unter „Heute“ ein Ziel an.")));
    return;
  }
  const stufen = ["#3b4452", "#574f42", "#7d6540", "#b98f3e", "#f5b73c"];
  const tagFn = z ? (d) => { const e = einzelTag(z, d); return e; } : (d) => {
    const a = d <= t ? L.tagesanteil(daten, da, d) : null;
    if (a == null) return { klasse: "frei" };
    const s = a === 0 ? 0 : a === 1 ? 4 : Math.min(3, Math.max(1, Math.round(a * 4)));
    return { farbe: stufen[s], schrift: s > 2 ? "#1d1608" : "#fff" };
  };
  main.replaceChildren(kopf,
    el("section", { class: "karte" }, kalender(monatJ, monatM, tagFn), el("p", { class: "kal-text" }, z ? z.name + (z.art === "summe" ? ": kräftig ab " + zahl(Math.ceil(z.ziel / L.gesamt(daten, z, t).tage)) + " am Tag" : "") : "Je heller, desto mehr tägliche Ziele geschafft")),
    el("section", { class: "karte liste" }, da.map((x) => {
      const m = zahlen.get(x.id), s = L.serie(daten, x, letzterTag(x));
      return el("button", { type: "button", "aria-pressed": wahl === x.id ? "true" : "false", tipp: () => { wahl = wahl === x.id ? null : x.id; zeichnen(); } },
        el("span", { stil: "color:" + x.farbe }, bild(icon(x))),
        el("span", { class: "mitte" }, el("strong", {}, x.name), el("small", {}, urteil(x, m))),
        el("em", {}, x.art === "summe" ? prozent(Math.min(x.ziel, L.gesamt(daten, x, t).geschafft), x.ziel) : x.art === "woche" ? m.geschafft + " Mal" : x.art === "weglassen" ? mehrzahl(s.aktuell, "Tag", "Tage") : prozent(m.geschafft, m.faellig)));
    })));
}

/* ---------- Vollbild ---------- */
function blatt(titel, links, rechts) {
  const inhalt = el("div", { class: "blatt-inhalt" });
  const b = el("div", { class: "blatt", role: "dialog", "aria-modal": "true", "aria-label": titel },
    el("div", { class: "blatt-kopf" }, el("button", { class: "textknopf", type: "button", tipp: blattZu }, links), el("h1", {}, titel), rechts || el("span")), inhalt);
  $("#blatt").replaceChildren(b);
  document.querySelectorAll("#app > *").forEach((e) => { e.inert = true; });
  return inhalt;
}
function blattZu() { $("#blatt").replaceChildren(); blattNeu = null; document.querySelectorAll("#app > *").forEach((e) => { e.inert = false; }); }

/* Detail eines Ziels: Zahlen, Kalender, Tage nachtragen */
function detail(id) {
  let gewaehlt = null, j, m;
  { const z = daten.ziele[id], d = L.datum(letzterTag(z)); j = d.getFullYear(); m = d.getMonth(); if (z.start <= letzterTag(z)) gewaehlt = letzterTag(z); }
  const z0 = daten.ziele[id];
  const inhalt = blatt(z0.name, "Zurück", el("button", { class: "textknopf rechts", type: "button", tipp: () => formular(id) }, "Bearbeiten"));
  blattNeu = () => {
    const z = daten.ziele[id];
    if (!z || z.geloescht) { blattZu(); return; }
    const bis = letzterTag(z), s = L.serie(daten, z, bis), mon = L.monat(daten, z, j, m, bis);
    const kachel = (wert, text) => el("div", {}, el("strong", { stil: "color:" + z.farbe }, wert), el("small", {}, text));
    const zahlen = z.art === "woche"
      ? [kachel(L.woche(daten, z, bis).length + "/" + z.ziel, "diese Woche"), kachel(String(mon.geschafft), "im " + MONATE[m]), kachel(mon.wochen ? mon.wochenGeschafft + "/" + mon.wochen : "–", "Wochenziele")]
      : [kachel(String(s.aktuell), "Tage am Stück"), kachel(String(s.rekord), "Rekord"), kachel(prozent(mon.geschafft, mon.faellig), "im " + MONATE[m])];
    if (z.art === "summe") { const g = L.gesamt(daten, z, heute()); zahlen.splice(0, 3, kachel(zahl(g.geschafft), "geschafft"), kachel(zahl(g.rest), "fehlen noch"), kachel(g.rest && !g.vorbei ? zahl(g.noetig) : "–", "nötig am Tag")); }
    const teile = [];
    if (z.start > heute()) teile.push(el("section", { class: "karte" }, el("h2", {}, "Startet am " + kurzesDatum(z.start)), el("p", {}, "Ab dann kannst du abhaken. Willst du früher los, ändere das Startdatum über „Bearbeiten“.")));
    else {
      teile.push(el("div", { class: "zahlen" + (z.art === "summe" ? " klein" : "") }, zahlen));
      if (z.art === "summe") {
        const g = L.gesamt(daten, z, heute()), e = z.einheit ? " " + z.einheit : "";
        const text = !g.rest ? "Geschafft! Das Gesamtziel ist erreicht." : g.vorbei ? "Die Zeit ist um, es haben " + zahl(g.rest) + e + " gefehlt." : g.fehlend ? mehrzahl(g.fehlend, "Tag ist", "Tage sind") + " noch nicht eingetragen." :
          g.vorsprung > 0 ? "Du liegst " + zahl(g.vorsprung) + e + " vor dem Plan." : g.vorsprung < 0 ? "Du liegst " + zahl(-g.vorsprung) + e + " hinter dem Plan." : "Du liegst genau im Plan.";
        teile.push(el("p", { class: "plan" }, text));
      }
      teile.push(el("section", { class: "karte" }, monatswahl(j, m, (a, b) => { j = a; m = b; gewaehlt = null; blattNeu(); }, z.start),
        kalender(j, m, (t) => {
          const e = einzelTag(z, t);
          if (t >= z.start && t <= bis) { e.tipp = () => { gewaehlt = t; blattNeu(); }; if (t === gewaehlt) e.klasse = (e.klasse || "") + " gewaehlt"; }
          return e;
        }),
        gewaehlt ? tagEditor(z, gewaehlt) : el("p", { class: "kal-text" }, "Tipp einen Tag an, um ihn nachzutragen.")));
    }
    if (z.art === "summe") {
      const c = challengeKarte(z), h = sitzung && /schritt/i.test(z.einheit || "") && !z.beendet ? healthKarte(z) : null;
      if (z.challenge && c) teile.splice(z.start > heute() ? 1 : 2, 0, c); else if (c) teile.push(c);
      if (h) teile.push(h);
    }
    teile.push(el("button", { class: "knopf still", type: "button", tipp: async () => {
      if (z.beendet) { z.beendet = null; z.geaendert = Date.now(); geaendert(); melden("Läuft wieder."); return; }
      if (await fragen("Ziel beenden?", "Es verschwindet aus „Heute“, bleibt aber in der Auswertung.", "Beenden")) { z.beendet = heute(); z.geaendert = Date.now(); blattZu(); geaendert(); }
    } }, z.beendet ? "Wieder aufnehmen" : "Ziel beenden"));
    teile.push(el("button", { class: "knopf gefahr", type: "button", tipp: async () => {
      if (!(await fragen("„" + z.name + "“ löschen?", "Alle Einträge dazu sind dann weg. Das lässt sich nicht rückgängig machen.", "Löschen", "Behalten", true))) return;
      z.geloescht = true; z.geaendert = Date.now();
      for (const k of Object.keys(daten.eintraege)) if (k.startsWith(z.id + "|")) daten.eintraege[k] = { w: 0, geaendert: Date.now() };
      blattZu(); geaendert();
    } }, "Ziel löschen"));
    inhalt.replaceChildren(...teile);
  };
  blattNeu();
}
function tagEditor(z, t) {
  const w = L.wert(daten, z, t), ok = L.erledigt(daten, z, t), k = el("div", { class: "tag-editor", f: z.farbe }, el("h3", {}, t === heute() ? "Heute" : langesDatum(t)));
  const knopf = (text, an, tipp, rot) => el("button", { class: "knopf " + (an ? "an" + (rot ? " rot" : "") : "still"), type: "button", "aria-pressed": an ? "true" : "false", tipp }, text);
  if (z.art === "menge" || z.art === "summe") {
    const feld = el("input", { class: "zahl" + (z.art === "summe" ? " breit" : ""), inputmode: "decimal", value: zahl(w), "aria-label": "Menge" });
    const nimm = (n) => { if (Number.isFinite(n) && n >= 0) setzen(z, t, Math.round(n * 100) / 100); else { melden("Das ist keine Zahl."); blattNeu(); } };
    feld.addEventListener("change", () => nimm(zahlLesen(feld.value)));
    k.append(el("div", { class: "stufe" },
      el("button", { class: "rund", type: "button", "aria-label": "Weniger", tipp: () => nimm(Math.max(0, w - schritt(z))) }, bild(P.minus, 20, 2.4)), feld,
      el("button", { class: "rund", type: "button", "aria-label": "Mehr", tipp: () => nimm(w + schritt(z)) }, bild(P.plus, 20, 2.4)),
      el("span", {}, (z.art === "summe" ? "" : "von " + zahl(z.ziel) + " ") + (z.einheit || ""))));
  } else if (z.art === "weglassen") {
    k.append(el("div", { class: "zweier" }, knopf("Geschafft", ok, () => setzen(z, t, ok ? 0 : 1)), knopf("Rückfall", w < 0, () => (w < 0 ? setzen(z, t, 0) : rueckfall(z, t)), true)));
  } else {
    k.append(el("div", { class: "zweier" }, knopf("Geschafft", ok, () => setzen(z, t, 1)), knopf(z.art === "woche" ? "Nicht gemacht" : "Ausgelassen", !ok && t < heute(), () => setzen(z, t, 0), true)));
  }
  return k;
}

/* Ziel anlegen oder bearbeiten */
function formular(id, vorlage) {
  const alt = id ? daten.ziele[id] : null, t = heute(), d = L.datum(t);
  // Ende Dezember ist mit einem neuen Ziel fast immer der 1. Januar gemeint.
  const start = d.getMonth() === 11 && d.getDate() >= 20 ? d.getFullYear() + 1 + "-01-01" : t;
  const f = alt ? JSON.parse(JSON.stringify(alt)) : Object.assign({ name: "", art: "taeglich", ziel: 1, einheit: "", icon: "Berg", farbe: FARBEN.Salbei, tage: [1, 1, 1, 1, 1, 1, 1], start }, vorlage);
  const inhalt = blatt(alt ? "Ziel bearbeiten" : "Neues Ziel", "Abbrechen");
  blattNeu = null;
  let fehler = "";
  const name = el("input", { class: "eingabe", type: "text", maxlength: 40, placeholder: "Wie heißt dein Ziel?", "aria-label": "Name des Ziels", autocomplete: "off" });
  name.value = f.name; name.addEventListener("input", () => { f.name = name.value; });
  const druck = (an) => (an ? "true" : "false");
  function speichern() {
    f.name = f.name.trim();
    if (!f.name) fehler = "Gib deinem Ziel noch einen Namen.";
    else if (f.art !== "taeglich" && !(f.ziel > 0)) fehler = "Trag noch eine Zahl größer als 0 ein.";
    else if (f.art === "taeglich" && !f.tage.some(Boolean)) fehler = "Wähl mindestens einen Wochentag aus.";
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(f.start)) fehler = "Wähl noch ein Startdatum aus.";
    else if (f.art === "summe" && !(f.ende >= f.start)) fehler = "Das Ende muss nach dem Start liegen.";
    else fehler = "";
    if (fehler) { malen(); inhalt.scrollTop = 0; return; }
    if (f.art !== "summe") delete f.ende;
    if (f.art === "woche") f.ziel = Math.min(7, Math.max(1, Math.round(f.ziel)));
    if (f.art === "weglassen") f.ziel = Math.max(1, Math.round(f.ziel));
    if (!f.id) { f.id = neueId(); f.reihe = Date.now(); }
    f.geaendert = Date.now(); daten.ziele[f.id] = f;
    blattZu(); geaendert();
    if (f.erinnern && pushStand !== "an") { einstellungen(); melden("Schalte noch die Mitteilungen ein."); }
    else if (alt) detail(f.id);
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* nur ein Wunsch an den Browser */ }
  }
  function malen() {
    let wert;
    if (f.art === "taeglich") {
      wert = el("div", { class: "feld" }, el("h2", {}, "An welchen Tagen?"), el("div", { class: "wtage" }, TAGE.map((n, i) =>
        el("button", { type: "button", "aria-pressed": druck(f.tage[i]), "aria-label": L.datum(L.plus("2027-01-04", i)).toLocaleDateString("de-DE", { weekday: "long" }), tipp: () => { f.tage[i] = f.tage[i] ? 0 : 1; malen(); } }, n))));
    } else {
      const um = f.art === "weglassen" ? 5 : f.art === "woche" ? 1 : f.art === "summe" ? 10000 : f.ziel < 10 ? 0.5 : f.ziel < 100 ? 5 : 500;
      const feld = el("input", { class: "zahl" + (f.art === "summe" ? " breit" : ""), inputmode: "decimal", "aria-label": "Zielwert" }); feld.value = zahl(f.ziel);
      feld.addEventListener("input", () => { const n = zahlLesen(feld.value); f.ziel = Number.isFinite(n) ? n : 0; });
      const aendern = (n) => () => { const max = f.art === "woche" ? 7 : 1e8, min = f.art === "menge" ? 0.5 : 1; f.ziel = Math.min(max, Math.max(min, f.ziel + n)); malen(); };
      let neben = el("span", {}, f.art === "weglassen" ? "Tage am Stück" : "Mal pro Woche");
      if (f.art === "menge" || f.art === "summe") {
        const e = el("input", { class: "einheit", type: "text", maxlength: 12, placeholder: "Einheit", "aria-label": "Einheit, zum Beispiel Liter" }); e.value = f.einheit || "";
        e.addEventListener("input", () => { f.einheit = e.value.trim(); }); neben = f.art === "summe" ? e : [e, el("span", {}, "am Tag")];
      }
      wert = el("div", { class: "feld" }, el("h2", {}, "Wie viel?"), el("div", { class: "stufe" },
        el("button", { class: "rund", type: "button", "aria-label": "Weniger", tipp: aendern(-um) }, bild(P.minus, 20, 2.4)), feld,
        el("button", { class: "rund", type: "button", "aria-label": "Mehr", tipp: aendern(um) }, bild(P.plus, 20, 2.4)), neben));
    }
    const startfeld = el("input", { class: "eingabe", type: "date", id: "start" }); startfeld.value = f.start;
    startfeld.addEventListener("change", () => { f.start = startfeld.value; if (f.art === "summe" && f.start && !(f.ende >= f.start)) { f.ende = monatsende(f.start); endefeld.value = f.ende; } });
    if (f.art === "summe" && !f.ende) f.ende = monatsende(f.start);
    const endefeld = el("input", { class: "eingabe", type: "date", id: "ende" }); endefeld.value = f.ende || "";
    endefeld.addEventListener("change", () => { f.ende = endefeld.value; });
    const form = el("div", { f: f.farbe },
      el("div", { class: "namenszeile" }, el("span", { class: "bild" }, bild(ICONS[f.icon], 30)), name),
      fehler ? el("p", { class: "fehler", role: "alert" }, fehler) : null,
      alt ? null : el("div", { class: "feld" }, el("h2", {}, "Ideen zum Übernehmen"), el("div", { class: "chips" }, IDEEN.map((i) =>
        el("button", { type: "button", tipp: () => { Object.assign(f, { einheit: "" }, i); name.value = f.name; fehler = ""; malen(); } }, i.name)))),
      alt ? null : el("div", { class: "feld" }, el("h2", {}, "Wie willst du es messen?"), el("div", { class: "arten" }, ARTEN.map(([a, titel, text]) =>
        el("button", { type: "button", "aria-pressed": druck(f.art === a), tipp: () => { if (f.art !== a) { f.art = a; f.ziel = { weglassen: 30, taeglich: 1, woche: 3, menge: 1, summe: 300000 }[a]; if (a === "summe" && !f.einheit) f.einheit = "Schritte"; malen(); } } }, el("strong", {}, titel), el("small", {}, text))))),
      wert,
      el("div", { class: "feld" }, el("label", { for: "start" }, "Start"), startfeld),
      f.art === "summe" ? el("div", { class: "feld" }, el("label", { for: "ende" }, "Ende"), endefeld) : null,
      el("div", { class: "feld" }, el("h2", {}, "Erinnerung"), el("div", { class: "erinnern" }, el("span", { class: "mitte" }, "Erinnern, wenn noch offen"),
        zeitwahl(f.erinnern, VORSCHLAG[f.art], f.name || "Ziel", (u) => { f.erinnern = u; }))),
      el("div", { class: "feld" }, el("h2", {}, "Symbol und Farbe"),
        el("div", { class: "icons" }, Object.keys(ICONS).map((n) => el("button", { type: "button", "aria-label": n, "aria-pressed": druck(f.icon === n), tipp: () => { f.icon = n; malen(); } }, bild(ICONS[n])))),
        el("div", { class: "farben" }, Object.entries(FARBEN).map(([n, w]) => el("button", { type: "button", "aria-label": n, "aria-pressed": druck(f.farbe === w), stil: "--w:" + w, tipp: () => { f.farbe = w; malen(); } })))),
      el("button", { class: "knopf voll", type: "button", tipp: speichern }, alt ? "Änderungen speichern" : "Ziel speichern"));
    inhalt.replaceChildren(form);
  }
  malen();
}

/* ---------- Erinnerungen ---------- */
// Schalter mit Uhrzeit; zeichnet nichts neu, damit das Zeitrad des iPhones offen bleibt.
function zeitwahl(wert, vorschlag, name, aendern) {
  let an = !!wert, letzte = wert || vorschlag;
  const zeit = el("input", { class: "zeit", type: "time", "aria-label": "Uhrzeit für " + name }); zeit.value = letzte; zeit.hidden = !an;
  zeit.addEventListener("change", () => { if (zeit.value) { letzte = zeit.value.slice(0, 5); aendern(letzte); } else zeit.value = letzte; });
  const schalter = el("button", { class: "schalter", type: "button", role: "switch", "aria-checked": an ? "true" : "false", "aria-label": "Erinnerung für " + name, tipp: () => {
    an = !an; schalter.setAttribute("aria-checked", an ? "true" : "false"); zeit.hidden = !an; aendern(an ? letzte : null);
  } }, el("i"));
  return el("span", { class: "zeitwahl" }, zeit, schalter);
}
let pushStand = "", pushGemeldet = false; // "", "nicht", "blockiert", "aus", "an"
const pushGeht = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const swBereit = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, nein) => setTimeout(() => nein(new Error("Die App ist noch nicht bereit. Starte sie einmal neu.")), 5000))]);
function pushSchluessel() {
  const t = KONFIG.pushKey.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(t + "=".repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
}
async function aboMelden(abo) {
  const j = abo.toJSON();
  const a = await sb.from("push_abos").upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: sitzung.user.id, zeitzone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin" });
  if (a.error) throw new Error("Dein Handy ließ sich nicht anmelden. Bist du online?");
  pushGemeldet = true;
}
async function pushPruefen() {
  let s = "aus";
  if (!pushGeht()) s = "nicht";
  else if (Notification.permission === "denied") s = "blockiert";
  else if (Notification.permission === "granted" && sitzung) {
    try {
      const abo = await (await swBereit()).pushManager.getSubscription();
      if (abo) { s = "an"; if (!pushGemeldet) await aboMelden(abo); }
    } catch (f) { /* offline: beim nächsten Öffnen wieder */ }
  }
  if (s !== pushStand) { pushStand = s; einstellungenNeu(); }
}
async function pushAn() {
  try {
    const ja = await Notification.requestPermission();
    if (ja === "granted") {
      const pm = (await swBereit()).pushManager;
      await aboMelden((await pm.getSubscription()) || (await pm.subscribe({ userVisibleOnly: true, applicationServerKey: pushSchluessel() })));
      pushStand = "an"; melden("Mitteilungen sind an.");
    } else pushStand = ja === "denied" ? "blockiert" : "aus";
  } catch (f) { melden(f.message || "Das hat nicht geklappt."); }
  einstellungenNeu();
}
async function pushAus() {
  try {
    const abo = await (await swBereit()).pushManager.getSubscription();
    if (abo) { await sb.from("push_abos").delete().eq("endpoint", abo.endpoint); await abo.unsubscribe(); }
  } catch (f) { /* ohne Abo gibt es nichts abzumelden */ }
  pushStand = "aus"; pushGemeldet = false; einstellungenNeu();
}
async function pushTest() {
  let a; try { a = await sb.functions.invoke("erinnern", { body: { test: true } }); } catch (f) { a = { error: f }; }
  melden(a.error ? "Der Test hat nicht geklappt. Bist du online?" : a.data.gesendet ? "Testmitteilung ist unterwegs." : "Die Mitteilung kam nicht durch. Schalte sie einmal aus und wieder ein.");
}
function erinnerungsKarte() {
  const kopf = (t) => el("p", { stil: "margin-bottom:14px" }, t), teile = [];
  if (!sitzung) teile.push(kopf("Melde dich zuerst an, dann kann dich die App erinnern."));
  else if (pushStand === "nicht") teile.push(kopf("Mitteilungen gehen nur, wenn du die App über das Symbol auf dem Homebildschirm startest."));
  else if (pushStand === "blockiert") teile.push(kopf("Mitteilungen sind blockiert. Erlaube sie in den iPhone-Einstellungen unter „Mitteilungen“ für „Vorsätze“."));
  else if (pushStand === "an") teile.push(kopf("Du bekommst nur eine Mitteilung, wenn noch etwas offen ist."));
  else teile.push(kopf("Damit dich die App erinnern kann, musst du Mitteilungen einmal erlauben."), el("button", { class: "knopf voll", type: "button", stil: "margin-bottom:14px", tipp: pushAn }, "Mitteilungen einschalten"));
  if (sitzung) {
    for (const z of zieleAlle().filter((x) => !x.beendet)) teile.push(el("div", { class: "erinnern", f: z.farbe }, el("span", { stil: "color:var(--f)" }, bild(icon(z), 22)), el("span", { class: "mitte" }, z.name),
      zeitwahl(z.erinnern, VORSCHLAG[z.art], z.name, (u) => { const x = daten.ziele[z.id]; x.erinnern = u; x.geaendert = Date.now(); sichern(); abgleichBald(); })));
    if (pushStand === "an") teile.push(el("button", { class: "knopf still", type: "button", stil: "margin-top:14px", tipp: pushTest }, "Testmitteilung schicken"),
      el("button", { class: "knopf still", type: "button", tipp: pushAus }, "Mitteilungen ausschalten"));
  }
  return el("section", { class: "karte" }, el("h2", {}, "Erinnerungen"), teile);
}

/* ---------- Einstellungen: Konto und Sicherungsdatei ---------- */
function einstellungen() {
  const inhalt = blatt("Einstellungen", "Zurück");
  blattNeu = () => {
    const teile = [];
    if (sb) teile.push(erinnerungsKarte(), kontoKarte());
    const datei = el("input", { type: "file", accept: "application/json,.json", hidden: true });
    datei.addEventListener("change", async () => {
      let neu = null; try { neu = L.pruefen(JSON.parse(await datei.files[0].text())); } catch (f) { /* unten gemeldet */ }
      if (!neu) { melden("Das ist keine Sicherung dieser App."); return; }
      daten = L.mischen(daten, neu); geaendert(); melden("Sicherung eingelesen.");
    });
    teile.push(el("section", { class: "karte" }, el("h2", {}, "Sicherung"),
      el("p", { stil: "margin-bottom:14px" }, sb ? "Zusätzlich zum Konto kannst du deine Daten als Datei ablegen." : "Deine Daten liegen nur auf diesem Gerät. Löschst du die App vom Homebildschirm, sind sie weg. Leg dir ab und zu eine Sicherung ab."),
      el("button", { class: "knopf voll", type: "button", tipp: sicherungTeilen }, "Sicherung speichern"),
      el("button", { class: "knopf still", type: "button", tipp: () => datei.click() }, "Sicherung einlesen"), datei));
    teile.push(el("p", { class: "leise", stil: "text-align:center;font-size:.85rem" }, "Version " + window.APP_VERSION));
    inhalt.replaceChildren(...teile);
  };
  blattNeu();
  if (sb) pushPruefen();
}
async function sicherungTeilen() {
  const datei = new File([JSON.stringify(daten)], "vorsaetze-" + heute() + ".json", { type: "application/json" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [datei] })) { await navigator.share({ files: [datei] }); return; }
  } catch (f) { if (f.name === "AbortError") return; }
  const a = el("a", { href: URL.createObjectURL(datei), download: datei.name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function kontoKarte() {
  if (sitzung) {
    const text = { ok: "Synchron", laeuft: "Abgleich läuft …", offline: "Offline. Wird nachgeholt.", fehler: "Der Abgleich klappt gerade nicht. Deine Daten sind auf dem Gerät gesichert." }[abgleichStand] || "";
    return el("section", { class: "karte" }, el("h2", {}, "Konto"), el("p", {}, sitzung.user.email), el("p", { stil: "margin-bottom:14px" }, text),
      el("button", { class: "knopf still", type: "button", tipp: async () => { if (pushStand === "an") await pushAus(); await sb.auth.signOut({ scope: "local" }); } }, "Abmelden"));
  }
  const mail = el("input", { class: "eingabe", type: "email", id: "mail", autocomplete: "username" }), pw = el("input", { class: "eingabe", type: "password", id: "pw", autocomplete: "current-password" });
  const fehler = el("p", { class: "fehler", role: "alert", hidden: true }), knopf = el("button", { class: "knopf voll", type: "submit" }, "Anmelden");
  const form = el("form", {}, el("div", { class: "feld" }, el("label", { for: "mail" }, "E-Mail"), mail), el("div", { class: "feld" }, el("label", { for: "pw" }, "Passwort"), pw), fehler, knopf);
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); knopf.disabled = true; fehler.hidden = true;
    let a; try { a = await sb.auth.signInWithPassword({ email: mail.value.trim(), password: pw.value }); } catch (f) { a = { error: f }; }
    knopf.disabled = false;
    if (a.error) { fehler.textContent = /invalid/i.test(a.error.message || "") ? "E-Mail oder Passwort stimmt nicht." : "Die Anmeldung hat nicht geklappt. Bist du online?"; fehler.hidden = false; }
  });
  return el("section", { class: "karte" }, el("h2", {}, "Konto"), el("p", { stil: "margin-bottom:14px" }, "Melde dich an, dann sind deine Daten auch bei einem neuen Handy wieder da."), form);
}

/* ---------- Abgleich mit Supabase (nur wenn config.js ausgefüllt ist) ---------- */
let sb = null, sitzung = null, abgleichStand = "", abgleichUhr = null, abgleichLaeuft = false, nochmal = false;
function abgleichBald() { if (sitzung) { clearTimeout(abgleichUhr); abgleichUhr = setTimeout(abgleichen, 1200); } }
function stand(s) { abgleichStand = s; einstellungenNeu(); }
// Nicht neu zeichnen, solange ein Feld (etwa das Zeitrad) offen ist.
function einstellungenNeu() {
  const a = document.activeElement;
  if (blattNeu && $(".blatt-kopf h1").textContent === "Einstellungen" && !(a && a.tagName === "INPUT")) blattNeu();
}
async function abgleichen() {
  if (!sb || !sitzung) return;
  if (abgleichLaeuft) { nochmal = true; return; }
  abgleichLaeuft = true; stand("laeuft");
  try {
    const nutzer = sitzung.user.id;
    const a = await sb.from("vorsaetze_daten").select("daten").eq("user_id", nutzer).maybeSingle();
    if (a.error) throw a.error;
    const fern = (a.data && a.data.daten) || L.leer(), vorher = JSON.stringify(daten);
    daten = L.mischen(daten, fern);
    if (JSON.stringify(daten) !== vorher) { sichern(); zeichnenWennFrei(); }
    if (JSON.stringify(sortiert(daten)) !== JSON.stringify(sortiert(L.mischen(L.leer(), fern)))) {
      const b = await sb.from("vorsaetze_daten").upsert({ user_id: nutzer, daten, aktualisiert: new Date().toISOString() });
      if (b.error) throw b.error;
    }
    stand("ok");
    await challengeLaden();
  } catch (f) { stand(navigator.onLine === false ? "offline" : "fehler"); }
  abgleichLaeuft = false;
  if (nochmal) { nochmal = false; abgleichBald(); }
}
// Die Datenbank sortiert Schlüssel um, deshalb vor dem Vergleichen vereinheitlichen.
function sortiert(x) { return x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sortiert(x[k])])) : x; }
// Nichts neu zeichnen, während jemand tippt.
function zeichnenWennFrei() { const a = document.activeElement; if (!a || a.tagName !== "INPUT") zeichnen(); }

/* ---------- Start ---------- */
$("#plus").addEventListener("click", () => formular(null));
$("#zahnrad").addEventListener("click", einstellungen);
document.querySelectorAll("nav button").forEach((b) => b.addEventListener("click", () => { ansicht = b.dataset.ziel; $("#inhalt").scrollTop = 0; zeichnen(); }));
let gezeichnetAm = heute();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible") { abgleichen(); return; } // vor dem Schließen noch hochladen, sonst erinnert der Server zu viel
  if (gezeichnetAm !== heute()) { gezeichnetAm = heute(); const n = new Date(); monatJ = n.getFullYear(); monatM = n.getMonth(); zeichnen(); }
  abgleichen();
});
setInterval(() => { if (gezeichnetAm !== heute()) { gezeichnetAm = heute(); zeichnenWennFrei(); } }, 30000);
window.addEventListener("online", abgleichen);
if (KONFIG.url && KONFIG.key && window.supabase) {
  sb = window.supabase.createClient(KONFIG.url, KONFIG.key, { auth: { storageKey: "vorsaetze-auth", persistSession: true, autoRefreshToken: true } });
  sb.auth.onAuthStateChange((_, s) => { const neu = !!s !== !!sitzung; sitzung = s; if (neu) { if (blattNeu) blattNeu(); setTimeout(() => { abgleichen(); pushPruefen(); }, 0); } });
}
zeichnen();

if ("serviceWorker" in navigator) {
  const hatte = !!navigator.serviceWorker.controller; let neu = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hatte && !neu) { neu = true; if (!$("#blatt").children.length) location.reload(); } });
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
})();
