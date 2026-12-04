import { defineUserConfig } from "vuepress";
import theme from "./config/theme.js";
import plugins from "./config/plugins/index.js";
import { viteBundler } from "@vuepress/bundler-vite";
import { ViteImageOptimizer } from "vite-plugin-image-optimizer";

export default defineUserConfig({
  base: "/",
  title: "帅比网",
  dest: "dist",
  lang: "zh-CN",
  theme,
  shouldPrefetch: false,
  shouldPreload: false,
  plugins,
  bundler: viteBundler({
    viteOptions: {
      plugins: [
        ViteImageOptimizer({
          includePublic: true,
          logStats: true,
          cache: true,
          cacheLocation: "node_modules/.cache/image-optimizer",
        }),
      ],
    },
  }),
});
