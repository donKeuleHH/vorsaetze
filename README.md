# Vorsätze

Private Web-App zum Abhaken und Auswerten von Vorsätzen (PWA, läuft über GitHub Pages).

- `logik.js`: Zähler, Serien, Wochenziele, Auswertung (Tests: `node --test tests/*.test.js`)
- `app.js`: Oberfläche, Speicherung, Abgleich
- `config.js`: Supabase-Zugang, leer = nur auf dem Gerät. Tabellen: `db/`
- `supabase/functions/schritte`: nimmt die Schritte vom iPhone-Kurzbefehl an
- Health-Links: Migrationen `challenge_und_health` und `challenge_entfernen` im Supabase-Projekt
- `supabase/functions/erinnern`: verschickt die Erinnerungen, nutzt dieselbe `logik.js` (bei Änderungen daran neu veröffentlichen)
- Bei jeder Änderung `VERSION` in `sw.js` und `APP_VERSION` in `index.html` erhöhen
- Ablauftest im Browser: `python3 tests/smoke.py`
