import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite-plus";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const VIRTUAL_GALGAME_ASSETS = "virtual:galgame-assets";
const RESOLVED_VIRTUAL_GALGAME_ASSETS = `\0${VIRTUAL_GALGAME_ASSETS}`;

function galgameAssetsPlugin(): Plugin {
  return {
    name: "galgame-assets",
    resolveId(id) {
      return id === VIRTUAL_GALGAME_ASSETS ? RESOLVED_VIRTUAL_GALGAME_ASSETS : undefined;
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_GALGAME_ASSETS) return undefined;

      const galDirectory = resolve(import.meta.dirname, "public", "Gal");
      const assets = readdirSync(galDirectory, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .flatMap((gameDirectory) =>
          readdirSync(resolve(galDirectory, gameDirectory.name), { withFileTypes: true })
            .filter((entry) => entry.isFile() && /\.(avif|jpe?g|png|webp)$/i.test(entry.name))
            .map((entry) => {
              const fileStem = entry.name.replace(/\.[^.]+$/, "");
              return {
                game: gameDirectory.name,
                character: fileStem.replace(/\d+$/, "").trim(),
                imageSrc: `Gal/${encodeURIComponent(gameDirectory.name)}/${encodeURIComponent(entry.name)}`,
              };
            }),
        );

      return `export default ${JSON.stringify(assets)};`;
    },
  };
}

export default defineConfig({
  base: `${process.env.PAGES_BASE_PATH ?? ""}/`,
  plugins: [galgameAssetsPlugin(), react(), tailwindcss()],
  fmt: {},
  lint: { options: { typeAware: true, typeCheck: true } },
});
