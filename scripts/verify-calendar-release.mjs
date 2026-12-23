import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const version = "0.2.0-beta.4-calendar.1";
const base = process.argv[2];
const archive = resolve(process.argv[3] || `.icon-validation/artifacts/aapaetsch-ui-kit-${version}.tgz`);
const digest = path => createHash("sha256").update(readFileSync(path)).digest("hex");
assert.equal(digest(base), "d1eaa4c0c37cc229c3dd81a4e20ace2bac7a6672ca34c5fbe2cd5e0e105ef811");
const members = path => execFileSync("tar", ["-tf", path], { encoding: "utf8" }).trim().split(/\r?\n/).sort();
const read = (path, file) => execFileSync("tar", ["-xOf", path, "package/" + file], {
  encoding: "utf8", maxBuffer: 8 * 1024 * 1024,
}).replaceAll("\r\n", "\n");

const manifest = JSON.parse(read(archive, "package.json"));
assert.deepEqual(manifest, { ...JSON.parse(read(base, "package.json")), version });
assert.equal(manifest.name, "aapaetsch-ui-kit");
assert.equal(manifest.publishConfig.tag, "beta");
assert.deepEqual(members(archive), members(base));

// Ensure every existing source, including all four drawing portals, survives both bundles.
function sources(path, ext) {
  const map = JSON.parse(read(path, "dist/index." + ext + ".map"));
  return new Map(map.sources.map((name, i) => [
    name.replace(/^.*?src\//, "src/"), map.sourcesContent[i].replaceAll("\r\n", "\n"),
  ]));
}
for (const ext of ["mjs", "js"]) {
  const current = sources(archive, ext);
  for (const [file, source] of sources(base, ext)) {
    assert.equal(current.get(file), source, file);
    current.delete(file);
  }
  const additions = ["calendar-grid/calendar-dates.ts", "calendar-grid/index.tsx",
    "calendar-agenda/index.tsx", "calendar-navigation/index.tsx"].map(file => "src/components/" + file);
  assert.deepEqual([...current.keys()].sort(), additions.sort());
  for (const file of additions) {
    assert.equal(current.get(file), readFileSync(file, "utf8").replaceAll("\r\n", "\n"), file);
  }
}
for (const ext of ["ts", "mts"]) {
  const types = read(archive, "dist/index.d." + ext);
  for (const name of ["CalendarNavigation", "CalendarGrid", "CalendarAgenda"]) assert(types.includes(name));
}
const sum = digest(archive);
if (process.env.RUNNER_TEMP) {
  writeFileSync(resolve(process.env.RUNNER_TEMP, "calendar.sha256"), sum + "  " + archive + "\n");
}
console.log("Verified UI archive", manifest.name, version, sum);
