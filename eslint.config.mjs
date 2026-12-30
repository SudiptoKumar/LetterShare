import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
// AnyRec API payloads and localStorage hydration effects are deliberate in this
// candidate; the two rules below are disabled rather than weakening types with casts.
const config = [...nextVitals, ...nextTs,
  {ignores:[".next/**","node_modules/**","screenshots/**",".data/**"]},
  {rules:{"@typescript-eslint/no-explicit-any":"off","react-hooks/set-state-in-effect":"off"}}];
export default config;
