#!/usr/bin/env node
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadManifest, verifyManagedSkill } from "./managed-skill-lib.mjs";

function main() {
  const args = process.argv.slice(2);
  const manifestIndex = args.indexOf("--manifest");
  const manifestPath = manifestIndex >= 0 ? args[manifestIndex + 1] : path.resolve(import.meta.dirname, "..", "managed-skills.json");
  try {
    const config = loadManifest(manifestPath);
    const requested = args.filter((arg, index) => !arg.startsWith("--") && !(manifestIndex >= 0 && index === manifestIndex + 1));
    const names = requested.length ? requested : config.manifest.skills.map((skill) => skill.name);
    const failures = [];
    for (const name of names) {
      const result = verifyManagedSkill(config, name);
      if (result.ok) console.log(`PASS managed Skill parity: ${name}, ${result.fileCount} file(s)`);
      else failures.push(...result.errors.map((error) => `${name}: ${error}`));
    }
    if (failures.length) throw new Error(failures.join("\n"));
  } catch (error) {
    console.error("ERROR " + error.message);
    process.exitCode = 1;
  }
}

if (pathToFileURL(process.argv[1]).href === import.meta.url) main();
