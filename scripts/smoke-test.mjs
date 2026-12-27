import { readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

const html = readFileSync("index.html", "utf8");
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/);
assert.ok(script, "Three.js module script exists");
for (const id of ["enter", "reset", "fire", "wave", "magma", "fly", "shield", "stick", "ph", "eh", "msg"]) {
  assert.ok(html.includes(`id="${id}"`), `required UI element #${id} exists`);
}
for (const token of ["function reset()", "function end(", "function enemyAI(", "function emitFlame(", "function tickFlames(", "if(!active)return", "visibilitychange"]) {
  assert.ok(script[1].includes(token), `gameplay safeguard exists: ${token}`);
}
const temp = ".elemental-clash-module-check.mjs";
writeFileSync(temp, script[1].replaceAll("\\\\n", "\\n"));
const syntax = spawnSync(process.execPath, ["--check", temp], { encoding: "utf8" });
unlinkSync(temp);
assert.equal(syntax.status, 0, syntax.stderr || syntax.stdout);
console.log("Elemental Clash smoke checks passed.");
