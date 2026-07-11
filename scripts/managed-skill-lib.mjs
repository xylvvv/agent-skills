import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { verifyInstalledSkill } from "./verify-installed-skill.mjs";

export function expandHome(value) {
  if (value === "~") return os.homedir();
  if (value?.startsWith("~/")) return path.join(os.homedir(), value.slice(2));
  return value;
}

export function loadManifest(manifestPath) {
  const absolute = path.resolve(manifestPath);
  const manifest = JSON.parse(fs.readFileSync(absolute, "utf8"));
  if (manifest.version !== 1 || !Array.isArray(manifest.skills)) {
    throw new Error("managed skill manifest must use version 1 and a skills array");
  }
  const repositoryRoot = path.dirname(absolute);
  const names = new Set();
  for (const skill of manifest.skills) {
    if (!skill.name || !skill.source || !skill.installedRoot) throw new Error("managed skill entry is incomplete");
    if (names.has(skill.name)) throw new Error(`duplicate managed skill: ${skill.name}`);
    names.add(skill.name);
    const source = path.resolve(repositoryRoot, skill.source);
    if (!source.startsWith(repositoryRoot + path.sep)) throw new Error(`managed skill source escapes repository: ${skill.name}`);
  }
  return { manifest, repositoryRoot, manifestPath: absolute };
}

export function resolveSkill(config, name, overrides = {}) {
  const entry = config.manifest.skills.find((skill) => skill.name === name);
  if (!entry) throw new Error(`skill is not managed: ${name}`);
  return {
    name,
    source: path.resolve(config.repositoryRoot, entry.source),
    installedRoot: path.resolve(expandHome(overrides.installedRoot || entry.installedRoot)),
  };
}

export function verifyManagedSkill(config, name, overrides = {}) {
  const skill = resolveSkill(config, name, overrides);
  return verifyInstalledSkill({
    sourceRoot: path.dirname(skill.source),
    installedRoot: skill.installedRoot,
    skillName: skill.name,
  });
}

export function installManagedSkill(config, name, overrides = {}) {
  const skill = resolveSkill(config, name, overrides);
  if (!fs.existsSync(skill.source)) throw new Error(`source skill missing: ${skill.source}`);
  fs.mkdirSync(skill.installedRoot, { recursive: true });
  const installed = path.join(skill.installedRoot, name);
  const staged = path.join(skill.installedRoot, `.${name}.install-${process.pid}`);
  fs.rmSync(staged, { recursive: true, force: true });
  fs.cpSync(skill.source, staged, { recursive: true, filter: (source) => path.basename(source) !== ".DS_Store" });
  fs.rmSync(installed, { recursive: true, force: true });
  fs.renameSync(staged, installed);
  const parity = verifyManagedSkill(config, name, overrides);
  if (!parity.ok) throw new Error(parity.errors.join("; "));
  return { ok: true, name, source: skill.source, installed, fileCount: parity.fileCount };
}
