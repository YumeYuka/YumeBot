import { afterEach, expect, test, vi } from "vite-plus/test";
import { completionEvent, games, loginOptions } from "./login";
import { regionsAvailable } from "../services/mihoyo";

afterEach(() => vi.unstubAllGlobals());

test("check public regions before showing the widget and handle unavailable origins", async () => {
  const request = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValueOnce(Response.json({ retcode: 0, data: { list: [] } }))
    .mockResolvedValueOnce(Response.json({ retcode: 0, data: { list: [{ region: "os_asia" }] } }));
  vi.stubGlobal("fetch", request);
  const { signal } = new AbortController();
  expect(await regionsAvailable(loginOptions(games[0], false), signal)).toBe(false);
  expect(await regionsAvailable(loginOptions(games[0], false), signal)).toBe(false);
  expect(await regionsAvailable(loginOptions(games[0], true), signal)).toBe(true);
  expect(request.mock.calls[0]?.[0].hostname).toBe("api-takumi.mihoyo.com");
  expect(request.mock.calls[2]?.[0].hostname).toBe("sg-act-public-api.hoyoverse.com");
});

test("maps each game to the selected server and login language", () => {
  expect(games.map((game) => loginOptions(game, false).gameBiz)).toEqual([
    "hk4e_cn",
    "hkrpg_cn",
    "nap_cn",
    "bh3_cn",
  ]);
  expect(games.map((game) => loginOptions(game, true).gameBiz)).toEqual([
    "hk4e_global",
    "hkrpg_global",
    "nap_global",
    "bh3_global",
  ]);
  expect(loginOptions(games[0], false)).toMatchObject({ isSea: false, lang: "zh-cn" });
  expect(loginOptions(games[0], true)).toMatchObject({ isSea: true, lang: "en-us" });
});

test("the Telegram completion event excludes identity and login data", () => {
  expect(completionEvent()).toEqual({
    schemaVersion: 1,
    event: "mihoyo_uid_verified",
    verifiedAt: expect.any(String),
  });
});
