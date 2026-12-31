/* Rechenlogik der Vorsätze-App: ohne Oberfläche, damit sie sich einzeln testen lässt.

   daten = {
     ziele:     { id: { id, name, icon, farbe, art, ziel, einheit, tage[7], start, reihe, beendet, geloescht, geaendert } },
     eintraege: { "id|JJJJ-MM-TT": { w, geaendert } }
   }
   art: "weglassen" (w: 1 = geschafft, -1 = Rückfall), "taeglich" (w: 1), "woche" (w: 1), "menge" (w: Menge),
        "summe" (w: Menge, zählt von start bis ende auf ein Gesamtziel, z. B. 300.000 Schritte im Januar)
*/
(function (wurzel) {
  "use strict";

  const zwei = (n) => String(n).padStart(2, "0");
  const iso = (d) => d.getFullYear() + "-" + zwei(d.getMonth() + 1) + "-" + zwei(d.getDate());
  function datum(tag) { const t = tag.split("-").map(Number); return new Date(t[0], t[1] - 1, t[2], 12); }
  function plus(tag, n) { const d = datum(tag); d.setDate(d.getDate() + n); return iso(d); }
  const wochentag = (tag) => (datum(tag).getDay() + 6) % 7; // 0 = Montag
  const montag = (tag) => plus(tag, -wochentag(tag));

  const leer = () => ({ ziele: {}, eintraege: {} });

  function wert(daten, z, tag) {
    const e = daten.eintraege[z.id + "|" + tag];
    return e ? e.w : 0;
  }
  function faellig(z, tag) {
    if (tag < z.start || (z.ende && tag > z.ende)) return false;
    return z.art === "taeglich" ? !!z.tage[wochentag(tag)] : true;
  }
  function erledigt(daten, z, tag) {
    const w = wert(daten, z, tag);
    return z.art === "menge" ? w > 0 && w >= z.ziel : w > 0;
  }

  /* Zähler und Rekord.
     Weglassen: jeder bestätigte Tag zählt, ein Rückfall setzt auf 0. Vergessene Tage zählen nicht,
     setzen aber auch nichts zurück; sie werden als "offen" gemeldet und lassen sich nachtragen.
     Sonst: ein verpasster fälliger Tag beendet die Serie. Heute darf noch offen sein. */
  function serie(daten, z, heute) {
    let aktuell = 0, rekord = 0, offen = 0;
    for (let t = z.start; t <= heute; t = plus(t, 1)) {
      if (z.art === "weglassen") {
        const w = wert(daten, z, t);
        if (w < 0) { aktuell = 0; offen = 0; }
        else if (w > 0) aktuell++;
        else if (t < heute) offen++;
      } else if (faellig(z, t)) {
        if (erledigt(daten, z, t)) aktuell++;
        else if (t < heute) aktuell = 0;
      }
      if (aktuell > rekord) rekord = aktuell;
    }
    return { aktuell, rekord, offen };
  }

  function woche(daten, z, tag) {
    const mo = montag(tag), tage = [];
    for (let i = 0; i < 7; i++) { const t = plus(mo, i); if (t >= z.start && erledigt(daten, z, t)) tage.push(t); }
    return tage;
  }

  function monatstage(jahr, monat) {
    const n = new Date(jahr, monat + 1, 0).getDate();
    return Array.from({ length: n }, (_, i) => jahr + "-" + zwei(monat + 1) + "-" + zwei(i + 1));
  }

  /* Monatswerte eines Ziels. Der heutige Tag zählt erst mit, wenn er geschafft ist. */
  function monat(daten, z, jahr, mon, heute) {
    const e = { faellig: 0, geschafft: 0, rueckfaelle: 0, wochen: 0, wochenGeschafft: 0, verpasst: [0, 0, 0, 0, 0, 0, 0] };
    for (const t of monatstage(jahr, mon)) {
      if (t > heute) break;
      if (faellig(z, t)) {
        const ok = erledigt(daten, z, t);
        if (ok) e.geschafft++;
        if (z.art === "weglassen" && wert(daten, z, t) < 0) e.rueckfaelle++;
        if (ok || t < heute || wert(daten, z, t) < 0) { e.faellig++; if (!ok) e.verpasst[wochentag(t)]++; }
      }
      // Eine Woche gehört zu dem Monat, in dem ihr Sonntag liegt. Angebrochene Startwochen zählen nicht.
      if (z.art === "woche" && wochentag(t) === 6 && montag(t) >= z.start) {
        const ok = woche(daten, z, t).length >= z.ziel;
        if (ok || t < heute) { e.wochen++; if (ok) e.wochenGeschafft++; }
      }
    }
    return e;
  }

  /* Wochentag, an dem es auffällig oft hakt: mindestens 3 Aussetzer und mindestens die Hälfte aller. */
  function schwacherTag(verpasst) {
    const summe = verpasst.reduce((a, b) => a + b, 0), max = Math.max.apply(null, verpasst);
    return max >= 3 && max * 2 >= summe ? verpasst.indexOf(max) : -1;
  }

  /* Anteil der geschafften täglichen Ziele an einem Tag, null wenn nichts fällig war. */
  function tagesanteil(daten, ziele, tag) {
    const f = ziele.filter((z) => z.art !== "woche" && z.art !== "summe" && faellig(z, tag) && !(z.beendet && tag > z.beendet));
    return f.length ? f.filter((z) => erledigt(daten, z, tag)).length / f.length : null;
  }

  /* Stand eines Gesamtziels. Heute zählt als Tag erst mit, wenn etwas eingetragen ist. */
  function gesamt(daten, z, heute) {
    let geschafft = 0, tage = 0, vergangen = 0, fehlend = 0;
    for (let t = z.start; t <= z.ende; t = plus(t, 1)) {
      const w = Math.max(0, wert(daten, z, t));
      tage++; geschafft += w;
      if (t < heute || (t === heute && w > 0)) vergangen++;
      if (t < heute && !w) fehlend++;
    }
    const rest = Math.max(0, z.ziel - geschafft), uebrig = tage - vergangen;
    return { geschafft, rest, tage, uebrig, fehlend, schnitt: tage ? z.ziel / tage : 0, noetig: uebrig ? Math.ceil(rest / uebrig) : 0,
      vorsprung: Math.round(geschafft - (tage ? (z.ziel / tage) * vergangen : 0)), vorbei: uebrig === 0 || heute > z.ende };
  }

  /* Text der Erinnerung für einen Tag, null wenn nichts offen ist. */
  function erinnerung(daten, z, tag) {
    if (z.geloescht || z.beendet || !faellig(z, tag) || erledigt(daten, z, tag)) return null;
    const zahl = (n) => String(Math.round(n * 100) / 100).replace(".", ",");
    if (z.art === "weglassen") return wert(daten, z, tag) < 0 ? null : "Heute durchgehalten? Dann hak Tag " + (serie(daten, z, tag).aktuell + 1) + " ab.";
    if (z.art === "woche") {
      const n = woche(daten, z, tag).length;
      return n >= z.ziel ? null : n + " von " + z.ziel + " diese Woche. Geht heute noch was?";
    }
    if (z.art === "summe") {
      const g = gesamt(daten, z, tag);
      return g.rest ? "Trag noch deinen Stand von heute ein. Es fehlen " + String(Math.round(g.rest)).replace(/\B(?=(\d{3})+$)/g, ".") + (z.einheit ? " " + z.einheit : "") + "." : null;
    }
    if (z.art === "menge") return "Noch " + zahl(z.ziel - wert(daten, z, tag)) + (z.einheit ? " " + z.einheit : "") + " bis zum Ziel.";
    return "Schon erledigt? Dann kurz abhaken.";
  }
  /* Alles, woran um diese Uhrzeit erinnert werden soll. Bis zu 30 Minuten Verspätung werden aufgeholt. */
  function faelligeErinnerungen(daten, tag, zeit) {
    const min = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)), liste = [];
    for (const z of Object.values(daten.ziele)) {
      if (typeof z.erinnern !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(z.erinnern)) continue;
      const seit = min(zeit) - min(z.erinnern);
      if (seit < 0 || seit > 30) continue;
      const text = erinnerung(daten, z, tag);
      if (text) liste.push({ id: z.id, uhrzeit: z.erinnern, titel: z.name, text });
    }
    return liste;
  }

  /* Zwei Stände zusammenführen: pro Ziel und pro Eintrag gewinnt die neuere Änderung. */
  function mischen(a, b) {
    const m = leer();
    for (const art of ["ziele", "eintraege"]) {
      const x = (a && a[art]) || {}, y = (b && b[art]) || {};
      for (const k of new Set(Object.keys(x).concat(Object.keys(y)))) {
        m[art][k] = !x[k] ? y[k] : !y[k] ? x[k] : (y[k].geaendert || 0) > (x[k].geaendert || 0) ? y[k] : x[k];
      }
    }
    return m;
  }

  /* Prüft fremde Daten (Sicherungsdatei) grob und lässt Unbrauchbares weg. */
  function pruefen(roh) {
    if (!roh || typeof roh !== "object" || !roh.ziele || !roh.eintraege) return null;
    const m = leer(), tagMuster = /^\d{4}-\d{2}-\d{2}$/;
    for (const z of Object.values(roh.ziele)) {
      if (!z || typeof z.id !== "string" || typeof z.name !== "string") continue;
      if (!["weglassen", "taeglich", "woche", "menge", "summe"].includes(z.art) || !tagMuster.test(z.start)) continue;
      if (!Array.isArray(z.tage) || z.tage.length !== 7 || !(Number(z.ziel) >= 0)) continue;
      if (z.art === "summe" && !tagMuster.test(z.ende)) continue;
      if (!/^#[0-9a-f]{6}$/i.test(z.farbe)) continue;
      m.ziele[z.id] = z;
    }
    for (const [k, e] of Object.entries(roh.eintraege)) {
      const i = k.lastIndexOf("|");
      if (i > 0 && m.ziele[k.slice(0, i)] && tagMuster.test(k.slice(i + 1)) && e && Number.isFinite(e.w)) m.eintraege[k] = e;
    }
    return m;
  }

  const L = { iso, datum, plus, wochentag, montag, leer, wert, faellig, erledigt, serie, woche, monatstage, monat, schwacherTag, tagesanteil, gesamt, erinnerung, faelligeErinnerungen, mischen, pruefen };
  if (typeof module !== "undefined" && module.exports) module.exports = L; else wurzel.Logik = L;
})(typeof window !== "undefined" ? window : globalThis);
