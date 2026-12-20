# Email helper

Sends the "Email me an example" message on the website. It runs on Cloudflare Workers so the Brevo key stays private.

**Limits:** fixed wording marked as a demo, a human check, one email a day per inbox, three a day per visitor and about 50 a day in total. Addresses are stored only as a keyed hash, for one day.

## Set up
1. In Brevo, create a separate restricted API key with only **Transactional email: All**.
2. In Cloudflare, add a **Turnstile** widget for `souvik-bose17.github.io`.
3. Create a Worker and paste in `worker.js`.
4. Create a KV namespace and bind it to the Worker as `LIMITS`.
5. Add the secrets `BREVO_API_KEY` and `TURNSTILE_SECRET`, and the text variable `BREVO_SENDER`.
6. Put the Worker's address and the Turnstile **site key** in `docs/config.js`. Both are public.

If Brevo blocks unknown IP addresses, it will refuse the helper, because Cloudflare's addresses change.

Counters can lag for up to a minute between locations, so the total is approximate.
