/* PayResolve email helper. Runs on Cloudflare Workers, so the Brevo key never reaches the website.
   It can only send one fixed, clearly marked demo email.

   Settings (Worker > Settings):
     Secrets:    BREVO_API_KEY, TURNSTILE_SECRET
     Text:       BREVO_SENDER
     KV binding: LIMITS   (counters that delete themselves after a day) */
const SITE = "https://souvik-bose17.github.io";
const PAGE = SITE + "/payresolve/";
const DAY = 86400, PER_VISITOR = 3, PER_DAY = 50;

const reply = (status, message) => new Response(JSON.stringify({ ok: status === 200, message }), {
  status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": SITE, "Vary": "Origin", "Cache-Control": "no-store" } });

/* name+tag@gmail.com and n.ame@gmail.com reach the same inbox, so they share one limit. */
function inbox(email) {
  let [name, host] = email.split("@");
  name = name.split("+")[0];
  if (host === "googlemail.com") host = "gmail.com";
  if (host === "gmail.com") name = name.replaceAll(".", "");
  return name + "@" + host;
}

/* Addresses are stored only as a keyed hash, which can't be turned back into an address. */
async function hash(text, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text)))].map(b => b.toString(16).padStart(2, "0")).join("");
}

function demoEmail(now = Date.now()) {
  const due = new Date(now + 4 * DAY * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  return {
    subject: `[Demo] Your ₹450 will be returned by ${due}`,
    textContent: `THIS IS A DEMO. No payment was made and no money left your account.

Someone asked for this example at ${PAGE}
If it wasn't you, please ignore it. You won't be added to any list.

Here is what a customer would receive after a failed payment:

----------------------------------------
Your payment of ₹450 failed after the money left your account. It should be back by ${due}.

Your reference is PR-DEMO.
----------------------------------------

PayResolve is a portfolio project by Souvik Bose. It isn't a bank or a payment company, and it will never ask for your PIN, OTP or card details.` };
}

export default {
  async fetch(request, env) {
    if (request.headers.get("Origin") !== SITE) return reply(403, "This address only works from the PayResolve website.");
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" } });
    if (request.method !== "POST") return reply(405, "Not allowed.");
    if (!env.BREVO_API_KEY || !env.TURNSTILE_SECRET || !env.BREVO_SENDER || !env.LIMITS) return reply(503, "The demo email isn't set up yet.");

    let data;
    try {
      const body = await request.text();
      if (body.length > 4000) return reply(413, "That request is too large.");
      data = JSON.parse(body);
    } catch { return reply(400, "That request couldn't be read."); }
    const email = typeof data?.email === "string" ? data.email.trim().toLowerCase() : "";
    if (email.length > 254 || !/^[^\s@,;<>"()[\]\\]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email)) return reply(400, "Enter a valid email address.");
    if (typeof data.token !== "string" || !data.token) return reply(400, "Please complete the human check.");

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    try {
      const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST", body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: data.token, remoteip: ip }) });
      const result = await check.json();
      if (!result.success || result.hostname !== new URL(SITE).hostname) return reply(403, "The human check didn't pass. Please try again.");
    } catch { return reply(502, "The human check isn't responding. Please try again later."); }

    const today = new Date().toISOString().slice(0, 10);
    const keys = { address: "a:" + await hash(inbox(email), env.BREVO_API_KEY), visitor: "v:" + await hash(ip + today, env.BREVO_API_KEY), total: "t:" + today };
    const [used, visits, total] = await Promise.all([env.LIMITS.get(keys.address), env.LIMITS.get(keys.visitor), env.LIMITS.get(keys.total)]);
    if (used) return reply(429, "This address has already had a demo email today.");
    if (+visits >= PER_VISITOR || +total >= PER_DAY) return reply(429, "The demo email limit for today has been reached. Please try tomorrow.");
    const put = (key, value) => env.LIMITS.put(key, String(value), { expirationTtl: DAY });
    await Promise.all([put(keys.address, 1), put(keys.visitor, +visits + 1), put(keys.total, +total + 1)]);

    let sent = false;
    try {
      const r = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST", headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ sender: { name: "PayResolve demo", email: env.BREVO_SENDER }, to: [{ email }], ...demoEmail() }) });
      sent = r.ok;
      if (!sent) console.log("Brevo refused the email. Status:", r.status); // Never log the address or the key.
    } catch { console.log("Brevo didn't respond."); }
    if (!sent) { await env.LIMITS.delete(keys.address); return reply(502, "The email couldn't be sent. Please try again later."); }
    return reply(200, "Sent. Check your inbox and spam folder in a minute.");
  },
};
