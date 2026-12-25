export const games = [
  { name: "原神", id: "hk4e", level: "冒险等阶", menu: "派蒙菜单" },
  {
    name: "崩坏：星穹铁道",
    id: "hkrpg",
    level: "开拓等级",
    menu: "游戏内的手机菜单",
  },
  { name: "绝区零", id: "nap", level: "绳网等级", menu: "个人主页" },
  { name: "崩坏3", id: "bh3", level: "舰长等级", menu: "舰长信息页" },
] as const;

export type Game = (typeof games)[number];

export type Region = { region: string; region_name: string };

// Static Pages builds have no /api/regions. Match the list in docs/mihoyo-uid-login.md.
const regions: Record<string, [string, string][]> = {
  hk4e_cn: [
    ["cn_gf01", "天空岛"],
    ["cn_qd01", "世界树"],
  ],
  hkrpg_cn: [
    ["prod_gf_cn", "星穹列车"],
    ["prod_qd_cn", "无名客"],
  ],
  nap_cn: [["prod_gf_cn", "新艾利都"]],
  bh3_cn: [
    ["ios01", "ios国服"],
    ["android01", "安卓国服"],
  ],
  hk4e_global: [
    ["os_usa", "America"],
    ["os_asia", "Asia"],
    ["os_euro", "Europe"],
    ["os_cht", "TW,HK,MO"],
  ],
  hkrpg_global: [
    ["prod_official_usa", "America Server"],
    ["prod_official_eur", "Europe Server"],
    ["prod_official_asia", "Asia Server"],
    ["prod_official_cht", "TW, HK, MO Server"],
  ],
  nap_global: [
    ["prod_gf_eu", "Europe"],
    ["prod_gf_sg", "TW,HK,MO"],
    ["prod_gf_us", "America"],
    ["prod_gf_jp", "Asia"],
  ],
  bh3_global: [["pp02", "pp02"]],
};

export function bundledRegions(gameBiz: string): Region[] {
  return regions[gameBiz].map(([region, region_name]) => ({ region, region_name }));
}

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
