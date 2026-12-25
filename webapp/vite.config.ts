import { defineConfig } from "vite-plus";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: `${process.env.PAGES_BASE_PATH ?? ""}/`,
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "^/api/regions$": "http://127.0.0.1:8791",
    },
  },
  fmt: {},
  lint: { options: { typeAware: true, typeCheck: true } },
});
