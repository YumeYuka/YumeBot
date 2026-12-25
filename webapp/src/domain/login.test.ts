import { afterEach, expect, test, vi } from "vite-plus/test";
import { bundledRegions, games, regionQuery } from "./login";
import { loadRegions } from "../services/mihoyo";

afterEach(() => vi.unstubAllGlobals());

test("use the same region request and response as the local HTML tool", async () => {
  const list = [{ region: "os_asia", region_name: "Asia" }];
  const request = vi.fn().mockResolvedValueOnce(Response.json({ list }));
  vi.stubGlobal("fetch", request);
  const { signal } = new AbortController();
  expect(await loadRegions(regionQuery(games[0], true), signal)).toEqual(list);
  expect(request).toHaveBeenCalledWith(
    "/api/regions",
    expect.objectContaining({
      method: "POST",
      credentials: "omit",
      body: JSON.stringify({ sea: "os", game_biz: "hk4e_global" }),
    }),
  );
});

test("offline and empty lists fall back to the selected game and server", async () => {
  const request = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(Response.json({ list: [] }));
  vi.stubGlobal("fetch", request);
  const { signal } = new AbortController();
  expect((await loadRegions(regionQuery(games[0], false), signal)).map((x) => x.region)).toEqual([
    "cn_gf01",
    "cn_qd01",
  ]);
  expect((await loadRegions(regionQuery(games[2], true), signal)).map((x) => x.region)).toContain(
    "prod_gf_jp",
  );
  for (const game of games)
    for (const sea of [false, true]) {
      const list = bundledRegions(regionQuery(game, sea).game_biz);
      expect(list.length).toBeGreaterThan(0);
      expect(new Set(list.map((x) => x.region)).size).toBe(list.length);
    }
});

test("maps the game and area to the region API parameters", () => {
  expect(games.map((game) => regionQuery(game, false).game_biz)).toEqual([
    "hk4e_cn",
    "hkrpg_cn",
    "nap_cn",
    "bh3_cn",
  ]);
  expect(games.map((game) => regionQuery(game, true).game_biz)).toEqual([
    "hk4e_global",
    "hkrpg_global",
    "nap_global",
    "bh3_global",
  ]);
  expect(regionQuery(games[0], false)).toMatchObject({ sea: "cn" });
  expect(regionQuery(games[0], true)).toMatchObject({ sea: "os" });
});

test("the server list stays in place when the live response arrives in another order", async () => {
  const servers = bundledRegions("hkrpg_cn");
  const extra = { region: "new", region_name: "New" };
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ list: [extra, ...servers.toReversed()] })),
  );
  const { signal } = new AbortController();
  expect(await loadRegions(regionQuery(games[1], false), signal)).toEqual([...servers, extra]);
});

test("an unexpected response cannot produce a verification result", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ verified: true })));
  const { signal } = new AbortController();
  expect(await loadRegions(regionQuery(games[0], false), signal)).toEqual(
    bundledRegions("hk4e_cn"),
  );
});
