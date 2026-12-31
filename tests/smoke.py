"""Startet die App lokal im Browser und prüft die wichtigsten Abläufe. Supabase wird nur nachgestellt."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "tests", "out"); os.makedirs(OUT, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://localhost:{srv.server_port}/"
erg = []
def pruefe(n, ok): erg.append(bool(ok)); print(("OK     " if ok else "FEHLER ") + n)

def ziel(i, name, art, ziel, icon, farbe, **k):
    return dict(id=i, name=name, art=art, ziel=ziel, icon=icon, farbe=farbe, tage=[1]*7, start="2027-01-01", reihe=len(i), geaendert=1, einheit="", **k)
def beispiel():
    Z = [ziel("a","Kein Alkohol","weglassen",60,"Glas","#9ccfae"), ziel("bb","Frühstücksroutine","taeglich",1,"Tasse","#f5b73c"),
         ziel("ccc","Sport","woche",3,"Hantel","#6db3f0"), {**ziel("dddd","Wasser trinken","menge",2,"Tropfen","#6fd0cf"), "einheit":"Liter"}]
    E = {}
    for n in range(1, 28):
        t = f"2027-01-{n:02d}"
        E["a|"+t] = {"w":1,"geaendert":1}
        if n not in (3,10,17,24): E["bb|"+t] = {"w":1,"geaendert":1}
        if n in (2,5,7,9,12,16,18,20,22,24,25,27): E["ccc|"+t] = {"w":1,"geaendert":1}
        E["dddd|"+t] = {"w":1 if n % 5 == 0 else 2,"geaendert":1}
    return {"ziele": {z["id"]: z for z in Z}, "eintraege": E}

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME") or None)
    def seite(zeit, daten=None, konfig=None, breite=390, hoehe=844):
        c = b.new_context(viewport={"width":breite,"height":hoehe}, locale="de-DE", timezone_id="Europe/Berlin", service_workers="block", has_touch=True, is_mobile=True)
        pg = c.new_page(); pg.fehler = []
        pg.on("pageerror", lambda f: pg.fehler.append(str(f)))
        pg.clock.install(time=zeit)
        if konfig: pg.route("**/config.js", lambda r: r.fulfill(content_type="text/javascript", body="window.VORSAETZE_CONFIG="+json.dumps(konfig)))
        if daten: pg.add_init_script("if(!localStorage.getItem('vorsaetze.daten'))localStorage.setItem('vorsaetze.daten',%s)" % json.dumps(json.dumps(daten)))
        pg.goto(URL); return pg
    bild = lambda pg, n: pg.screenshot(path=os.path.join(OUT, n + ".png"))

    # 1. Erster Start am 30. Dezember, Ziele anlegen
    pg = seite("2026-12-30T14:00:00"); bild(pg, "1-leer")
    pg.click("text=Kein Alkohol")
    pruefe("Start ist mit 1. Januar vorbelegt", pg.input_value("#start") == "2027-01-01")
    bild(pg, "2-formular")
    pg.click("text=Ziel speichern")
    pruefe("Ziel wartet unter 'Startet bald'", pg.is_visible("text=Startet bald"))
    pg.click("#plus"); pg.click("text=Ziel speichern")
    pruefe("Ohne Namen kommt ein Hinweis", pg.is_visible("text=Gib deinem Ziel noch einen Namen"))
    pg.click(".chips >> text=Wasser trinken"); pg.fill("[aria-label=Zielwert]", "2,5"); pg.fill("#start", "2026-12-30"); pg.click("text=Ziel speichern")
    pg.click("[aria-label^='Wasser trinken: 0,25']")
    pruefe("Menge zählt hoch", pg.is_visible("text=0,25 von 2,5 Liter"))
    pg.reload(); pruefe("Daten überleben Neustart", pg.is_visible("text=0,25 von 2,5 Liter"))
    pruefe("Keine Fehler (1)", not pg.fehler)

    # 2. Vier Wochen später
    pg = seite("2027-01-28T20:00:00", beispiel()); bild(pg, "3-heute")
    pruefe("Alkohol: 27 von 60", pg.is_visible("text=27 von 60 Tagen"))
    pg.click("[aria-label='Kein Alkohol heute abhaken']"); pruefe("Abhaken: 28", pg.is_visible("text=28 von 60 Tagen"))
    pg.click("[aria-label='Sport heute abhaken']"); pruefe("Sport 3 von 3", pg.is_visible("text=3 von 3"))
    pg.click("nav >> text=Auswertung"); bild(pg, "4-auswertung")
    pruefe("Muster sonntags erkannt", pg.is_visible("text=Fällt oft sonntags aus"))
    pg.click(".liste >> text=Frühstücksroutine"); bild(pg, "5-einzeln")
    pg.click("nav >> text=Heute"); pg.click(".ziel-info >> text=Kein Alkohol"); bild(pg, "6-detail")
    pg.click(".zweier >> text=Rückfall"); bild(pg, "7-rueckfall"); pg.click("text=Doch nicht")
    pruefe("Doch nicht ändert nichts", pg.inner_text(".zahlen div:nth-child(1) strong") == "28")
    pg.click(".zweier >> text=Rückfall"); pg.click("text=Ja, ich hab's vermasselt")
    pg.wait_for_function("document.querySelector('.zahlen strong').textContent==='0'")
    pruefe("Rückfall: Zähler 0, Rekord 27", pg.inner_text(".zahlen div:nth-child(2) strong") == "27")
    pg.click("[aria-label^='Mittwoch, 20. Januar']"); pruefe("Alter Tag wählbar", pg.is_visible("h3:has-text('20. Januar')"))
    pg.click("text=Bearbeiten"); pg.fill("[aria-label=Zielwert]", "90"); pg.click("text=Änderungen speichern"); pg.click("text=Zurück")
    bild(pg, "8-nach-rueckfall"); pruefe("Ziel auf 90 geändert", pg.is_visible("text=0 von 90 Tagen"))
    pg.click(".ziel-info >> text=Sport"); pg.click("text=Ziel beenden"); pg.click("dialog >> text='Beenden'")
    pg.wait_for_selector("dialog", state="detached"); pruefe("Beendetes Ziel weg aus Heute", not pg.is_visible(".ziel >> text=Sport"))
    pg.click("nav >> text=Auswertung"); pruefe("... aber in Auswertung", pg.is_visible(".liste >> text=Sport"))
    pg.click("nav >> text=Heute"); pg.click(".ziel-info >> text=Wasser"); pg.click("text=Ziel löschen"); pg.click("dialog >> text='Löschen'")
    pg.wait_for_selector("dialog", state="detached"); pruefe("Löschen klappt", not pg.is_visible("text=Wasser trinken"))
    pg.click("#zahnrad"); bild(pg, "9-einstellungen")
    alt = json.dumps(beispiel()); pg.set_input_files("input[type=file]", {"name":"x.json","mimeType":"application/json","buffer":b"{}"})
    pg.wait_for_selector("text=Das ist keine Sicherung"); pruefe("Falsche Datei wird abgelehnt", True)
    pruefe("Keine Fehler (2)", not pg.fehler)

    # 3. Tageswechsel bei offener App
    pg = seite("2027-01-28T23:59:00", beispiel()); pg.click("[aria-label='Kein Alkohol heute abhaken']"); pg.clock.run_for(120000)
    pruefe("Nach Mitternacht ist der neue Tag offen", pg.is_visible("text=Freitag, 29. Januar") and pg.get_attribute("[aria-label='Kein Alkohol heute abhaken']", "aria-pressed") == "false")

    # 4. Kleines iPhone: nichts ragt seitlich raus
    pg = seite("2027-01-28T20:00:00", beispiel(), breite=320, hoehe=568); bild(pg, "10-klein")
    pruefe("320 px ohne Überstand", pg.evaluate("document.querySelector('#inhalt').scrollWidth<=320"))
    pg.click("#plus"); pg.click(".arten >> text=Menge am Tag"); pruefe("Formular bei 320 px", pg.evaluate("document.querySelector('.blatt-inhalt').scrollWidth<=320"))

    # 5. Abgleich mit nachgestelltem Supabase: anmelden, holen, mischen, hochladen
    fern = beispiel(); fern["ziele"].pop("ccc"); hoch = []
    pg = seite("2027-01-28T20:00:00", {"ziele":{"neu": ziel("neu","Nur lokal","taeglich",1,"Mond","#c3a6f0")},"eintraege":{}}, {"url":"https://test.supabase.co","key":"x"})
    kopf = {"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"}
    def server(r):
        q = r.request
        if q.method == "OPTIONS": return r.fulfill(status=200, headers=kopf)
        if "/token" in q.url: return r.fulfill(json={"access_token":"a.b.c","token_type":"bearer","expires_in":3600,"expires_at":1801170000,"refresh_token":"r","user":{"id":"u1","email":"test@example.com","aud":"authenticated"}}, headers=kopf)
        if q.method == "GET": return r.fulfill(json=[{"daten":fern}], headers=kopf)
        hoch.append(json.loads(q.post_data)); return r.fulfill(status=201, headers=kopf)
    pg.route("https://test.supabase.co/**", server)
    pg.click("#zahnrad"); pg.fill("#mail", "test@example.com"); pg.fill("#pw", "test"); pg.click("button >> text=Anmelden"); pg.wait_for_selector("text=Synchron")
    pg.click("text=Zurück")
    pruefe("Abgleich mischt beide Stände", pg.is_visible("text=Nur lokal") and pg.is_visible("text=27 von 60 Tagen"))
    pruefe("Hochgeladen wird der gemischte Stand", hoch and {"neu","a"} <= set(hoch[-1]["daten"]["ziele"]) and hoch[-1]["user_id"] == "u1")
    pruefe("Keine Fehler (5)", not pg.fehler); print(pg.fehler)

    # 7. Erinnerungen: Mitteilungen und Supabase sind nachgestellt
    STUB = """(()=>{let abo=null;window.__erlaubt='default';
      const neu=()=>({endpoint:'https://push.example/1',toJSON(){return{endpoint:this.endpoint,keys:{p256dh:'p',auth:'a'}}},unsubscribe:async()=>{abo=null;return true}});
      const reg={pushManager:{getSubscription:async()=>abo,subscribe:async(o)=>{window.__key=o.applicationServerKey.length;return abo=neu()}}};
      Object.defineProperty(navigator,'serviceWorker',{value:{ready:Promise.resolve(reg),register:async()=>reg,addEventListener(){},controller:null}});
      window.PushManager=window.PushManager||function(){};
      window.Notification={get permission(){return window.__erlaubt},requestPermission:async()=>(window.__erlaubt='granted')};})()"""
    c = b.new_context(viewport={"width":390,"height":844}, locale="de-DE", timezone_id="Europe/Berlin", has_touch=True, is_mobile=True)
    pg = c.new_page(); pg.fehler = []; pg.on("pageerror", lambda f: pg.fehler.append(str(f))); pg.clock.install(time="2027-01-28T20:00:00"); pg.add_init_script(STUB)
    pg.add_init_script("if(!localStorage.getItem('vorsaetze.daten'))localStorage.setItem('vorsaetze.daten',%s)" % json.dumps(json.dumps(beispiel())))
    rufe = []
    def server2(r):
        q = r.request
        if q.method == "OPTIONS": return r.fulfill(status=200, headers=kopf)
        if "/token" in q.url: return r.fulfill(json={"access_token":"a.b.c","token_type":"bearer","expires_in":3600,"expires_at":1801170000,"refresh_token":"r","user":{"id":"u1","email":"test@example.com","aud":"authenticated"}}, headers=kopf)
        if "/functions/" in q.url: rufe.append(("test", None)); return r.fulfill(json={"handys":1,"gesendet":1}, headers=kopf)
        if "push_abos" in q.url: rufe.append((q.method, json.loads(q.post_data) if q.post_data else None)); return r.fulfill(status=201, headers=kopf)
        if "vorsaetze_daten" in q.url and q.method == "POST": rufe.append(("stand", json.loads(q.post_data)))
        return r.fulfill(json=[], headers=kopf) if q.method == "GET" else r.fulfill(status=201, headers=kopf)
    pg.route("https://*.supabase.co/**", server2); pg.goto(URL)
    pg.click("#zahnrad"); pruefe("Ohne Anmeldung keine Erinnerungen", pg.is_visible("text=Melde dich zuerst an"))
    pg.fill("#mail", "test@example.com"); pg.fill("#pw", "test"); pg.click("button >> text=Anmelden"); pg.wait_for_selector("text=Synchron")
    pg.click("text=Mitteilungen einschalten"); pg.wait_for_selector("text=Testmitteilung schicken")
    ab = [x[1] for x in rufe if x[0] == "POST"]
    pruefe("Handy angemeldet mit Zeitzone und Schlüssel", ab and ab[-1]["zeitzone"] == "Europe/Berlin" and ab[-1]["user_id"] == "u1" and pg.evaluate("window.__key") == 65)
    pg.click("[aria-label='Erinnerung für Kein Alkohol']")
    pruefe("Vorschlag 22:00 beim Einschalten", pg.input_value("[aria-label='Uhrzeit für Kein Alkohol']") == "22:00")
    pg.fill("[aria-label='Uhrzeit für Kein Alkohol']", "21:15"); pg.clock.run_for(3000); pg.wait_for_timeout(400)
    st = [x[1] for x in rufe if x[0] == "stand"]
    pruefe("Eigene Uhrzeit landet auf dem Server", st and st[-1]["daten"]["ziele"]["a"].get("erinnern") == "21:15")
    pg.evaluate("document.activeElement.blur()"); pg.evaluate("document.querySelector('.blatt-inhalt').scrollTop=0"); bild(pg, "11-erinnerungen")
    pg.click("text=Testmitteilung schicken"); pg.wait_for_selector("text=Testmitteilung ist unterwegs"); pruefe("Testmitteilung wird angefordert", ("test", None) in rufe)
    pg.click("text=Zurück"); pg.click(".ziel-info >> text=Sport"); pg.click("text=Bearbeiten"); pg.click("[aria-label='Erinnerung für Sport']"); pg.fill("[aria-label='Uhrzeit für Sport']", "17:30")
    pg.locator(".erinnern").scroll_into_view_if_needed(); bild(pg, "12-formular-erinnerung"); pg.click("text=Änderungen speichern"); pg.click("text=Bearbeiten")
    pruefe("Uhrzeit im Formular gespeichert", pg.input_value("[aria-label='Uhrzeit für Sport']") == "17:30")
    pg.click("text=Abbrechen"); pg.click("#zahnrad"); pg.click("text=Mitteilungen ausschalten"); pg.wait_for_selector("text=Mitteilungen einschalten")
    pruefe("Ausschalten meldet das Handy ab", any(x[0] == "DELETE" for x in rufe)); pruefe("Keine Fehler (7)", not pg.fehler); print(pg.fehler)

    # 8. Gesamtziel: 300.000 Schritte
    pg = seite("2026-12-31T14:00:00", beispiel()); pg.click("#plus"); pg.click(".chips >> text=Schritte")
    pruefe("Schritte: Ziel, Start, Ende vorbelegt", (pg.input_value("[aria-label=Zielwert]"), pg.input_value("#start"), pg.input_value("#ende")) == ("300.000", "2027-01-01", "2027-01-31"))
    bild(pg, "13-schritte-formular"); pg.click("text=Ziel speichern"); pruefe("Schritte warten auf den 1. Januar", pg.is_visible("text=Startet bald"))
    d = beispiel(); d["ziele"]["s"] = {**ziel("s","Schritte","summe",300000,"Schuh","#f49a86"), "einheit":"Schritte", "ende":"2027-01-31", "reihe":9}
    for n, w in ((1,12400),(2,6100),(3,15800),(4,8200),(5,11050)): d["eintraege"]["s|2027-01-%02d" % n] = {"w":w,"geaendert":1}
    pg = seite("2027-01-07T21:00:00", d)
    pruefe("Rest stimmt, gestern fehlt", pg.is_visible("text=noch 246.450") and pg.is_visible("text=1 Tag noch nicht eingetragen"))
    pg.click("[aria-label='Schritte eintragen']"); pg.fill("#tag-2027-01-06", "9.300"); pg.fill("#tag-2027-01-07", "abc"); pg.click("dialog >> text=Speichern")
    pruefe("Keine Zahl wird abgelehnt", pg.is_visible("text=Das ist keine Zahl"))
    pg.fill("#tag-2027-01-07", "10250"); bild(pg, "14-eintragen"); pg.click("dialog >> text=Speichern")
    pruefe("Heute und gestern abgezogen", pg.is_visible("text=noch 226.900") and pg.is_visible("text=Nötig: 9.455 am Tag"))
    bild(pg, "15-schritte-heute"); pg.click(".ziel-info >> text=Schritte"); bild(pg, "16-schritte-detail"); pruefe("Plan wird angezeigt", pg.is_visible("text=vor dem Plan"))
    pg.click("[aria-label^='Samstag, 2. Januar']"); pg.fill("[aria-label=Menge]", "7000"); pg.press("[aria-label=Menge]", "Enter"); pruefe("Alter Tag änderbar", pg.is_visible("text=226.000"))
    pg.click("text=Zurück"); pg.click("nav >> text=Auswertung"); pg.click(".liste >> text=Schritte"); bild(pg, "17-schritte-auswertung"); pruefe("Auswertung zeigt Summe", pg.is_visible("text=74.000 von 300.000"))
    pg = seite("2027-01-07T21:00:00", d, breite=320, hoehe=568); pg.click(".ziel-info >> text=Schritte"); pruefe("Schritte bei 320 px", pg.evaluate("document.querySelector('.blatt-inhalt').scrollWidth<=320"))
    pg = seite("2027-02-02T10:00:00", d); pruefe("Nach dem Ende sichtbar statt verschwunden", pg.is_visible("text=beendet")); pruefe("Keine Fehler (8)", not pg.fehler)

    # 9. Challenge und Health
    def konto(zeit, daten, reihen, ich="u1"):
        c = b.new_context(viewport={"width":390,"height":844}, locale="de-DE", timezone_id="Europe/Berlin", service_workers="block", has_touch=True, is_mobile=True, permissions=["clipboard-read","clipboard-write"])
        pg = c.new_page(); pg.fehler = []; pg.hoch = []; pg.on("pageerror", lambda f: pg.fehler.append(str(f))); pg.clock.install(time=zeit)
        pg.add_init_script("if(!localStorage.getItem('vorsaetze.daten'))localStorage.setItem('vorsaetze.daten',%s)" % json.dumps(json.dumps(daten)))
        def srv3(r):
            q = r.request
            if q.method == "OPTIONS": return r.fulfill(status=200, headers=kopf)
            if "/token" in q.url: return r.fulfill(json={"access_token":"a.b.c","token_type":"bearer","expires_in":3600,"expires_at":1801170000,"refresh_token":"r","user":{"id":ich,"email":"test@example.com","aud":"authenticated"}}, headers=kopf)
            if "challenge_stand" in q.url: return r.fulfill(json=reihen, headers=kopf)
            if "health_link_neu" in q.url: return r.fulfill(json="ab"*32, headers=kopf)
            if q.method == "POST" and "vorsaetze_daten" in q.url: pg.hoch.append(json.loads(q.post_data))
            return r.fulfill(json=[], headers=kopf) if q.method == "GET" else r.fulfill(status=201, headers=kopf)
        pg.route("https://*.supabase.co/**", srv3); pg.goto(URL)
        pg.click("#zahnrad"); pg.fill("#mail", "test@example.com"); pg.fill("#pw", "test"); pg.click("button >> text=Anmelden"); pg.wait_for_selector("text=Synchron"); pg.wait_for_timeout(300); pg.click("text=Zurück")
        return pg
    reihe = {"challenge":"ch-abc123","user_id":"u2","person":"Mitspieler","ziel_name":"Schritte","ziel":300000,"einheit":"Schritte","start":"2027-01-01","ende":"2027-01-31","icon":"Schuh","farbe":"#f49a86","geschafft":61200}
    pg = konto("2027-01-07T21:00:00", d, []); pg.click(".ziel-info >> text=Schritte"); pg.click("text=Challenge starten"); pg.fill("#person", "Testname"); pg.click("dialog >> text='Starten'")
    pg.wait_for_selector("text=Wartet auf Mitspieler"); pg.clock.run_for(3000); pg.wait_for_timeout(300)
    zz = pg.hoch[-1]["daten"]["ziele"]["s"]; pruefe("Challenge gestartet und hochgeladen", zz["challenge"].startswith("ch-") and zz["person"] == "Testname")
    pg.click("text=Einrichten"); pg.click("text=Link erstellen"); pg.wait_for_selector("#link"); pruefe("Health-Link vollständig", pg.input_value("#link").endswith("/functions/v1/schritte?k=" + "ab"*32))
    pg.click("text=Link kopieren"); pruefe("Link landet in der Zwischenablage", pg.evaluate("navigator.clipboard.readText()").endswith("ab"*32))
    pg.screenshot(path=os.path.join(OUT, "20-health.png")); pg.evaluate("document.querySelector('.blatt-inhalt').scrollTop=420"); bild(pg, "21-health2"); pruefe("Keine Fehler (9a)", not pg.fehler)
    d2 = json.loads(json.dumps(d)); d2["ziele"]["s"].update(challenge="ch-abc123", person="Testname")
    pg = konto("2027-01-07T21:00:00", d2, [reihe]); pruefe("Heute zeigt den Abstand", pg.is_visible("text=Mitspieler führt mit 7.650")); bild(pg, "18-challenge-heute")
    pg.click(".ziel-info >> text=Schritte"); bild(pg, "19-challenge-detail"); pruefe("Keine Einladung an sich selbst", not pg.is_visible("text=fordert dich heraus"))
    pg = konto("2026-12-31T15:00:00", {"ziele":{},"eintraege":{}}, [dict(reihe, geschafft=0)]); pruefe("Einladung im leeren Konto", pg.is_visible("text=Mitspieler fordert dich heraus")); bild(pg, "22-einladung")
    pg.click("text='Mitmachen'"); pg.fill("#person", "Zweite"); pg.click("dialog >> text=Bin dabei"); pg.wait_for_selector("text=Startet bald"); pg.clock.run_for(3000); pg.wait_for_timeout(300)
    zz = list(pg.hoch[-1]["daten"]["ziele"].values())[0]; pruefe("Mitmachen legt dasselbe Ziel an", (zz["challenge"], zz["ziel"], zz["ende"], zz["person"]) == ("ch-abc123", 300000, "2027-01-31", "Zweite") and not pg.is_visible("text=fordert dich heraus"))
    pg = konto("2027-01-07T21:00:00", d, [reihe]); pg.click("text='Mitmachen'"); pg.fill("#person", "Dritte"); pg.click("dialog >> text=Bin dabei"); pg.wait_for_selector("text=führt mit 7.650")
    pruefe("Vorhandenes Ziel wird übernommen", pg.locator(".ziel-name >> text='Schritte'").count() == 1); pruefe("Keine Fehler (9b)", not pg.fehler)

    # 6. Offline-Start über den Service Worker, fremder Speicher bleibt
    c = b.new_context(); pg = c.new_page(); pg.goto(URL); pg.evaluate("caches.open('essensplan-v98')")
    pg.evaluate("navigator.serviceWorker.ready"); pg.wait_for_timeout(800); c.set_offline(True); pg.reload()
    pruefe("Startet offline", pg.is_visible("text=Was nimmst du dir vor?"))
    pruefe("MealMap-Speicher unangetastet", pg.evaluate("caches.has('essensplan-v98')"))
    b.close()
print(f"{sum(erg)} von {len(erg)} ok"); sys.exit(0 if all(erg) else 1)
