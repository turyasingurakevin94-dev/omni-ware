// Opens the one-time sign-in link that invite-worker makes (`link: true`,
// docs/spec/04-screens-owner-data.md section 2). It is tapped in WhatsApp by
// somebody with no login yet, so it is reachable without a JWT
// (supabase/config.toml). It holds no key and reads no table: all it can do
// is pass a browser on to this project's own auth server, which checks the
// token, lets it in once, and sends it to one of our apps.
//
// Why it is needed: WhatsApp opens a link by itself to draw its preview,
// which would use a one-time link up before the person taps it.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
// The same addresses as invite-worker's.
const HOME = "https://omni-ware.vercel.app/";
const APP_URL: Record<string, string> = {
  staff: Deno.env.get("WORKER_APP_URL") || HOME + "worker.html",
  sales: Deno.env.get("ADMIN_APP_URL") || HOME,
  buyer: Deno.env.get("BUYER_APP_URL") || HOME + "buyer.html",
  store: Deno.env.get("STORE_APP_URL") || HOME + "store.html",
  manager: Deno.env.get("MANAGER_APP_URL") || HOME + "manager.html",
  accounts: Deno.env.get("ACCOUNTS_APP_URL") || HOME + "accounts.html",
  sourcing: Deno.env.get("SOURCING_APP_URL") || HOME + "sourcing.html",
};
const PREVIEW = /whatsapp|facebookexternalhit|facebot|telegrambot|twitterbot|slackbot|skypeuripreview|bot\b|crawler|spider|preview/i;

Deno.serve((req) => {
  const headers = { "cache-control": "no-store", "referrer-policy": "no-referrer", "x-robots-tag": "noindex", "content-type": "text/plain; charset=utf-8" };
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("GET only", { status: 405, headers });
  const at = new URL(req.url).searchParams;
  const token = at.get("t") || "", kind = at.get("k") || "", role = at.get("a") || "";
  const app = Object.hasOwn(APP_URL, role) ? APP_URL[role] : "";
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(token) || !["invite", "magiclink"].includes(kind) || !app) {
    return new Response("This link is not whole. Ask for a new one.", { status: 400, headers });
  }
  if (req.method === "HEAD" || PREVIEW.test(req.headers.get("user-agent") || "")) return new Response("Omni-Ware sign in", { status: 200, headers });
  const to = `${SUPABASE_URL}/auth/v1/verify?token=${encodeURIComponent(token)}&type=${kind}&redirect_to=${encodeURIComponent(app)}`;
  return new Response(null, { status: 302, headers: { ...headers, location: to } });
});
