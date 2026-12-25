import { defineConfig } from "vite-plus";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: `${process.env.PAGES_BASE_PATH ?? ""}/`,
  plugins: [react(), tailwindcss()],
  fmt: {},
  lint: { options: { typeAware: true, typeCheck: true } },
});
