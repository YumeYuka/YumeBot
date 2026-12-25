import scannedAssets from "virtual:galgame-assets";

export type GalgameQuestionType = "company" | "character" | "work";

export interface GalgameAsset {
  game: string;
  character: string;
  company?: string;
  imageSrc: string;
}

interface GameMetadata {
  title: string;
  company: string;
}

const GAME_METADATA: Readonly<Record<string, GameMetadata>> = {
  "9-nine- ARTEISIA": { title: "as:9-nine- ARTEISIA", company: "ぱれっと" },
  "9-nine-九次九日九重色": {
    title: "9-nine-ここのつここのかここのいろ",
    company: "ぱれっと",
  },
  "9-nine-春色春恋春熙风": {
    title: "9-nine-はるいろはるこいはるのかぜ",
    company: "ぱれっと",
  },
  "9-nine-雪色雪花雪之痕": {
    title: "9-nine-ゆきいろゆきはなゆきのあと",
    company: "ぱれっと",
  },
  "9-nine-天色天歌天籁音": {
    title: "9-nine-そらいろそらうたそらのおと",
    company: "ぱれっと",
  },
  anemoi: { title: "anemoi", company: "Key" },
  "ATRI -My Dear Moments-": {
    title: "ATRI -My Dear Moments-",
    company: "Frontwing / 枕",
  },
  "LimeLight Lemonade Jam": {
    title: "ライムライト・レモネードジャム",
    company: "ゆずソフト",
  },
  "Riddle Joker": { title: "RIDDLE JOKER", company: "ゆずソフト" },
  サノバウィッチ: { title: "サノバウィッチ", company: "ゆずソフト" },
  夏日口袋: { title: "Summer Pockets", company: "Key" },
  喫茶ステラと死神の蝶: {
    title: "喫茶ステラと死神の蝶",
    company: "ゆずソフト",
  },
  千恋万花: { title: "千恋＊万花", company: "ゆずソフト" },
  天津罪: { title: "アマツツミ", company: "パープルソフトウェア" },
  不败世界与终焉之花: {
    title: "枯れない世界と終わる花",
    company: "Sweet & Tea",
  },
  "恋×シンアイ彼女": { title: "恋×シンアイ彼女", company: "Us:track" },
  樱之刻: { title: "サクラノ刻－櫻の森の下を歩む－", company: "枕" },
  樱之诗: { title: "サクラノ詩－櫻の森の上を舞う－", company: "枕" },
  "爱上火车-Pure Station-": { title: "まいてつ -pure station-", company: "Lose" },
  苍之彼方的四重奏: { title: "蒼の彼方のフォーリズム", company: "sprite" },
  "龙姬混~日子": { title: "竜姫ぐーたらいふ", company: "ワールプール" },
};

export const galgameAssets: readonly GalgameAsset[] = scannedAssets.map((asset) => {
  const metadata = GAME_METADATA[asset.game];
  return {
    ...asset,
    imageSrc: import.meta.env.BASE_URL + asset.imageSrc,
    game: metadata?.title ?? asset.game,
    company: metadata?.company,
  };
});
