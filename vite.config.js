import { defineConfig } from "vite";
import { makeThemeModule } from "./scripts/vite-plugin-v-scroll-theme.js";

export default defineConfig({
  base: "/v-scroll/",
  plugins: [
    makeThemeModule({
      input: "src/themes/default/v-scroll.css",
      output: "public/themes/default/v-scroll.js",
    }),
  ],
});
