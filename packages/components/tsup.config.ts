import { defineConfig } from "tsup";

// Dual ESM + CJS build with type declarations, mirroring ui-sdk's build.
// Card SVGs are inlined as data URLs: zero asset-resolution configuration in
// any consumer or test runner, at the cost of bundle size (~550 KB of SVG,
// which both apps already ship as separate files today). If that cost ever
// matters, the next step is a files-based assets export — not per-app copies.
export default defineConfig({
    entry: ["src/index.ts"],
    format: ["esm", "cjs"],
    dts: true,
    sourcemap: true,
    clean: true,
    treeshake: true,
    external: ["react"],
    loader: {
        ".css": "local-css",
        ".svg": "dataurl"
    }
});
