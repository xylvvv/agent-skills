import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

export const DEFAULT_WORKSPACE =
  "/Users/lvxuyang/Library/Mobile Documents/iCloud~md~obsidian/Documents/KB/_工作区";

export const VALID_STATUSES = new Set(["active", "blocked", "done", "archived"]);
export const SUPPORTED_SCHEMA_VERSIONS = new Set([1, 2]);
export const MAX_SNAPSHOT_ITEMS = 8;
export const MAX_EVENTS = 10;

export function parseArgs(argv) {
  const result = { _: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) {
      result._.push(arg);
      continue;
    }
    const eq = arg.indexOf("=");
    const key = eq >= 0 ? arg.slice(2, eq) : arg.slice(2);
    const next = eq >= 0 ? arg.slice(eq + 1) : argv[index + 1];
    if (eq < 0 && (next === undefined || next.startsWith("--"))) {
      result[key] = true;
      continue;
    }
    if (eq < 0) index += 1;
    if (Object.hasOwn(result, key)) {
      result[key] = Array.isArray(result[key]) ? [...result[key], next] : [result[key], next];
    } else {
      result[key] = next;
    }
  }
  return result;
}

export function expandHome(value) {
  if (!value || typeof value !== "string") return value;
  if (value === "~") return os.homedir();
  if (value.startsWith("~/")) return path.join(os.homedir(), value.slice(2));
  return value;
}

export function normalizeFsPath(value) {
  return path.resolve(expandHome(value));
}

export function isInside(candidate, root) {
  const rel = path.relative(normalizeFsPath(root), normalizeFsPath(candidate));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function runGit(cwd, args) {
  const result = spawnSync("git", ["-C", cwd, ...args], {
    encoding: "utf8",
    maxBuffer: 1024 * 1024,
  });
  if (result.status !== 0) return null;
  return result.stdout.trim();
}

export function redactRemote(raw) {
  if (!raw || typeof raw !== "string") return raw;
  const trimmed = raw.trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      url.username = "";
      url.password = "";
      url.search = "";
      url.hash = "";
      return url.toString().replace(/\/$/, "");
    } catch {
      // Continue with scp-like remote forms.
    }
  }
  const scp = trimmed.match(/^(?:[^@/:]+@)?([^:/]+):(.+)$/);
  if (scp) return `${scp[1]}:${scp[2]}`;
  if (/^[a-z]+:\/\/[^/]*@/i.test(trimmed)) {
    return trimmed.replace(/:\/\/[^/]*@/i, "://");
  }
  return trimmed;
}

export function normalizeRemote(raw) {
  if (!raw || typeof raw !== "string") return null;
  const redacted = redactRemote(raw).trim();
  let host = "";
  let repoPath = "";
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(redacted)) {
    const url = new URL(redacted);
    host = url.hostname.toLowerCase();
    repoPath = url.pathname.replace(/^\/+/, "");
  } else {
    const scp = redacted.match(/^(?:[^@/:]+@)?([^:/]+):(.+)$/);
    if (scp) {
      host = scp[1].toLowerCase();
      repoPath = scp[2];
    } else if (/^[/.~]/.test(redacted)) {
      return `file:${path.basename(redacted).replace(/\.git$/i, "").toLowerCase()}`;
    } else {
      const parts = redacted.replace(/^[a-z]+:\/\//i, "").split("/");
      host = (parts.shift() || "").toLowerCase();
      repoPath = parts.join("/");
    }
  }
  repoPath = repoPath
    .replace(/[#?].*$/, "")
    .replace(/\/+$/, "")
    .replace(/\.git$/i, "")
    .toLowerCase();
  if (!host || !repoPath) return null;
  return `${host}/${repoPath}`;
}

export function collectGitIdentity(cwdInput = process.cwd()) {
  const cwd = normalizeFsPath(cwdInput);
  const inside = runGit(cwd, ["rev-parse", "--is-inside-work-tree"]);
  if (inside !== "true") {
    return {
      cwd,
      isGit: false,
      gitRoot: null,
      gitCommonDir: null,
      remotes: [],
      branch: null,
      head: null,
      dirtySummary: "not-git",
    };
  }

  const gitRoot = normalizeFsPath(runGit(cwd, ["rev-parse", "--show-toplevel"]));
  let gitCommonDir = runGit(cwd, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  if (!gitCommonDir) {
    const rawCommon = runGit(cwd, ["rev-parse", "--git-common-dir"]);
    gitCommonDir = rawCommon && path.isAbsolute(rawCommon) ? rawCommon : path.resolve(gitRoot, rawCommon || ".git");
  }

  const remoteNames = (runGit(cwd, ["remote"]) || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const remotes = [];
  for (const name of remoteNames) {
    const urls = (runGit(cwd, ["remote", "get-url", "--all", name]) || "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    for (const url of urls) {
      const normalized = normalizeRemote(url);
      remotes.push({
        name,
        url: redactRemote(url),
        normalized,
      });
    }
  }

  const statusLines = (runGit(cwd, ["status", "--short"]) || "")
    .split(/\r?\n/)
    .filter(Boolean);
  return {
    cwd,
    isGit: true,
    gitRoot,
    gitCommonDir: normalizeFsPath(gitCommonDir),
    remotes,
    branch: runGit(cwd, ["branch", "--show-current"]) || null,
    head: runGit(cwd, ["rev-parse", "--verify", "HEAD"]) || null,
    dirtySummary: statusLines.length === 0 ? "clean" : `${statusLines.length} changed path(s)`,
  };
}

function parseScalar(raw) {
  const value = raw.trim();
  if (value === "[]") return [];
  if (value === "true") return true;
  if (value === "false") return false;
  if (/^-?\d+$/.test(value)) return Number(value);
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

export function parseMappingYaml(text) {
  const root = { projects: [] };
  let currentProject = null;
  let currentArray = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+#.*$/, "");
    if (!line.trim()) continue;
    const indent = line.match(/^\s*/)[0].length;
    const trimmed = line.trim();
    if (indent === 0 && trimmed.includes(":")) {
      const [key, ...rest] = trimmed.split(":");
      const value = rest.join(":").trim();
      if (key === "projects") continue;
      root[key] = parseScalar(value);
      continue;
    }
    if (indent === 2 && trimmed.startsWith("- ")) {
      currentProject = {};
      currentArray = null;
      root.projects.push(currentProject);
      const rest = trimmed.slice(2).trim();
      if (rest.includes(":")) {
        const [key, ...valueParts] = rest.split(":");
        currentProject[key.trim()] = parseScalar(valueParts.join(":").trim());
      }
      continue;
    }
    if (!currentProject) continue;
    if (indent === 4 && trimmed.includes(":")) {
      const [key, ...valueParts] = trimmed.split(":");
      const name = key.trim();
      const value = valueParts.join(":").trim();
      if (value === "") {
        currentProject[name] = [];
        currentArray = name;
      } else {
        currentProject[name] = parseScalar(value);
        currentArray = null;
      }
      continue;
    }
    if (indent === 6 && trimmed.startsWith("- ") && currentArray) {
      currentProject[currentArray].push(parseScalar(trimmed.slice(2)));
    }
  }
  return root;
}

export function loadProjectMapping(mappingPath) {
  if (!fs.existsSync(mappingPath)) return { schemaVersion: 1, projects: [] };
  return parseMappingYaml(fs.readFileSync(mappingPath, "utf8"));
}

function candidateMatch(project, identity) {
  const cwd = identity.cwd;
  const roots = (project.roots || []).map(normalizeFsPath);
  const commonDirs = (project.commonDirs || []).map(normalizeFsPath);
  const remotes = new Set((project.remotes || []).map(normalizeRemote).filter(Boolean));
  const references = (project.references || []).map(normalizeFsPath);
  const reasons = [];
  let relationship = "execution";

  for (const root of roots) {
    if (isInside(cwd, root) || (identity.gitRoot && isInside(identity.gitRoot, root))) {
      reasons.push(`root:${root}`);
    }
  }
  for (const commonDir of commonDirs) {
    if (identity.gitCommonDir && normalizeFsPath(identity.gitCommonDir) === commonDir) {
      reasons.push(`commonDir:${commonDir}`);
    }
  }
  for (const remote of identity.remotes || []) {
    if (remote.normalized && remotes.has(remote.normalized)) {
      reasons.push(`remote:${remote.normalized}`);
    }
  }
  if (reasons.length === 0) {
    for (const reference of references) {
      if (isInside(cwd, reference) || (identity.gitRoot && isInside(identity.gitRoot, reference))) {
        relationship = "reference";
        reasons.push(`reference:${reference}`);
      }
    }
  }
  return reasons.length > 0 ? { project, relationship, reasons } : null;
}

export function identifyProject({ cwd = process.cwd(), workspace = DEFAULT_WORKSPACE, mappingPath } = {}) {
  const resolvedWorkspace = normalizeFsPath(workspace);
  const resolvedMapping = mappingPath
    ? normalizeFsPath(mappingPath)
    : path.join(resolvedWorkspace, "项目映射.yaml");
  const identity = collectGitIdentity(cwd);
  const mapping = loadProjectMapping(resolvedMapping);
  const candidates = [];

  for (const project of mapping.projects || []) {
    const match = candidateMatch(project, identity);
    if (match) candidates.push(match);
  }

  const executionMatches = candidates.filter((item) => item.relationship === "execution");
  const referenceMatches = candidates.filter((item) => item.relationship === "reference");
  const projectId =
    executionMatches.length === 1
      ? executionMatches[0].project.id
      : executionMatches.length === 0
        ? "projectless"
        : null;

  return {
    workspace: resolvedWorkspace,
    mappingPath: resolvedMapping,
    projectId,
    relationship: executionMatches.length === 1 ? "execution" : referenceMatches.length ? "reference" : "none",
    ambiguous: executionMatches.length > 1,
    candidates: candidates.map((item) => ({
      projectId: item.project.id,
      displayName: item.project.displayName,
      relationship: item.relationship,
      reasons: item.reasons,
    })),
    identity,
  };
}

export function parseFrontmatter(markdown) {
  if (!markdown.startsWith("---\n")) return { data: {}, body: markdown, raw: "" };
  const end = markdown.indexOf("\n---", 4);
  if (end < 0) return { data: {}, body: markdown, raw: "" };
  const raw = markdown.slice(4, end);
  const body = markdown.slice(end + 4).replace(/^\r?\n/, "");
  const data = {};
  let currentArray = null;
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const trimmed = line.trim();
    if (trimmed.startsWith("- ") && currentArray) {
      data[currentArray].push(parseScalar(trimmed.slice(2)));
      continue;
    }
    const match = trimmed.match(/^([A-Za-z][A-Za-z0-9_-]*):\s*(.*)$/);
    if (!match) continue;
    const [, key, value] = match;
    if (value === "") {
      data[key] = [];
      currentArray = key;
    } else {
      data[key] = parseScalar(value);
      currentArray = null;
    }
  }
  return { data, body, raw };
}

export function readWorkItem(file) {
  const markdown = fs.readFileSync(file, "utf8");
  const parsed = parseFrontmatter(markdown);
  return { file: normalizeFsPath(file), markdown, ...parsed };
}

export function listMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listMarkdownFiles(full));
    if (entry.isFile() && entry.name.endsWith(".md")) files.push(full);
  }
  return files;
}

export function findWorkItems({
  workspace = DEFAULT_WORKSPACE,
  projectId,
  query,
  includeArchive = false,
} = {}) {
  const resolvedWorkspace = normalizeFsPath(workspace);
  const dirs = [path.join(resolvedWorkspace, "work-items", "active")];
  if (includeArchive) dirs.push(path.join(resolvedWorkspace, "work-items", "archive"));
  const q = query ? query.toLowerCase() : null;
  const items = [];

  for (const dir of dirs) {
    for (const file of listMarkdownFiles(dir)) {
      const item = readWorkItem(file);
      const text = `${item.data.id || ""}\n${item.data.title || ""}\n${item.data.projectId || ""}\n${item.body}`.toLowerCase();
      if (projectId && item.data.projectId !== projectId) continue;
      if (q && !text.includes(q)) continue;
      items.push({
        file: item.file,
        status: item.data.status,
        id: item.data.id,
        title: item.data.title,
        projectId: item.data.projectId,
        ownerThread: item.data.ownerThread,
        revision: item.data.revision,
        updatedAt: item.data.updatedAt,
      });
    }
  }

  const duplicateGroups = new Map();
  for (const item of items) {
    if (item.status === "archived") continue;
    const key = `${item.projectId || ""}::${String(item.title || "").toLowerCase().replace(/\s+/g, " ").trim()}`;
    if (!duplicateGroups.has(key)) duplicateGroups.set(key, []);
    duplicateGroups.get(key).push(item);
  }
  const duplicates = [...duplicateGroups.values()].filter((group) => group.length > 1);
  return { workspace: resolvedWorkspace, items, duplicates };
}

export function extractSection(markdown, heading) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${heading}`);
  if (start < 0) return "";
  const collected = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^##\s+/.test(lines[index])) break;
    collected.push(lines[index]);
  }
  return collected.join("\n");
}

export function countBullets(markdown) {
  return markdown.split(/\r?\n/).filter((line) => /^\s*[-*]\s+\S/.test(line)).length;
}

export function meaningfulLines(section) {
  return section
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !line.startsWith("#"))
    .filter((line) => !line.startsWith("<!--"))
    .filter((line) => !/^[-*]\s*$/.test(line))
    .filter((line) => !line.includes("<") || !line.includes(">"));
}

export function parseEvents(markdown) {
  const section = extractSection(markdown, "事件日志");
  const events = [];
  const lines = section.split(/\r?\n/);
  let current = null;
  let readingEvidenceRefs = false;
  for (const line of lines) {
    const atMatch = line.match(/^-\s+at:\s*(.+)\s*$/);
    if (atMatch) {
      if (current) events.push(current);
      const at = String(parseScalar(atMatch[1]));
      const time = Date.parse(at);
      current = {
        at,
        time: Number.isNaN(time) ? null : time,
        actor: null,
        type: null,
        summary: null,
        evidenceRefs: [],
      };
      readingEvidenceRefs = false;
      continue;
    }
    if (!current) continue;
    const fieldMatch = line.match(/^\s{2}(actor|type|summary):\s*(.*)$/);
    if (fieldMatch) {
      current[fieldMatch[1]] = parseScalar(fieldMatch[2]);
      readingEvidenceRefs = false;
      continue;
    }
    if (/^\s{2}evidenceRefs:\s*$/.test(line)) {
      readingEvidenceRefs = true;
      continue;
    }
    const evidenceMatch = readingEvidenceRefs ? line.match(/^\s{4}-\s+(.+)\s*$/) : null;
    if (evidenceMatch) current.evidenceRefs.push(String(parseScalar(evidenceMatch[1])));
  }
  if (current) events.push(current);
  return events;
}

function stripInlineWrapper(value) {
  let text = String(value || "").trim();
  if (text.startsWith("`") && text.endsWith("`") && text.length >= 2) {
    text = text.slice(1, -1).trim();
  }
  const markdownLink = text.match(/^\[[^\]]*\]\(([^)]+)\)$/);
  if (markdownLink) text = markdownLink[1].trim();
  const wikiLink = text.match(/^\[\[([^\]]+)\]\]$/);
  if (wikiLink) text = wikiLink[1].split("|")[0].trim();
  if (text.startsWith("<") && text.endsWith(">")) text = text.slice(1, -1).trim();
  return text;
}

function splitLocalTarget(value) {
  const raw = stripInlineWrapper(value);
  if (!raw || /^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.includes("\0")) return null;
  const hash = raw.lastIndexOf("#");
  const pathPart = hash >= 0 ? raw.slice(0, hash) : raw;
  const anchor = hash >= 0 ? raw.slice(hash + 1) : null;
  if (!pathPart) return null;
  try {
    return {
      raw,
      pathPart: decodeURIComponent(pathPart),
      anchor: anchor === null ? null : decodeURIComponent(anchor),
    };
  } catch {
    return null;
  }
}

function inferWorkItemRoots(file) {
  const normalized = normalizeFsPath(file);
  const marker = `${path.sep}KB${path.sep}_工作区${path.sep}work-items${path.sep}`;
  const index = normalized.indexOf(marker);
  if (index < 0) return { kbRoot: null, vaultRoot: null };
  const kbRoot = `${normalized.slice(0, index)}${path.sep}KB`;
  return { kbRoot, vaultRoot: path.dirname(kbRoot) };
}

function loadEvidencePathMigrations(item) {
  const { kbRoot } = inferWorkItemRoots(item.file);
  if (!kbRoot) return { v1: new Map(), v2: [] };
  const migrationFile = path.join(kbRoot, "_工作区", "evidence-path-migrations.json");
  if (!fs.existsSync(migrationFile)) return { v1: new Map(), v2: [] };
  try {
    const parsed = JSON.parse(fs.readFileSync(migrationFile, "utf8"));
    if (parsed.version === 1) {
      const migrations = parsed.migrations && typeof parsed.migrations === "object"
        ? parsed.migrations
        : {};
      return {
        v1: new Map(Object.entries(migrations).flatMap(([source, destination]) => {
          if (!path.isAbsolute(source) || !path.isAbsolute(String(destination || ""))) return [];
          return [[normalizeFsPath(source), normalizeFsPath(String(destination))]];
        })),
        v2: [],
      };
    }
    if (parsed.version !== 2 || !Array.isArray(parsed.migrations)) {
      return { v1: new Map(), v2: [] };
    }
    const repositories = parsed.repositories && typeof parsed.repositories === "object"
      ? parsed.repositories
      : {};
    const v2 = parsed.migrations.flatMap((migration) => {
      if (!migration || typeof migration !== "object") return [];
      const repoId = String(migration.repoId || "");
      const repository = repositories[repoId];
      if (!repository || typeof repository !== "object") return [];
      const envKey = `WORK_ITEM_REPO_ROOT_${repoId.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;
      const configuredRoot = process.env[envKey] || repository.root;
      const repoRoot = normalizeFsPath(expandHome(String(configuredRoot || "")));
      const from = path.normalize(String(migration.from || "").split("/").join(path.sep));
      const to = path.normalize(String(migration.to || "").split("/").join(path.sep));
      if (!path.isAbsolute(repoRoot) || path.isAbsolute(from) || path.isAbsolute(to)) return [];
      const source = normalizeFsPath(path.resolve(repoRoot, from));
      const destination = normalizeFsPath(path.resolve(repoRoot, to));
      const rootPrefix = `${repoRoot}${path.sep}`;
      if (!source.startsWith(rootPrefix) || !destination.startsWith(rootPrefix)) return [];
      const legacyRootNames = new Set([
        path.basename(repoRoot),
        ...(Array.isArray(repository.legacyRootNames) ? repository.legacyRootNames : []),
      ].map(String).filter(Boolean));
      return [{ repoId, repoRoot, from, source, destination, legacyRootNames }];
    });
    return { v1: new Map(), v2 };
  } catch {
    return { v1: new Map(), v2: [] };
  }
}

function extractRepoRoots(markdown) {
  const section = extractSection(markdown, "现场工程状态");
  const roots = [];
  for (const line of section.split(/\r?\n/)) {
    const match = line.match(/^\s*-\s+repoRoot:\s*(.+?)\s*$/);
    if (!match) continue;
    const candidate = stripInlineWrapper(match[1]).replace(/^["']|["']$/g, "");
    if (path.isAbsolute(expandHome(candidate))) roots.push(normalizeFsPath(candidate));
  }
  return [...new Set(roots)];
}

function localCandidates(target, item) {
  const expanded = expandHome(target.pathPart);
  if (path.isAbsolute(expanded)) return [normalizeFsPath(expanded)];

  const { kbRoot, vaultRoot } = inferWorkItemRoots(item.file);
  const candidates = [];
  if (target.pathPart.startsWith("KB/") && vaultRoot) {
    candidates.push(path.resolve(vaultRoot, target.pathPart));
  } else if (target.pathPart.startsWith("_工作区/") && kbRoot) {
    candidates.push(path.resolve(kbRoot, target.pathPart));
  } else if (/^[^./][^/]*\//.test(target.pathPart) && kbRoot) {
    candidates.push(path.resolve(kbRoot, target.pathPart));
  }
  candidates.push(path.resolve(path.dirname(item.file), target.pathPart));
  if (kbRoot) candidates.push(path.resolve(kbRoot, target.pathPart));
  for (const repoRoot of extractRepoRoots(item.markdown)) {
    candidates.push(path.resolve(repoRoot, target.pathPart));
  }
  return [...new Set(candidates.map(normalizeFsPath))];
}

function resolveLocalTarget(value, item) {
  const target = splitLocalTarget(value);
  if (!target) return { ok: false, reason: "unparseable", target: null, candidates: [], matches: [] };
  const candidates = localCandidates(target, item);
  const matches = candidates.filter((candidate) => fs.existsSync(candidate));
  return {
    ok: matches.length === 1,
    reason: matches.length === 0 ? "not-found" : matches.length > 1 ? "ambiguous" : null,
    target,
    candidates,
    matches,
  };
}

function normalizeHeadingAnchor(value) {
  return String(value || "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[`~!@#$%^&*()+=[\]{}\\|;:'",.<>/?，。！？：；“”‘’（）【】]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function markdownHasAnchor(file, anchor) {
  if (!anchor) return false;
  const expected = normalizeHeadingAnchor(anchor);
  const markdown = fs.readFileSync(file, "utf8");
  for (const line of markdown.split(/\r?\n/)) {
    const match = line.match(/^#{1,6}\s+(.+?)\s*#*\s*$/);
    if (match && normalizeHeadingAnchor(match[1]) === expected) return true;
  }
  return false;
}

function isLocalEvidenceRef(value) {
  const raw = stripInlineWrapper(value);
  if (!raw || /^[a-z][a-z0-9+.-]*:/i.test(raw)) return false;
  const pathPart = raw.split("#")[0];
  return (
    path.isAbsolute(expandHome(pathPart)) ||
    /^~?\.{0,2}\//.test(pathPart) ||
    /^(?:KB|_工作区|P2C)\//.test(pathPart) ||
    pathPart.includes("/") ||
    /^(?:Dockerfile|Makefile|package\.json)$/i.test(pathPart) ||
    /\.[A-Za-z0-9]{1,8}$/.test(pathPart)
  );
}

function archivedCounterparts(candidates) {
  return [...new Set(candidates
    .filter((candidate) => candidate.includes(`${path.sep}work-items${path.sep}active${path.sep}`))
    .map((candidate) => candidate.replace(
      `${path.sep}work-items${path.sep}active${path.sep}`,
      `${path.sep}work-items${path.sep}archive${path.sep}`,
    ))
    .filter((candidate) => fs.existsSync(candidate)))];
}

function migratedCounterparts(candidates, item, target) {
  const migrations = loadEvidencePathMigrations(item);
  const matches = candidates
    .map((candidate) => migrations.v1.get(normalizeFsPath(candidate)))
    .filter(Boolean);
  const rawTargetPath = target ? expandHome(target.pathPart) : "";
  const targetPath = path.isAbsolute(rawTargetPath)
    ? normalizeFsPath(rawTargetPath)
    : path.normalize(rawTargetPath);
  for (const migration of migrations.v2) {
    const directMatch = candidates.some(
      (candidate) => normalizeFsPath(candidate) === migration.source,
    );
    const relativeMatch = !path.isAbsolute(targetPath) && targetPath === migration.from;
    const legacyAbsoluteMatch = path.isAbsolute(targetPath) && [...migration.legacyRootNames].some(
      (repoName) => targetPath.endsWith(`${path.sep}${repoName}${path.sep}${migration.from}`),
    );
    if (directMatch || relativeMatch || legacyAbsoluteMatch) matches.push(migration.destination);
  }
  return [...new Set(matches)];
}

function classifyEvidenceRef(value, item) {
  const raw = stripInlineWrapper(value);
  if (/^none$/i.test(raw)) return { kind: "none", raw };
  if (/^command\s*:/i.test(raw)) return { kind: "command", raw };
  if (!isLocalEvidenceRef(raw)) return { kind: "opaque", raw };
  const resolved = resolveLocalTarget(raw, item);
  if (resolved.matches.length === 1) return { kind: "localFile", raw, resolved };
  if (resolved.matches.length > 1) return { kind: "ambiguousLocal", raw, resolved };
  const archived = archivedCounterparts(resolved.candidates);
  if (archived.length > 0) return { kind: "historicalActivePath", raw, resolved, archived };
  const migrated = migratedCounterparts(resolved.candidates, item, resolved.target);
  const migratedMatches = migrated.filter((candidate) => fs.existsSync(candidate));
  if (migratedMatches.length === 1) {
    return { kind: "migratedLocalPath", raw, resolved, migrated: migratedMatches };
  }
  if (migratedMatches.length > 1) {
    return { kind: "ambiguousLocal", raw, resolved: { ...resolved, matches: migratedMatches } };
  }
  return { kind: "missingLocal", raw, resolved };
}

export function validateWorkItem(file, { owner, revision } = {}) {
  const item = readWorkItem(file);
  const errors = [];
  const warnings = [];
  const strictLifecycle = item.data.schemaVersion === 2;
  const required = [
    "schemaVersion",
    "id",
    "title",
    "projectId",
    "status",
    "ownerThread",
    "createdAt",
    "updatedAt",
    "revision",
    "staleAfterDays",
    "kbRefs",
    "relatedItems",
  ];
  for (const key of required) {
    if (item.data[key] === undefined || item.data[key] === "") errors.push(`missing frontmatter: ${key}`);
  }
  if (!SUPPORTED_SCHEMA_VERSIONS.has(item.data.schemaVersion)) {
    errors.push("schemaVersion must be 1 (legacy) or 2 (strict lifecycle)");
  }
  if (!/^WI-\d{8}-[a-z0-9-]+$/.test(String(item.data.id || ""))) {
    errors.push("id must match WI-YYYYMMDD-slug");
  }
  if (!VALID_STATUSES.has(item.data.status)) errors.push(`invalid status: ${item.data.status}`);
  if (!Number.isInteger(item.data.revision) || item.data.revision < 1) {
    errors.push("revision must be a positive integer");
  }
  if (!Number.isInteger(item.data.staleAfterDays) || item.data.staleAfterDays < 1) {
    errors.push("staleAfterDays must be a positive integer");
  }
  if (!Array.isArray(item.data.kbRefs)) errors.push("kbRefs must be an array");
  if (!Array.isArray(item.data.relatedItems)) errors.push("relatedItems must be an array");
  if (Number.isNaN(Date.parse(item.data.createdAt))) errors.push("createdAt must be parseable");
  if (Number.isNaN(Date.parse(item.data.updatedAt))) errors.push("updatedAt must be parseable");
  if (owner && item.data.ownerThread !== owner) {
    errors.push(`owner conflict: file owner is ${item.data.ownerThread}`);
  }
  if (revision !== undefined && Number(item.data.revision) !== Number(revision)) {
    errors.push(`revision conflict: file revision is ${item.data.revision}`);
  }

  const snapshot = extractSection(item.markdown, "当前快照");
  const snapshotCount = countBullets(snapshot);
  if (snapshotCount > MAX_SNAPSHOT_ITEMS) {
    errors.push(`snapshot item count ${snapshotCount} exceeds ${MAX_SNAPSHOT_ITEMS}`);
  }
  const snapshotHeadings = [
    ["已确认事实"],
    ["假设", "当前假设"],
    ["待验证"],
    ["下一步 / 阻塞", "下一步阻塞"],
  ];
  for (const aliases of snapshotHeadings) {
    if (!aliases.some((subheading) => snapshot.includes(`### ${subheading}`))) {
      warnings.push(`snapshot subsection missing: ${aliases[0]}`);
    }
  }

  const events = parseEvents(item.markdown);
  if (events.length > MAX_EVENTS) errors.push(`event count ${events.length} exceeds ${MAX_EVENTS}`);
  for (let index = 0; index < events.length; index += 1) {
    if (events[index].time === null) errors.push(`event ${index + 1} has invalid at value`);
    if (index > 0 && events[index - 1].time !== null && events[index].time !== null) {
      if (events[index - 1].time < events[index].time) errors.push("events must be newest-first");
    }
  }

  const previousOwner = item.data.previousOwnerThread;
  const hasPreviousOwner =
    previousOwner !== undefined && previousOwner !== "" && String(previousOwner).toLowerCase() !== "none";
  const takeoverRef = item.data.ownerTakeoverRef;
  if (hasPreviousOwner && (takeoverRef === undefined || takeoverRef === "")) {
    errors.push("previousOwnerThread requires ownerTakeoverRef");
  }
  if (takeoverRef !== undefined && takeoverRef !== "") {
    const takeover = resolveLocalTarget(takeoverRef, item);
    if (!takeover.target) {
      errors.push("ownerTakeoverRef must be a parseable local Markdown path with an anchor");
    } else if (!/\.md$/i.test(takeover.target.pathPart) || !takeover.target.anchor) {
      errors.push("ownerTakeoverRef must target a local Markdown file and anchor");
    } else if (takeover.matches.length === 0) {
      errors.push(`ownerTakeoverRef file not found: ${takeover.target.pathPart}`);
    } else if (takeover.matches.length > 1) {
      errors.push(`ownerTakeoverRef resolves ambiguously: ${takeover.target.pathPart}`);
    } else if (!markdownHasAnchor(takeover.matches[0], takeover.target.anchor)) {
      errors.push(`ownerTakeoverRef anchor not found: #${takeover.target.anchor}`);
    }
  }

  const evidenceCounts = {
    none: 0,
    command: 0,
    localFile: 0,
    historicalActivePath: 0,
    migratedLocalPath: 0,
    opaque: 0,
    missingLocal: 0,
    ambiguousLocal: 0,
  };
  const legacyMissing = [];
  const historicalActive = [];
  const migratedLocal = [];
  for (const event of events) {
    for (const evidenceRef of event.evidenceRefs) {
      const classified = classifyEvidenceRef(evidenceRef, item);
      evidenceCounts[classified.kind] += 1;
      if (classified.kind === "historicalActivePath") historicalActive.push(classified.raw);
      if (classified.kind === "migratedLocalPath") migratedLocal.push(classified.raw);
      if (classified.kind === "missingLocal" || classified.kind === "ambiguousLocal") {
        if (strictLifecycle) {
          const reason = classified.kind === "ambiguousLocal" ? "resolves ambiguously" : "not found";
          errors.push(`event evidenceRef local file ${reason}: ${classified.raw}`);
        } else {
          legacyMissing.push(classified.raw);
        }
      }
    }
  }
  if (historicalActive.length > 0) {
    warnings.push(
      `historical active evidenceRefs resolved via archive compatibility: ${historicalActive.length}`,
    );
  }
  if (migratedLocal.length > 0) {
    warnings.push(
      `migrated evidenceRefs resolved via explicit path mapping: ${migratedLocal.length}`,
    );
  }
  if (legacyMissing.length > 0) {
    warnings.push(`legacy evidenceRefs not found or ambiguous: ${legacyMissing.length}`);
  }

  const validation = extractSection(item.markdown, "实际验证");
  const validationLines = meaningfulLines(validation);
  const fieldState = extractSection(item.markdown, "现场工程状态");
  const kbImpact = extractSection(item.markdown, "KB 回灌候选");
  const handoff = extractSection(item.markdown, "接力信息");
  if (item.data.status === "done" || item.data.status === "archived") {
    if (validationLines.length === 0) errors.push("done/archived requires actual validation records");
    if (!/(未覆盖|残余|风险|剩余|既有|仍|not covered|residual)/i.test(validation)) {
      errors.push("done/archived requires uncovered items or residual risk");
    }
    if (meaningfulLines(fieldState).length === 0) errors.push("done/archived requires final field state");
    if (meaningfulLines(kbImpact).length === 0) errors.push("done/archived requires KB impact");
    if (meaningfulLines(handoff).length === 0) errors.push("done/archived requires handoff information");
  }
  if (item.data.status === "archived") {
    if (snapshotCount === 0) errors.push("archived requires final snapshot");
    if (!item.file.includes(`${path.sep}archive${path.sep}`)) warnings.push("archived item is not under archive/");
    const archivedEvents = events.filter((event) => event.type === "archived");
    const latestArchived = archivedEvents[0];
    if (!latestArchived) {
      const message = "archived status requires an archived event";
      if (strictLifecycle) errors.push(message);
      else warnings.push(`legacy lifecycle: ${message}`);
    } else if (latestArchived.actor !== item.data.ownerThread) {
      const message = `latest archived event actor must equal ownerThread: ${item.data.ownerThread}`;
      if (strictLifecycle) errors.push(message);
      else warnings.push(`legacy lifecycle: ${message}`);
    }
    if (strictLifecycle && latestArchived) {
      const archivedIndex = events.indexOf(latestArchived);
      const doneBeforeArchive = events.some(
        (event, index) => event.type === "done" && index > archivedIndex,
      );
      if (!doneBeforeArchive) errors.push("schemaVersion 2 archived item requires done -> archived event order");
    }
  }

  return {
    ok: errors.length === 0,
    file: item.file,
    metadata: item.data,
    compatibility: strictLifecycle ? "strict-v2" : "legacy-v1",
    counts: { snapshotItems: snapshotCount, events: events.length, evidenceRefs: evidenceCounts },
    errors,
    warnings,
  };
}

function quoteYaml(value) {
  return JSON.stringify(String(value));
}

function replaceFrontmatterValue(markdown, key, value) {
  const pattern = new RegExp(`^${key}:.*$`, "m");
  if (!pattern.test(markdown)) return markdown;
  const rendered = typeof value === "number" ? String(value) : quoteYaml(value);
  return markdown.replace(pattern, `${key}: ${rendered}`);
}

function replaceAllLiteral(markdown, token, value) {
  return markdown.replaceAll(token, () => String(value));
}

export function createWorkItem({
  workspace = DEFAULT_WORKSPACE,
  templatePath,
  id,
  title,
  projectId,
  ownerThread,
  parentThread = "none",
  now = new Date().toISOString(),
} = {}) {
  const resolvedWorkspace = normalizeFsPath(workspace);
  const resolvedTemplate = templatePath
    ? normalizeFsPath(templatePath)
    : path.join(resolvedWorkspace, "work-items", "templates", "work-item.md");
  const errors = [];

  if (!id) errors.push("missing create field: id");
  if (!title) errors.push("missing create field: title");
  if (!projectId) errors.push("missing create field: projectId");
  if (!ownerThread) errors.push("missing create field: ownerThread");
  if (id && !/^WI-\d{8}-[a-z0-9-]+$/.test(String(id))) {
    errors.push("id must match WI-YYYYMMDD-slug");
  }
  if (Number.isNaN(Date.parse(now))) errors.push("now must be parseable");
  if (!fs.existsSync(resolvedTemplate)) errors.push(`template not found: ${resolvedTemplate}`);
  if (errors.length > 0) {
    return { ok: false, created: false, workspace: resolvedWorkspace, template: resolvedTemplate, errors };
  }

  const template = fs.readFileSync(resolvedTemplate, "utf8");
  const templateFrontmatter = parseFrontmatter(template).data;
  if (templateFrontmatter.schemaVersion !== 2) {
    return {
      ok: false,
      created: false,
      workspace: resolvedWorkspace,
      template: resolvedTemplate,
      errors: [
        `refusing legacy template schemaVersion ${templateFrontmatter.schemaVersion ?? "missing"}; new Work Items require schemaVersion 2`,
      ],
    };
  }

  const file = path.join(resolvedWorkspace, "work-items", "active", `${id}.md`);
  if (fs.existsSync(file)) {
    return {
      ok: false,
      created: false,
      workspace: resolvedWorkspace,
      template: resolvedTemplate,
      file,
      errors: [`Work Item already exists: ${file}`],
    };
  }

  let markdown = template;
  markdown = replaceFrontmatterValue(markdown, "schemaVersion", 2);
  markdown = replaceFrontmatterValue(markdown, "id", id);
  markdown = replaceFrontmatterValue(markdown, "title", title);
  markdown = replaceFrontmatterValue(markdown, "projectId", projectId);
  markdown = replaceFrontmatterValue(markdown, "status", "active");
  markdown = replaceFrontmatterValue(markdown, "ownerThread", ownerThread);
  markdown = replaceFrontmatterValue(markdown, "parentThread", parentThread || "none");
  markdown = replaceFrontmatterValue(markdown, "createdAt", now);
  markdown = replaceFrontmatterValue(markdown, "updatedAt", now);
  markdown = replaceFrontmatterValue(markdown, "revision", 1);
  markdown = replaceAllLiteral(markdown, "WI-YYYYMMDD-project-slug", id);
  markdown = replaceAllLiteral(markdown, "<任务标题>", title);
  markdown = replaceAllLiteral(markdown, "<project-id>", projectId);
  markdown = replaceAllLiteral(markdown, "<owner-thread-id-or-name>", ownerThread);
  markdown = replaceAllLiteral(markdown, "<optional-parent-thread-or-none>", parentThread || "none");
  markdown = replaceAllLiteral(markdown, "YYYY-MM-DDTHH:mm:ss+08:00", now);

  const renderedFrontmatter = parseFrontmatter(markdown).data;
  if (renderedFrontmatter.schemaVersion !== 2) {
    return {
      ok: false,
      created: false,
      workspace: resolvedWorkspace,
      template: resolvedTemplate,
      file,
      errors: ["rendered Work Item is not schemaVersion 2"],
    };
  }

  fs.mkdirSync(path.dirname(file), { recursive: true });
  let createdFile = false;
  try {
    fs.writeFileSync(file, markdown, { encoding: "utf8", flag: "wx" });
    createdFile = true;
    const validation = validateWorkItem(file, { owner: ownerThread, revision: 1 });
    if (!validation.ok) {
      fs.unlinkSync(file);
      createdFile = false;
      return {
        ok: false,
        created: false,
        workspace: resolvedWorkspace,
        template: resolvedTemplate,
        file,
        errors: ["created content failed validation", ...validation.errors],
        validation,
      };
    }
    return {
      ok: true,
      created: true,
      workspace: resolvedWorkspace,
      template: resolvedTemplate,
      file,
      schemaVersion: 2,
      validation,
    };
  } catch (error) {
    if (createdFile && fs.existsSync(file)) fs.unlinkSync(file);
    return {
      ok: false,
      created: false,
      workspace: resolvedWorkspace,
      template: resolvedTemplate,
      file,
      errors: [`create failed: ${error.message}`],
    };
  }
}

function splitEventBlocks(section) {
  const lines = section.split(/\r?\n/);
  const blocks = [];
  let current = null;
  for (const line of lines) {
    if (/^-\s+at:\s*/.test(line)) {
      if (current) blocks.push(current);
      current = [line];
    } else if (current) {
      current.push(line);
    }
  }
  if (current) blocks.push(current);
  return blocks.map((block) => block.join("\n").replace(/\s+$/, ""));
}

function compressEventSection(section) {
  const blocks = splitEventBlocks(section);
  if (blocks.length <= MAX_EVENTS) return section;
  const kept = blocks.slice(0, MAX_EVENTS - 1);
  const compressed = blocks.slice(MAX_EVENTS - 1);
  const firstCompressedAt =
    (compressed[0].match(/^-\s+at:\s*(.+)\s*$/m) || [null, new Date().toISOString()])[1]
      .replace(/^["']|["']$/g, "");
  const milestone = [
    `- at: ${firstCompressedAt}`,
    '  actor: "work-item-continuity"',
    "  type: snapshot",
    `  summary: ${quoteYaml(`Compressed ${compressed.length} older event(s) into a milestone.`)}`,
    "  evidenceRefs:",
    "    - none",
  ].join("\n");
  return [...kept, milestone].join("\n");
}

export function appendEventMarkdown(markdown, event) {
  const evidenceRefs = event.evidenceRefs?.length ? event.evidenceRefs : ["none"];
  const block = [
    `- at: ${event.at}`,
    `  actor: ${quoteYaml(event.actor)}`,
    `  type: ${event.type}`,
    `  summary: ${quoteYaml(event.summary)}`,
    "  evidenceRefs:",
    ...evidenceRefs.map((ref) => `    - ${quoteYaml(ref)}`),
  ].join("\n");

  if (!/^## 事件日志\s*$/m.test(markdown)) {
    return `${markdown.replace(/\s+$/, "")}\n\n## 事件日志\n${block}\n`;
  }
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === "## 事件日志");
  const before = lines.slice(0, start + 1).join("\n");
  const section = lines.slice(start + 1).join("\n").replace(/^\s*\n/, "");
  const updatedSection = compressEventSection(`${block}\n${section}`.trim());
  return `${before}\n${updatedSection}\n`;
}

export function updateWorkItem(file, options) {
  const current = readWorkItem(file);
  const expectedRevision = options.expectRevision ?? options.revision;
  const validation = validateWorkItem(file, {
    owner: options.owner,
    revision: expectedRevision,
  });
  if (!validation.ok) {
    return { ok: false, changed: false, validation };
  }

  let markdown = current.markdown;
  const nextRevision = Number(current.data.revision) + 1;
  const now = options.now || new Date().toISOString();
  markdown = replaceFrontmatterValue(markdown, "updatedAt", now);
  markdown = replaceFrontmatterValue(markdown, "revision", nextRevision);
  if (options.status) markdown = replaceFrontmatterValue(markdown, "status", options.status);
  if (options.event) {
    markdown = appendEventMarkdown(markdown, {
      at: now,
      actor: options.owner,
      type: options.event.type,
      summary: options.event.summary,
      evidenceRefs: options.event.evidenceRefs || [],
    });
  }

  if (options.dryRun) {
    return {
      ok: true,
      changed: true,
      dryRun: true,
      nextRevision,
      markdown,
      validation,
    };
  }

  const temp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.tmp`);
  fs.writeFileSync(temp, markdown, "utf8");
  fs.renameSync(temp, file);
  const nextValidation = validateWorkItem(file);
  return { ok: nextValidation.ok, changed: true, nextRevision, validation: nextValidation };
}

export function toPublicJson(value) {
  return JSON.stringify(value, null, 2);
}
