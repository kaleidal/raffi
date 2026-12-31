import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "raffi",
    compatibilityDate: "2026-05-10",
    compatibilityFlags: ["nodejs_compat"],
    assets: { notFoundHandling: "single-page-application" },
    domains: ["raffi.al"],
    observability: { enabled: true },
  },
});
