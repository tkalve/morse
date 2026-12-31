import { defineConfig } from "oxlint";

export default defineConfig({
  plugins: ["react", "typescript", "jsx-a11y", "vitest"],

  categories: {
    correctness: "error",
    suspicious: "warn",
  },
  rules: {
    "eslint/no-unused-vars": "error",
    "react/react-in-jsx-scope": "off",
    "react/rules-of-hooks": "error",
    "react/exhaustive-deps": "warn",
  },
  ignorePatterns: ["dist", "src/routeTree.gen.ts"],
});
