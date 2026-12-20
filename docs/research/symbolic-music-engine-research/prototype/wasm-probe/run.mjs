// node run.mjs <path-to-wasm>: time the engine in WebAssembly.
import { readFileSync } from 'node:fs';
const bytes = readFileSync(process.argv[2]);
const { instance } = await WebAssembly.instantiate(bytes, {});
for (const n of [10, 40]) {
  const t = performance.now();
  const claims = instance.exports.analyze_piece(n);
  console.log(JSON.stringify({ segments: n, claims, ms: +(performance.now() - t).toFixed(1) }));
}
