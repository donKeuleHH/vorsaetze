// Nimmt die Schritte vom iPhone-Kurzbefehl an. Der geheime Schlüssel steckt im Link (?k=…).
import { createClient } from "npm:@supabase/supabase-js@2";
import "./lesen.js";
// deno-lint-ignore no-explicit-any
const { lesen } = (globalThis as any).Lesen;
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const text = (t: string, status = 200) => new Response(t, { status, headers: { "content-type": "text/plain; charset=utf-8" } });
const zahl = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ".");

Deno.serve(async (req) => {
  try {
    const k = new URL(req.url).searchParams.get("k") ?? "";
    if (!/^[0-9a-f]{64}$/.test(k)) return text("Der Link ist nicht vollständig. Kopier ihn noch mal aus der App.");
    if (req.method !== "POST") return text("Stell im Kurzbefehl die Methode auf POST.");
    const roh = await req.text();
    if (roh.length > 20000) return text("Zu viele Daten.", 413);
    // deno-lint-ignore no-explicit-any
    let d: any = {};
    try { d = JSON.parse(roh); } catch { return text("Stell im Kurzbefehl den Anfragetext auf JSON."); }
    const g = lesen(d?.tage, d?.werte), n = Object.keys(g.werte).length;
    if (!g.tage && !g.zahlen) return text("Keine Schritte bekommen. War das iPhone gesperrt oder fehlt der Zugriff auf Health?");
    if (!n) return text(`Das konnte ich nicht lesen (${g.tage} Tage, ${g.zahlen} Werte). Prüf die Felder „tage“ und „werte“.`);
    const a = await db.rpc("schritte_eintragen", { p_token: k, p_werte: g.werte });
    if (a.error) throw a.error;
    if (a.data.fehler === "link") return text("Dieser Link gilt nicht mehr. Kopier den neuen aus der App.");
    if (a.data.fehler) return text("Das Schritte-Ziel gibt es nicht mehr.");
    const heute = g.werte[a.data.heute], teil = heute ? `Heute ${zahl(heute)} Schritte. ` : "";
    if (a.data.heute < a.data.start) return text(`${teil}Verbindung klappt! Gezählt wird ab ${a.data.start.split("-").reverse().join(".")}.`);
    return text(`${teil}${a.data.rest > 0 ? `Noch ${zahl(a.data.rest)} bis zum Ziel.` : "Gesamtziel geschafft!"}`);
  } catch (f) {
    console.error(f instanceof Error ? f.message : JSON.stringify(f));
    return text("Serverfehler, versuch es später noch mal.", 500);
  }
});
