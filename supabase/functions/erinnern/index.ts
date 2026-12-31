// Verschickt fällige Erinnerungen. Wird jede Minute vom Zeitplan der Datenbank gerufen;
// die App selbst ruft die Funktion nur für die Testmitteilung.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import "./logik.js"; // dieselbe Rechenlogik wie in der App
// deno-lint-ignore no-explicit-any
const L = (globalThis as any).Logik;

const KOPF = {
  "access-control-allow-origin": "https://donkeulehh.github.io",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};
const antwort = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...KOPF, "content-type": "application/json" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

async function intern(name: string): Promise<string | null> {
  const a = await db.from("app_intern").select("wert").eq("name", name).maybeSingle();
  if (a.error) throw a.error;
  return a.data?.wert ?? null;
}
// Das Schlüsselpaar für die Mitteilungen entsteht beim ersten Aufruf und verlässt den Server nie.
async function schluessel() {
  let s = await intern("vapid");
  if (!s) {
    const neu = await db.from("app_intern").upsert({ name: "vapid", wert: JSON.stringify(webpush.generateVAPIDKeys()) }, { onConflict: "name", ignoreDuplicates: true });
    if (neu.error) throw neu.error;
    s = await intern("vapid");
  }
  const k = JSON.parse(s!);
  webpush.setVapidDetails("https://donkeulehh.github.io/vorsaetze/", k.publicKey, k.privateKey);
}
type Abo = { endpoint: string; p256dh: string; auth: string; user_id: string; zeitzone: string };
async function senden(a: Abo, inhalt: unknown): Promise<number> {
  try {
    const r = await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(inhalt), { TTL: 3600, urgency: "high", timeout: 10000 });
    return r.statusCode;
  } catch (f) {
    const code = (f as { statusCode?: number }).statusCode ?? 0;
    console.error("Mitteilung nicht zugestellt", code);
    if (code === 404 || code === 410) await db.from("push_abos").delete().eq("endpoint", a.endpoint);
    return code;
  }
}
function ortszeit(jetzt: Date, zone: string) {
  const teile = (z: string) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: z, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(jetzt).map((t) => [t.type, t.value]));
  let t; try { t = teile(zone); } catch { t = teile("Europe/Berlin"); }
  return { tag: `${t.year}-${t.month}-${t.day}`, zeit: `${t.hour}:${t.minute}` };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: KOPF });
  try {
    const kennwort = req.headers.get("x-zeitplan");
    if (kennwort) {
      if (kennwort !== await intern("zeitplan")) return antwort({ fehler: "nicht erlaubt" }, 401);
      await schluessel();
      const abos = await db.from("push_abos").select("*");
      if (abos.error) throw abos.error;
      if (!abos.data.length) return antwort({ handys: 0, gesendet: 0 });
      const staende = await db.from("vorsaetze_daten").select("user_id, daten").in("user_id", [...new Set(abos.data.map((a: Abo) => a.user_id))]);
      if (staende.error) throw staende.error;
      let gesendet = 0;
      for (const a of abos.data as Abo[]) {
        const daten = staende.data.find((s) => s.user_id === a.user_id)?.daten;
        if (!daten?.ziele) continue;
        const { tag, zeit } = ortszeit(new Date(), a.zeitzone);
        for (const e of L.faelligeErinnerungen(daten, tag, zeit)) {
          // Erst eintragen, dann senden: So kommt auch bei überlappenden Aufrufen nichts doppelt.
          const zeile = { endpoint: a.endpoint, ziel_id: e.id, tag, uhrzeit: e.uhrzeit };
          const neu = await db.from("erinnerung_gesendet").insert(zeile);
          if (neu.error) { if (neu.error.code !== "23505") console.error(neu.error.message); continue; }
          const code = await senden(a, { titel: e.titel, text: e.text, marke: e.id });
          if (code >= 200 && code < 300) gesendet++;
          else if (code === 404 || code === 410) break;
          else await db.from("erinnerung_gesendet").delete().match(zeile); // nächste Minute noch mal
        }
      }
      return antwort({ handys: abos.data.length, gesendet });
    }
    // Testmitteilung an die eigenen Handys
    const wer = await db.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""));
    if (wer.error || !wer.data.user) return antwort({ fehler: "nicht angemeldet" }, 401);
    await schluessel();
    const abos = await db.from("push_abos").select("*").eq("user_id", wer.data.user.id);
    if (abos.error) throw abos.error;
    let gesendet = 0;
    for (const a of abos.data as Abo[]) { const c = await senden(a, { titel: "Vorsätze", text: "Klappt! So melden sich deine Erinnerungen.", marke: "test" }); if (c >= 200 && c < 300) gesendet++; }
    return antwort({ handys: abos.data.length, gesendet });
  } catch (f) {
    console.error(f instanceof Error ? f.message : JSON.stringify(f));
    return antwort({ fehler: "Serverfehler" }, 500);
  }
});
