#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

function expandHome(value) {
  if (value === "~") return os.homedir();
  if (value?.startsWith("~/")) return path.join(os.homedir(), value.slice(2));
  return value;
}

function listFiles(root, current = root) {
  if (!fs.existsSync(current)) return [];
  return fs.readdirSync(current, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === ".DS_Store") return [];
    const absolute = path.join(current, entry.name);
    return entry.isDirectory()
      ? listFiles(root, absolute)
      : [path.relative(root, absolute).split(path.sep).join("/")];
  });
}

function digest(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

export function verifyInstalledSkill({ sourceRoot, installedRoot, skillName }) {
  const source = path.resolve(expandHome(sourceRoot), skillName);
  const installed = path.resolve(expandHome(installedRoot), skillName);
  const errors = [];
  if (!fs.existsSync(source)) errors.push(`source skill missing: ${source}`);
  if (!fs.existsSync(installed)) errors.push(`installed skill missing: ${installed}`);
  if (errors.length) return { ok: false, errors, source, installed, fileCount: 0 };

  const sourceFiles = new Set(listFiles(source));
  const installedFiles = new Set(listFiles(installed));
  for (const relative of sourceFiles) {
    if (!installedFiles.has(relative)) {
      errors.push(`installed file missing: ${relative}`);
    } else if (digest(path.join(source, relative)) !== digest(path.join(installed, relative))) {
      errors.push(`content mismatch: ${relative}`);
    }
  }
  for (const relative of installedFiles) {
    if (!sourceFiles.has(relative)) errors.push(`unexpected installed file: ${relative}`);
  }
  return { ok: errors.length === 0, errors, source, installed, fileCount: sourceFiles.size };
}

function main() {
  const args = process.argv.slice(2);
  const skillName = args.find((arg) => !arg.startsWith("--"));
  const installedIndex = args.indexOf("--installed-root");
  const sourceIndex = args.indexOf("--source-root");
  if (!skillName) {
    console.error("Usage: node scripts/verify-installed-skill.mjs <skill-name> [--source-root <dir>] [--installed-root <dir>]");
    process.exitCode = 2;
    return;
  }
  const repositoryRoot = path.resolve(import.meta.dirname, "..");
  const result = verifyInstalledSkill({
    skillName,
    sourceRoot: sourceIndex >= 0 ? args[sourceIndex + 1] : path.join(repositoryRoot, "skills"),
    installedRoot: installedIndex >= 0 ? args[installedIndex + 1] : path.join(os.homedir(), ".agents", "skills"),
  });
  if (!result.ok) {
    for (const error of result.errors) console.error("ERROR " + error);
    process.exitCode = 1;
    return;
  }
  console.log(`Installed skill matches source: ${skillName}, ${result.fileCount} file(s)`);
}

if (pathToFileURL(process.argv[1]).href === import.meta.url) main();
