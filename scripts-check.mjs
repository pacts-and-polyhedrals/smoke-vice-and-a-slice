import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { ACTIVITIES } from "./module/catalog.mjs";
const root = new URL(".", import.meta.url).pathname,
  manifest = JSON.parse(
    fs.readFileSync(path.join(root, "module.json"), "utf8"),
  );
assert.equal(manifest.id, "smoke-vice-and-a-slice");
assert.equal(ACTIVITIES.length, 55);
for (const file of [...manifest.esmodules, ...manifest.styles])
  assert.ok(fs.existsSync(path.join(root, file)), file);
const walk = (dir) =>
  fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
let js = walk(path.join(root, "module")).filter((f) => f.endsWith(".mjs"));
for (let f of js) {
  execFileSync(process.execPath, ["--check", f]);
  let source = fs.readFileSync(f, "utf8");
  for (let match of source.matchAll(/from\s+["'](\.[^"']+)["']/g))
    assert.ok(
      fs.existsSync(path.resolve(path.dirname(f), match[1])),
      `${f} imports ${match[1]}`,
    );
}
for (let a of ACTIVITIES)
  assert.ok(fs.existsSync(path.join(root, "assets", a.icon + ".svg")));
console.log(
  JSON.stringify(
    {
      version: manifest.version,
      activities: 55,
      modules: js.length,
      syntax: "passed",
      imports: "passed",
      assets: "passed",
    },
    null,
    2,
  ),
);
