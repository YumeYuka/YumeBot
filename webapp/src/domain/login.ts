export const games = [
  { name: "原神", id: "hk4e", level: "冒险等阶" },
  { name: "崩坏：星穹铁道", id: "hkrpg", level: "开拓等级" },
  { name: "绝区零", id: "nap", level: "绳网等级" },
  { name: "崩坏3", id: "bh3", level: "舰长等级" },
] as const;

export type Game = (typeof games)[number];

export function loginOptions(game: Game, isSea: boolean) {
  return {
    gameBiz: game.id + (isSea ? "_global" : "_cn"),
    host: { cn: "mihoyo", sea: "hoyoverse" },
    lang: isSea ? "en-us" : "zh-cn",
    isSea,
    environment: "production",
  };
}

export function completionEvent() {
  return {
    schemaVersion: 1,
    event: "mihoyo_uid_verified",
    verifiedAt: new Date().toISOString(),
  } as const;
}
