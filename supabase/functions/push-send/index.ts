// Delivers push_outbox (0120_push_for_every_app.sql): every handoff that
// waits on someone, to that person's phone.
//
// Driven by a Supabase Database Webhook on push_outbox INSERT (see
// ../README.md). Each call does not trust the request body beyond "there
// is something to send": it sweeps every unsent row of the last day,
// oldest first, so a push missed by one call goes out with the next.
// Rows are claimed first (ow_push_claim), so two calls at once never send
// the same push twice; a row remembers the phones that already have it
// (delivered), so a retry reaches only the ones that missed.
//
// Who a row is for is the database's answer (ow_push_recipients): one
// login, everyone whose role holds a task, or everyone with a role --
// never the login that made the write. The phones are push_subscriptions
// rows with an FCM token, for that shop and those logins.
//
// Delivery is native FCM, exactly as notify-worker sends it
// (FIREBASE_SERVICE_ACCOUNT_JSON). The data block carries the kind and
// what it is about ({kind, table, id}) so the app can open on it.
//
// A row with actions (0184 ow_push_actions: the one safe answer) goes to a
// phone whose app can draw the button (push_subscriptions.app_build >= 3,
// written only by a shell with DecideBridge: the Manager APK of handover §6
// N-1, src/core/supabase/push.ts) as a data-only message: no
// notification block, so the app's own DecideMessagingService draws it with
// its button. title, body, outboxId and actions (JSON) ride in the data.
// Every other row, and every older phone, gets the plain push as before.
//
// A row with to_supplier (0199) is for one supplier, who is no login of
// ours: it goes to supplier_push_subscriptions, a browser by Web Push
// (VAPID, agent-nudge's keys and code) or the phone app by FCM. Only named
// fields are sent, never the row's ref as it stands.
//
// A row whose ref names an agent (agentId: 0194, 0197, 0214) is for that
// agent: their phones are agent_push_subscriptions, and the Agent app opens
// on "order:<id>" (agent.html routePush). A quiet one is theirs to read in
// the app, not to be buzzed about.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FIREBASE_SERVICE_ACCOUNT_JSON = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
// Deployed verify_jwt=false, because a Database Webhook cannot present a
// Supabase JWT. Set PUSH_SEND_SECRET and the same value in the webhook's
// x-webhook-secret header. The body is never trusted either way: the
// function only sends what is already in the outbox.
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") || "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") || "";
// The live secret is a bare email address; web-push takes only a mailto: or an https: address.
const vapidSubject = (Deno.env.get("VAPID_SUBJECT") || "owner@omni-ware.app").trim();
const VAPID_SUBJECT = /^(mailto|https):/i.test(vapidSubject) ? vapidSubject : `mailto:${vapidSubject}`;
const PUSH_SEND_SECRET = Deno.env.get("PUSH_SEND_SECRET");
const BATCH = 100;

let fsa: { project_id: string; client_email: string; private_key: string } | null = null;
if (FIREBASE_SERVICE_ACCOUNT_JSON) {
  try {
    fsa = JSON.parse(FIREBASE_SERVICE_ACCOUNT_JSON);
  } catch (e) {
    console.error("push-send: FIREBASE_SERVICE_ACCOUNT_JSON did not parse as JSON", e);
  }
}

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  try { webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY); }
  catch (e) { console.error("push-send: VAPID keys did not load", e); }
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/* ---------------- FCM, as notify-worker authenticates it ---------------- */
let cachedFcmToken: { accessToken: string; expiresAt: number } | null = null;

function base64UrlEncode(bytes: Uint8Array | string): string {
  const bin = typeof bytes === "string" ? bytes : String.fromCharCode(...bytes);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function getFcmAccessToken(sa: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedFcmToken && cachedFcmToken.expiresAt > now + 60) return cachedFcmToken.accessToken;
  const header = { alg: "RS256", typ: "JWT" };
  const claimSet = {
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  };
  const unsigned = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(claimSet))}`;
  const pkcs8 = sa.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/, "")
    .replace(/-----END PRIVATE KEY-----/, "")
    .replace(/\s/g, "");
  const keyBytes = Uint8Array.from(atob(pkcs8), (c) => c.charCodeAt(0));
  const cryptoKey = await crypto.subtle.importKey("pkcs8", keyBytes.buffer, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", cryptoKey, new TextEncoder().encode(unsigned));
  const jwt = `${unsigned}.${base64UrlEncode(new Uint8Array(sig))}`;
  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(`FCM auth failed: ${JSON.stringify(data)}`);
  cachedFcmToken = { accessToken: data.access_token, expiresAt: now + (data.expires_in || 3600) };
  return data.access_token;
}

type Row = {
  id: number; shop_id: string; kind: string; title: string; body: string; ref: Record<string, unknown> | null;
  tries: number; delivered: number[] | null; actions: { id: string; label: string }[] | null; to_supplier?: string | null;
};

/** The first build of an app that draws a push's answer button itself (handover §6 N-7). */
export const ACTIONS_BUILD = 3;

/** The FCM message for one phone: data-only with the answer for a new enough app, else the plain push. */
export function messageFor(row: Row, sub: { fcm_token: string; app_build?: number | null }, data: Record<string, string>) {
  const acts = Array.isArray(row.actions) ? row.actions.filter((a) => a && a.id && a.label) : [];
  if (acts.length && Number(sub.app_build || 0) >= ACTIONS_BUILD) {
    return {
      token: sub.fcm_token,
      data: { ...data, title: String(row.title), body: String(row.body), outboxId: String(row.id),
              actions: JSON.stringify(acts.map((a) => ({ id: String(a.id), label: String(a.label) }))) },
      android: { priority: "high" },
    };
  }
  return { token: sub.fcm_token, notification: { title: row.title, body: row.body }, data, android: { priority: "high" } };
}

/** What a supplier's phone is given (src/apps/supplier/shell/pushes.ts reads it): the kind, and what to open. */
export function supplierData(row: Row): Record<string, string> {
  const data: Record<string, string> = { kind: String(row.kind) };
  for (const k of ["ref", "id", "about"]) if (row.ref && row.ref[k] != null) data[k] = String(row.ref[k]);
  return data;
}

/** The agent a row is for, or "" when it is for the shop's own people. */
export const agentOf = (row: Row): string => (row.ref && row.ref.agentId != null ? String(row.ref.agentId) : "");

/** What an agent's phone is given (agent-sw.js and agent.html routePush read it): the kind, and where it opens. */
export function agentData(row: Row): Record<string, string> {
  const open = row.ref && row.ref.table === "saved_quotes" && row.ref.id != null ? `order:${row.ref.id}` : "today";
  return { kind: String(row.kind), open, url: `/agent.html?open=${encodeURIComponent(open)}`, tag: `${row.kind}:${row.id}` };
}

type OutsidePhone = { id: number; platform: string; endpoint: string | null; p256dh: string | null; auth_key: string | null; push_token: string | null; app_build?: number | null };

/* A supplier's row: every phone of theirs that does not have it. */
async function deliverSupplier(token: string, row: Row): Promise<{ delivered: number[]; errors: string[] }> {
  // Only phones on a session that still stands (0199).
  const { data: subs, error } = await admin.rpc("supplier_phones", { p_shop: row.shop_id, p_supplier: row.to_supplier });
  if (error) throw new Error(`supplier subscriptions: ${error.message}`);
  return await toPhones(token, row, (subs ?? []) as OutsidePhone[], supplierData(row), "supplier_push_subscriptions");
}

/* An agent's row, the same way. */
async function deliverAgent(token: string, row: Row): Promise<{ delivered: number[]; errors: string[] }> {
  if (row.ref && row.ref.quiet) return { delivered: (row.delivered ?? []).map(Number), errors: [] };
  const { data: subs, error } = await admin.from("agent_push_subscriptions")
    .select("id, platform, endpoint, p256dh, auth_key, push_token").eq("shop_id", row.shop_id).eq("agent_id", agentOf(row));
  if (error) throw new Error(`agent subscriptions: ${error.message}`);
  // An iPhone's token is Apple's, not FCM's: only agent-nudge speaks to APNs, and there is no iPhone app yet.
  return await toPhones(token, row, ((subs ?? []) as OutsidePhone[]).filter((s) => s.platform !== "ios"), agentData(row), "agent_push_subscriptions");
}

/* One row to the phones of someone who is not the shop's own: a browser by Web Push, a phone app by FCM. */
async function toPhones(token: string, row: Row, subs: OutsidePhone[], data: Record<string, string>, table: string): Promise<{ delivered: number[]; errors: string[] }> {
  const done = new Set<number>((row.delivered ?? []).map(Number));
  const errors: string[] = [];
  const drop = (id: number) => admin.from(table).delete().eq("id", id);
  await Promise.all(subs.filter((s) => !done.has(Number(s.id))).map(async (s) => {
    try {
      if (s.platform === "web") {
        // No key: this project sends no web push. Not an error to retry.
        if (!(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY)) return;
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth_key } },
          JSON.stringify({ title: row.title, body: row.body, ...data, ...(table === "supplier_push_subscriptions" ? { actions: row.actions || [] } : {}) }),
          { TTL: 6 * 3600 },
        );
        done.add(Number(s.id));
        return;
      }
      if (!token) { errors.push("no FCM sign-in"); return; }
      const resp = await fetch(`https://fcm.googleapis.com/v1/projects/${fsa!.project_id}/messages:send`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: messageFor(row, { fcm_token: String(s.push_token), app_build: s.app_build }, data) }),
      });
      if (resp.ok) { done.add(Number(s.id)); return; }
      const status = (await resp.json().catch(() => ({})))?.error?.status;
      if (status === "UNREGISTERED" || status === "NOT_FOUND" || resp.status === 404) { await drop(s.id); return; }
      errors.push(`${resp.status} ${status || ""}`.trim());
    } catch (e) {
      const code = (e as { statusCode?: number })?.statusCode;
      // A browser that has let go of its subscription is dropped too.
      if (code === 404 || code === 410) { await drop(s.id); return; }
      errors.push(code ? `web ${code}` : String((e as Error)?.message || e).slice(0, 80));
    }
  }));
  return { delivered: [...done], errors };
}

/* One outbox row to every phone it is for that does not have it yet.
   Returns the phones that have it now and the errors from the rest; a row
   with errors stays unsent and is tried again on a later call. */
async function deliver(token: string, row: Row): Promise<{ delivered: number[]; errors: string[] }> {
  const done = new Set<number>((row.delivered ?? []).map(Number));
  const { data: who, error: whoErr } = await admin.rpc("ow_push_recipients", { p_id: row.id });
  if (whoErr) throw new Error(`recipients: ${whoErr.message}`);
  const users = (who ?? []).map((r: { user_id: string }) => r.user_id).filter(Boolean);
  if (!users.length) return { delivered: [...done], errors: [] };

  // Before 0184 there is no app_build column: then every phone gets the plain push.
  const phones = (cols: string) => admin.from("push_subscriptions").select(cols)
    .eq("shop_id", row.shop_id).in("user_id", users).not("fcm_token", "is", null);
  let { data: subs, error: subErr } = await phones("id, fcm_token, app_build");
  if (subErr && /app_build/.test(subErr.message || "")) ({ data: subs, error: subErr } = await phones("id, fcm_token"));
  if (subErr) throw new Error(`subscriptions: ${subErr.message}`);
  const todo = (subs ?? []).filter((sub) => !done.has(Number(sub.id)));
  if (!todo.length) return { delivered: [...done], errors: [] };

  const data: Record<string, string> = { kind: String(row.kind) };
  if (row.ref && typeof row.ref === "object") {
    for (const [k, v] of Object.entries(row.ref)) if (v != null) data[k] = String(v);
  }
  // notify-worker's tap handler reads orderId; keep it for an order.
  if (data.table === "saved_quotes" && data.id) data.orderId = data.id;

  const errors: string[] = [];
  await Promise.all(todo.map(async (sub) => {
    // A phone whose send throws (the network) is an error like any other,
    // so the phones that did get it are still recorded.
    let resp: Response;
    try {
      resp = await fetch(`https://fcm.googleapis.com/v1/projects/${fsa!.project_id}/messages:send`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: messageFor(row, sub as { fcm_token: string; app_build?: number | null }, data) }),
      });
    } catch (e) {
      errors.push(String((e as Error)?.message || e).slice(0, 80));
      return;
    }
    if (resp.ok) { done.add(Number(sub.id)); return; }
    const errBody = await resp.json().catch(() => ({}));
    const fcmStatus = errBody?.error?.status;
    // A phone FCM has retired is dropped, not retried for ever.
    if (fcmStatus === "UNREGISTERED" || fcmStatus === "NOT_FOUND" || resp.status === 404) {
      await admin.from("push_subscriptions").delete().eq("id", sub.id);
      return;
    }
    errors.push(`${resp.status} ${fcmStatus || ""}`.trim());
  }));
  return { delivered: [...done], errors };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (PUSH_SEND_SECRET) {
    if ((req.headers.get("x-webhook-secret") || "") !== PUSH_SEND_SECRET) return json({ error: "Bad or missing webhook secret" }, 401);
  } else {
    console.warn("push-send: PUSH_SEND_SECRET is not set -- anyone can ask this function to send what is already in the outbox");
  }
  const web = !!(VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY);
  if (!fsa && !web) return json({ ok: true, skipped: "FIREBASE_SERVICE_ACCOUNT_JSON not configured" });

  const { data: rows, error } = await admin.rpc("ow_push_claim", { p_limit: BATCH });
  if (error) return json({ error: error.message, stage: "claim" }, 500);
  if (!rows?.length) return json({ ok: true, sent: 0 });

  let token = "";
  try {
    if (fsa) token = await getFcmAccessToken(fsa);
  } catch (e) {
    console.error("push-send: FCM auth failed", e);
    if (!web) return json({ error: "FCM auth failed" }, 500);
    // Web push does not need it: a supplier's browser still gets its own below.
  }

  const results = [];
  for (const row of rows as Row[]) {
    try {
      if (!token && !row.to_supplier && !agentOf(row)) {
        // Google did not let us in: the row stays claimed for its 2 minutes and is swept again, as before. With no
        // FCM set up at all it was never ours to claim: put back as it was.
        if (!fsa) await admin.from("push_outbox").update({ claimed_at: null, tries: Math.max(0, row.tries - 1) }).eq("id", row.id);
        continue;
      }
      const { delivered, errors } = row.to_supplier ? await deliverSupplier(token, row)
        : agentOf(row) ? await deliverAgent(token, row) : await deliver(token, row);
      const finished = !errors.length;
      await admin.from("push_outbox").update({
        delivered,
        // No sign-in to FCM: the next try waits out the claim, so a short failure does not use up all five.
        ...(finished || token ? { claimed_at: null } : {}),
        ...(finished ? { sent_at: new Date().toISOString(), sent_to: delivered.length, last_error: null }
                     : { last_error: `FCM refused: ${errors.join(", ")}`.slice(0, 300) }),
      }).eq("id", row.id);
      results.push({ id: row.id, sent: delivered.length, ...(finished ? {} : { errors }) });
    } catch (e) {
      const msg = String((e as Error)?.message || e).slice(0, 300);
      await admin.from("push_outbox").update({ claimed_at: null, last_error: msg }).eq("id", row.id);
      results.push({ id: row.id, error: msg });
    }
  }
  console.log("push-send: results", results);
  if (fsa && !token) return json({ error: "FCM auth failed", results }, 500);
  return json({ ok: true, rows: rows.length, results });
});
