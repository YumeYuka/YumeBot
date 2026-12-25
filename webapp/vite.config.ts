import { defineConfig } from "vite-plus";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: `${process.env.PAGES_BASE_PATH ?? ""}/`,
  plugins: [react()],
  fmt: {},
  lint: { options: { typeAware: true, typeCheck: true } },
});
