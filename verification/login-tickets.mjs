import { randomBytes } from "node:crypto";
import { performance } from "node:perf_hooks";

const validToken = (value) => typeof value === "string" && /^[a-f0-9]{32}$/.test(value);

// Install this in the trusted login service. There is deliberately no HTTP route for issuing tickets.
export function createLoginTickets(miniAppUrl, now = () => performance.now()) {
  const target = new URL(miniAppUrl);
  if (target.protocol !== "https:") throw new Error("Mini App URL must use HTTPS");
  const pending = new Map();

  async function finish(state, checkResponse) {
    if (!validToken(state) || !checkResponse.ok) return null;
    // Only a direct server response is accepted. Never read or forward Set-Cookie.
    const result = await checkResponse.json().catch(() => null);
    if (result?.retcode !== 0) return null;
    const ticket = randomBytes(16).toString("hex");
    const record = { ticket, expires: now() + 60_000 };
    pending.set(state, record);
    setTimeout(() => {
      if (pending.get(state) === record) pending.delete(state);
    }, 60_000).unref();

    const url = new URL(target);
    url.searchParams.set("state", state);
    url.hash = "ticket=" + ticket;
    return url;
  }

  // Mount on a private POST endpoint. A failed or repeated redemption never returns 204.
  async function redeem(req, res) {
    res.setHeader("Cache-Control", "no-store");
    const end = (status) => res.writeHead(status).end();
    if (req.method !== "POST" || req.headers["content-type"] !== "application/json") return end(400);
    try {
      let body = "";
      for await (const chunk of req) {
        if (body.length + chunk.length > 256) return end(413);
        body += chunk;
      }
      const { state, ticket } = JSON.parse(body);
      const record = pending.get(state);
      if (!record || record.expires <= now() || ticket !== record.ticket) return end(403);
      pending.delete(state);
      return end(204);
    } catch {
      return end(400);
    }
  }

  return { finish, redeem };
}
