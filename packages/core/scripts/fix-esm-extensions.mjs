// tsc emits the relative imports as they are written in the source, without an extension. A bundler resolves those;
// Node (and a test runner that leaves node_modules alone) does not. Rewrite each one in dist/ to the file it means,
// so the published package loads everywhere.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const dist = resolve(import.meta.dirname, "../dist");
const SPECIFIER = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])(\.{1,2}\/[^"']*)\2/g;

function files(dir) {
    return readdirSync(dir).flatMap(name => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? files(path) : /\.(js|d\.ts)$/.test(name) ? [path] : [];
    });
}

let rewritten = 0;
for (const file of files(dist)) {
    const source = readFileSync(file, "utf8");
    const fixed = source.replace(SPECIFIER, (match, lead, quote, specifier) => {
        if (/\.(js|json)$/.test(specifier)) return match;
        const target = resolve(dirname(file), specifier);
        const resolved = existsSync(`${target}.js`) ? `${specifier}.js` : existsSync(join(target, "index.js")) ? `${specifier.replace(/\/$/, "")}/index.js` : null;
        if (resolved === null) throw new Error(`${file}: cannot resolve "${specifier}"`);
        rewritten += 1;
        return `${lead}${quote}${resolved}${quote}`;
    });
    if (fixed !== source) writeFileSync(file, fixed);
}
console.log(`fix-esm-extensions: ${rewritten} relative imports rewritten`);
