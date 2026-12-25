import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { createLoginTickets } from "./login-tickets.mjs";

const state = "a".repeat(32);
const base = "https://example.org/YumeBot/";

test("reject failed checks and malformed results", async () => {
  const { finish } = createLoginTickets(base);
  for (const response of [
    Response.json({ retcode: -1006 }), Response.json({ retcode: "0" }),
    Response.json({ retcode: 0 }, { status: 502 }), new Response("bad"),
  ]) assert.equal(await finish(state, response), null);
});

test("success yields only a short-lived, single-use, request-bound ticket", async (t) => {
  let time = 0;
  const { finish, redeem } = createLoginTickets(base, () => time);
  const server = createServer(redeem);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const issue = async () => {
    const result = await finish(state, Response.json({ retcode: 0, data: { nickname: "ignored" } },
      { headers: { "Set-Cookie": "discard=ignored" } }));
    assert.equal(result.origin + result.pathname, base);
    assert.equal(result.search, "?state=" + state);
    assert.match(result.hash, /^#ticket=[a-f0-9]{32}$/);
    return result.hash.slice(8);
  };
  const post = async (ticket, request = state) => (await fetch(
    "http://127.0.0.1:" + server.address().port, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: request, ticket }),
    })).status;
  const first = await issue();
  const next = await issue();
  assert.equal(await post(first), 403);
  assert.equal(await post(next, "b".repeat(32)), 403);
  assert.deepEqual((await Promise.all([post(next), post(next)])).sort(), [204, 403]);
  const expired = await issue();
  time += 60_000;
  assert.equal(await post(expired), 403);
});
