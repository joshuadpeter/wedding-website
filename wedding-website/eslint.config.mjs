import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // Next 16's preset makes this an error, but it flags several valid,
      // pre-existing patterns here — hydration-safe client-random content and
      // toast flags that auto-clear (setState inside an effect that reacts to a
      // prop / server-action result). Keep it visible as a warning rather than
      // failing CI on intentional usage.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
