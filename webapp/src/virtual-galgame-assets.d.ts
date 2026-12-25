declare module "virtual:galgame-assets" {
  interface GalgameAssetRecord {
    game: string;
    character: string;
    imageSrc: string;
  }

  const assets: readonly GalgameAssetRecord[];
  export default assets;
}
