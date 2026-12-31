/* Liest, was der iPhone-Kurzbefehl schickt: eine Liste Tage und eine Liste Werte.
   Kurzbefehle formatiert beides je nach Spracheinstellung anders, deshalb ist das hier großzügig. */
(function (wurzel) {
  "use strict";
  const zwei = (n) => String(n).padStart(2, "0");
  const MONATE = { jan: 1, feb: 2, "mär": 3, mar: 3, mrz: 3, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
  function tag(t) {
    let m = /(\d{4})-(\d{2})-(\d{2})/.exec(t);
    if (m) return m[0];
    m = /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4}|\d{2})(?!\d)/.exec(t);
    if (m) return (m[3].length === 2 ? "20" + m[3] : m[3]) + "-" + zwei(m[2]) + "-" + zwei(m[1]);
    m = /(\d{1,2})\.?\s+([a-zäé]{3})[a-zäé]*\.?,?\s+(\d{4})/i.exec(t);
    if (m && MONATE[m[2].toLowerCase()]) return m[3] + "-" + zwei(MONATE[m[2].toLowerCase()]) + "-" + zwei(m[1]);
    m = /([a-zäé]{3})[a-zäé]*\.?\s+(\d{1,2}),?\s+(\d{4})/i.exec(t);
    if (m && MONATE[m[1].toLowerCase()]) return m[3] + "-" + zwei(MONATE[m[1].toLowerCase()]) + "-" + zwei(m[2]);
    return null;
  }
  function schritte(t) {
    const m = /\d[\d.,'’\u00a0\u202f ]*/.exec(String(t));
    if (!m) return null;
    let s = m[0].replace(/[\s'’\u00a0\u202f]/g, "").replace(/[.,]$/, "");
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, "");              // 10.250
    else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", "."); // 10.250,4
    else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(s)) s = s.replace(/,/g, "");          // 10,250.4
    else s = s.replace(",", ".");
    const n = Number(s);
    return Number.isFinite(n) ? Math.round(n) : null;
  }
  const liste = (x) => (Array.isArray(x) ? x : String(x == null ? "" : x).split(/\r?\n/)).map((s) => String(s).trim()).filter(Boolean);
  function lesen(tage, werte) {
    const a = liste(tage), b = liste(werte), aus = {};
    if (!a.length || a.length !== b.length) return { werte: aus, tage: a.length, zahlen: b.length };
    a.forEach((t, i) => { const d = tag(t), n = schritte(b[i]); if (d && n != null) aus[d] = (aus[d] || 0) + n; });
    return { werte: aus, tage: a.length, zahlen: b.length };
  }
  const M = { tag, schritte, lesen };
  if (typeof module !== "undefined" && module.exports) module.exports = M; else wurzel.Lesen = M;
})(globalThis);
