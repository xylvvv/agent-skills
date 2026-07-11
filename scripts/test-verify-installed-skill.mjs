#!/usr/bin/env node

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { verifyInstalledSkill } from "./verify-installed-skill.mjs";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "skill-parity-"));
const sourceRoot = path.join(temp, "source");
const installedRoot = path.join(temp, "installed");
const skillName = "sample";

function write(root, relative, content) {
  const file = path.join(root, skillName, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

try {
  write(sourceRoot, "SKILL.md", "source\n");
  write(installedRoot, "SKILL.md", "source\n");
  assert.equal(verifyInstalledSkill({ sourceRoot, installedRoot, skillName }).ok, true);

  write(sourceRoot, "scripts/run.mjs", "export {};\n");
  assert.match(verifyInstalledSkill({ sourceRoot, installedRoot, skillName }).errors.join("\n"), /installed file missing/);
  write(installedRoot, "scripts/run.mjs", "different\n");
  assert.match(verifyInstalledSkill({ sourceRoot, installedRoot, skillName }).errors.join("\n"), /content mismatch/);
  write(installedRoot, "scripts/run.mjs", "export {};\n");
  write(installedRoot, "EXTRA.md", "extra\n");
  assert.match(verifyInstalledSkill({ sourceRoot, installedRoot, skillName }).errors.join("\n"), /unexpected installed file/);
  fs.rmSync(path.join(installedRoot, skillName, "EXTRA.md"));
  assert.equal(verifyInstalledSkill({ sourceRoot, installedRoot, skillName }).ok, true);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

console.log("Installed skill parity tests passed: 2 positive, 3 negative");
