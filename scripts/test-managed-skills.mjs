#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { installManagedSkill, loadManifest, verifyManagedSkill } from "./managed-skill-lib.mjs";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "managed-skills-"));
try {
  const repository = path.join(temp, "repo");
  const source = path.join(repository, "skills", "demo");
  const installedRoot = path.join(temp, "installed");
  fs.mkdirSync(source, { recursive: true });
  fs.writeFileSync(path.join(source, "SKILL.md"), "source\n");
  fs.writeFileSync(path.join(repository, "managed-skills.json"), JSON.stringify({
    version: 1,
    skills: [{ name: "demo", source: "skills/demo", installedRoot }],
  }));
  const config = loadManifest(path.join(repository, "managed-skills.json"));
  assert.equal(verifyManagedSkill(config, "demo").ok, false);
  assert.equal(installManagedSkill(config, "demo").ok, true);
  assert.equal(verifyManagedSkill(config, "demo").ok, true);
  fs.writeFileSync(path.join(installedRoot, "demo", "EXTRA.md"), "extra\n");
  assert.match(verifyManagedSkill(config, "demo").errors.join("\n"), /unexpected installed file/);
  installManagedSkill(config, "demo");
  assert.equal(fs.existsSync(path.join(installedRoot, "demo", "EXTRA.md")), false);
  assert.equal(verifyManagedSkill(config, "demo").ok, true);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

console.log("Managed Skill install/recovery tests passed: 3 positive, 2 negative");
