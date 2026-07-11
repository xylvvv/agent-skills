#!/usr/bin/env node
import path from "node:path";
import { pathToFileURL } from "node:url";
import { installManagedSkill, loadManifest } from "./managed-skill-lib.mjs";

function valueAfter(args, flag) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

function main() {
  const args = process.argv.slice(2);
  const skillName = args[0]?.startsWith("--") ? undefined : args[0];
  if (!skillName) {
    console.error("Usage: node scripts/install-managed-skill.mjs <skill-name> [--manifest <file>] [--installed-root <dir>]");
    process.exitCode = 2;
    return;
  }
  try {
    const manifest = valueAfter(args, "--manifest") || path.resolve(import.meta.dirname, "..", "managed-skills.json");
    const result = installManagedSkill(loadManifest(manifest), skillName, { installedRoot: valueAfter(args, "--installed-root") });
    console.log(`Installed managed skill from source: ${result.name}, ${result.fileCount} file(s)`);
  } catch (error) {
    console.error("ERROR " + error.message);
    process.exitCode = 1;
  }
}

if (pathToFileURL(process.argv[1]).href === import.meta.url) main();
