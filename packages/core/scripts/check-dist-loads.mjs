// Loads every built module in plain Node, the way a consumer without a bundler would. Fails on the first that does not.
import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const dist = resolve(import.meta.dirname, "../dist");
function modules(dir) {
    return readdirSync(dir).flatMap(name => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? modules(path) : name.endsWith(".js") ? [path] : [];
    });
}
const all = modules(dist);
for (const file of all) {
    try {
        await import(pathToFileURL(file).href);
    } catch (err) {
        console.error(`check-dist-loads: ${file.slice(dist.length + 1)} failed to load: ${err.message}`);
        process.exit(1);
    }
}
console.log(`check-dist-loads: ${all.length} modules load in Node`);
