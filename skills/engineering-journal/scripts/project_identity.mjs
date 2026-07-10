#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function runGit(cwd, args, optional = false) {
  try {
    return execFileSync("git", ["-C", cwd, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch (error) {
    if (optional) return "";
    throw error;
  }
}

function stripRepoSuffix(value) {
  return value
    .replace(/[?#].*$/, "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\.git$/i, "");
}

export function sanitizeRemote(rawRemote) {
  const raw = rawRemote.trim();
  if (!raw) return null;

  const scpLike = raw.match(/^(?:[^@/:]+@)?([^/:]+):(.+)$/);
  if (scpLike && !raw.includes("://")) {
    const repoPath = stripRepoSuffix(scpLike[2]);
    return repoPath ? `${scpLike[1].toLowerCase()}/${repoPath}` : scpLike[1].toLowerCase();
  }

  try {
    const url = new URL(raw);
    if (url.protocol === "file:") {
      return `local:${stripRepoSuffix(url.pathname)}`;
    }
    const repoPath = stripRepoSuffix(url.pathname);
    return repoPath ? `${url.host.toLowerCase()}/${repoPath}` : url.host.toLowerCase();
  } catch {
    const cleaned = stripRepoSuffix(raw);
    return cleaned ? `local:${path.resolve(cleaned)}` : null;
  }
}

function shortHash(value) {
  return createHash("sha256").update(value).digest("hex").slice(0, 10);
}

function slugify(value) {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (slug.length <= 96) return slug || `project-${shortHash(value)}`;
  return `${slug.slice(0, 85).replace(/-+$/g, "")}-${shortHash(value)}`;
}

function remoteBasename(sanitizedRemote) {
  if (!sanitizedRemote) return "";
  const segments = sanitizedRemote.replace(/^local:/, "").split("/").filter(Boolean);
  return segments.at(-1) || "";
}

export function getProjectIdentity(inputCwd = process.cwd()) {
  const cwd = path.resolve(inputCwd);
  const gitRoot = realpathSync(runGit(cwd, ["rev-parse", "--show-toplevel"]));
  const commonRaw = runGit(cwd, ["rev-parse", "--git-common-dir"]);
  const commonPath = path.isAbsolute(commonRaw)
    ? commonRaw
    : path.resolve(gitRoot, commonRaw);
  const gitCommonDir = realpathSync(commonPath);
  const branch = runGit(cwd, ["branch", "--show-current"], true) || null;
  const head = runGit(cwd, ["rev-parse", "HEAD"]);
  const sanitizedRemote = sanitizeRemote(
    runGit(cwd, ["config", "--get", "remote.origin.url"], true),
  );
  const projectId = sanitizedRemote || `local:${gitRoot}`;
  const projectKey = slugify(remoteBasename(sanitizedRemote) || path.basename(gitRoot));

  return {
    git_root: gitRoot,
    git_common_dir: gitCommonDir,
    branch,
    head,
    sanitized_remote: sanitizedRemote,
    project_id: projectId,
    project_key: projectKey,
  };
}

function main() {
  try {
    const identity = getProjectIdentity(process.argv[2]);
    process.stdout.write(`${JSON.stringify(identity, null, 2)}\n`);
  } catch {
    process.stderr.write("project_identity: current path is not inside a readable Git repository\n");
    process.exitCode = 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
