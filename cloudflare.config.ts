import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "morse",
    compatibilityDate: "2026-12-01",
    assets: { notFoundHandling: "single-page-application" },
    domains: ["morse.tkalve.dev"],
  },
});
