// Aufruf: node --test tests/*.test.js
const test = require("node:test");
const assert = require("node:assert");
const L = require("../logik.js");

const ziel = (o) => Object.assign({ id: "z", name: "Z", art: "weglassen", ziel: 60, tage: [1, 1, 1, 1, 1, 1, 1], start: "2027-01-01", farbe: "#9ccfae", geaendert: 1 }, o);
function daten(z, werte) {
  const d = L.leer(); d.ziele[z.id] = z;
  for (const [t, w] of Object.entries(werte)) d.eintraege[z.id + "|" + t] = { w, geaendert: 1 };
  return d;
}
const reihe = (von, bis, w = 1) => { const o = {}; for (let t = von; t <= bis; t = L.plus(t, 1)) o[t] = w; return o; };

test("Datum: Wochentag, Montag, Monats- und Zeitumstellung", () => {
  assert.equal(L.wochentag("2027-01-01"), 4);
  assert.equal(L.montag("2027-01-01"), "2026-12-28");
  assert.equal(L.plus("2026-12-31", 1), "2027-01-01");
  assert.equal(L.plus("2027-03-27", 2), "2027-03-29");
  assert.equal(L.monatstage(2027, 1).length, 28);
});

test("Weglassen: Rückfall setzt auf 0, Rekord bleibt", () => {
  const z = ziel(), w = Object.assign(reihe("2027-01-01", "2027-01-10"), { "2027-01-11": -1, "2027-01-12": 1, "2027-01-13": 1 });
  assert.deepEqual(L.serie(daten(z, w), z, "2027-01-13"), { aktuell: 2, rekord: 10, offen: 0 });
  delete w["2027-01-12"]; delete w["2027-01-13"];
  assert.equal(L.serie(daten(z, w), z, "2027-01-11").aktuell, 0);
});

test("Weglassen: vergessener Tag ist offen, heute nicht", () => {
  const z = ziel(), w = reihe("2027-01-01", "2027-01-05"); delete w["2027-01-03"];
  assert.deepEqual(L.serie(daten(z, w), z, "2027-01-06"), { aktuell: 4, rekord: 4, offen: 1 });
});

test("Täglich: freie Tage unterbrechen nicht, verpasste schon", () => {
  const z = ziel({ art: "taeglich", tage: [1, 1, 1, 1, 1, 0, 0], start: "2027-01-04" });
  assert.equal(L.serie(daten(z, { ...reihe("2027-01-04", "2027-01-08"), "2027-01-11": 1 }), z, "2027-01-11").aktuell, 6);
  assert.equal(L.serie(daten(z, { ...reihe("2027-01-04", "2027-01-07"), "2027-01-11": 1 }), z, "2027-01-12").aktuell, 1);
});

test("Menge: erst ab Zielwert geschafft", () => {
  const z = ziel({ art: "menge", ziel: 2 });
  const d = daten(z, { "2027-01-01": 1.75, "2027-01-02": 2 });
  assert.equal(L.erledigt(d, z, "2027-01-01"), false);
  assert.equal(L.erledigt(d, z, "2027-01-02"), true);
});

test("Woche: Montag bis Sonntag, Wochenziele im Monat", () => {
  const z = ziel({ art: "woche", ziel: 3 });
  const tage = [2, 5, 7, 9, 12, 16, 18, 20, 22, 24, 25, 27];
  const d = daten(z, Object.fromEntries(tage.map((n) => ["2027-01-" + String(n).padStart(2, "0"), 1])));
  assert.equal(L.woche(d, z, "2027-01-28").length, 2);
  const m = L.monat(d, z, 2027, 0, "2027-01-28");
  assert.deepEqual([m.geschafft, m.wochen, m.wochenGeschafft], [12, 3, 2]);
});

test("Monat: heute zählt erst, wenn geschafft; Zukunft nie", () => {
  const z = ziel({ art: "taeglich" });
  let m = L.monat(daten(z, reihe("2027-01-01", "2027-01-04")), z, 2027, 0, "2027-01-05");
  assert.deepEqual([m.geschafft, m.faellig], [4, 4]);
  m = L.monat(daten(z, reihe("2027-01-01", "2027-01-05")), z, 2027, 0, "2027-01-05");
  assert.deepEqual([m.geschafft, m.faellig], [5, 5]);
});

test("Schwacher Tag wird erkannt", () => {
  assert.equal(L.schwacherTag([0, 0, 0, 0, 1, 0, 4]), 6);
  assert.equal(L.schwacherTag([1, 1, 1, 1, 1, 1, 1]), -1);
});

test("Mischen: neuere Änderung gewinnt, nichts geht verloren", () => {
  const a = { ziele: { x: { id: "x", geaendert: 5 } }, eintraege: { "x|1": { w: 1, geaendert: 1 }, "x|2": { w: 1, geaendert: 9 } } };
  const b = { ziele: { y: { id: "y", geaendert: 1 } }, eintraege: { "x|1": { w: -1, geaendert: 2 }, "x|2": { w: 0, geaendert: 3 } } };
  const m = L.mischen(a, b);
  assert.deepEqual(Object.keys(m.ziele).sort(), ["x", "y"]);
  assert.equal(m.eintraege["x|1"].w, -1);
  assert.equal(m.eintraege["x|2"].w, 1);
});

test("Prüfen: Müll fliegt raus", () => {
  const z = ziel(), d = daten(z, { "2027-01-01": 1 });
  d.ziele.boese = { id: "boese", name: 5 }; d.eintraege["boese|2027-01-01"] = { w: 1 };
  assert.deepEqual(Object.keys(L.pruefen(d).ziele), ["z"]);
  assert.equal(Object.keys(L.pruefen(d).eintraege).length, 1);
  assert.equal(L.pruefen({}), null);
});

test("Erinnerung: nur wenn offen, passend zur Messart", () => {
  const t = "2027-01-07"; // Donnerstag
  let z = ziel({ erinnern: "22:00" });
  assert.equal(L.erinnerung(daten(z, reihe("2027-01-01", "2027-01-06")), z, t), "Heute durchgehalten? Dann hak Tag 7 ab.");
  assert.equal(L.erinnerung(daten(z, { [t]: 1 }), z, t), null);
  assert.equal(L.erinnerung(daten(z, { [t]: -1 }), z, t), null);
  z = ziel({ art: "taeglich", tage: [1, 1, 1, 0, 1, 1, 1] });
  assert.equal(L.erinnerung(daten(z, {}), z, t), null);
  assert.ok(L.erinnerung(daten(z, {}), z, "2027-01-08"));
  assert.equal(L.erinnerung(daten(z, {}), z, "2026-12-31"), null);
  z = ziel({ art: "woche", ziel: 3 });
  assert.match(L.erinnerung(daten(z, { "2027-01-04": 1, "2027-01-05": 1 }), z, t), /^2 von 3/);
  assert.equal(L.erinnerung(daten(z, reihe("2027-01-04", "2027-01-06")), z, t), null);
  z = ziel({ art: "menge", ziel: 2, einheit: "Liter" });
  assert.equal(L.erinnerung(daten(z, { [t]: 1.5 }), z, t), "Noch 0,5 Liter bis zum Ziel.");
});

test("Erinnerung: Uhrzeit, Verspätung, beendete Ziele", () => {
  const z = ziel({ erinnern: "09:00" }), d = daten(z, {}), n = (u) => L.faelligeErinnerungen(d, "2027-01-07", u).length;
  assert.deepEqual([n("08:59"), n("09:00"), n("09:30"), n("09:31")], [0, 1, 1, 0]);
  z.beendet = "2027-01-06"; assert.equal(n("09:00"), 0);
  z.beendet = null; z.erinnern = null; assert.equal(n("09:00"), 0);
  z.erinnern = "99:99"; assert.equal(n("09:00"), 0);
});

test("Gesamtziel: 300.000 Schritte im Januar", () => {
  const z = ziel({ art: "summe", ziel: 300000, einheit: "Schritte", ende: "2027-01-31" });
  let g = L.gesamt(daten(z, {}), z, "2026-12-31");
  assert.deepEqual([g.rest, g.tage, g.uebrig, g.noetig, g.vorbei], [300000, 31, 31, 9678, false]);
  g = L.gesamt(daten(z, { "2027-01-01": 15000, "2027-01-02": 5000 }), z, "2027-01-03");
  assert.deepEqual([g.geschafft, g.rest, g.uebrig, g.noetig, g.vorsprung, g.fehlend], [20000, 280000, 29, 9656, 645, 0]);
  g = L.gesamt(daten(z, { "2027-01-01": 15000, "2027-01-03": 5000 }), z, "2027-01-03");
  assert.deepEqual([g.uebrig, g.fehlend], [28, 1]);
  g = L.gesamt(daten(z, { "2027-01-05": 310000 }), z, "2027-02-02");
  assert.deepEqual([g.rest, g.noetig, g.vorbei], [0, 0, true]);
  assert.equal(L.faellig(z, "2027-02-01"), false);
  assert.match(L.erinnerung(daten(z, { "2027-01-01": 15000 }), z, "2027-01-02"), /285\.000 Schritte\.$/);
  assert.equal(L.erinnerung(daten(z, { "2027-01-02": 15000 }), z, "2027-01-02"), null);
  assert.equal(L.erinnerung(daten(z, {}), z, "2027-02-01"), null);
  assert.equal(L.tagesanteil(daten(z, {}), [z], "2027-01-02"), null);
});
