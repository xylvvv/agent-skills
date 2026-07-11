#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  DEFAULT_WORKSPACE,
  findWorkItems,
  identifyProject,
  normalizeRemote,
  parseFrontmatter,
  parseEvents,
  updateWorkItem,
  validateWorkItem,
} from "./lib/work-item-lib.mjs";

function git(cwd, args) {
  const result = spawnSync("git", ["-C", cwd, ...args], {
    encoding: "utf8",
    maxBuffer: 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  }
  return result.stdout.trim();
}

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, "utf8");
}

function makeRepo(root, remote) {
  fs.mkdirSync(root, { recursive: true });
  git(root, ["init", "-q"]);
  git(root, ["config", "user.email", "test@example.com"]);
  git(root, ["config", "user.name", "Work Item Test"]);
  write(path.join(root, "README.md"), "# fixture\n");
  git(root, ["add", "README.md"]);
  git(root, ["commit", "-q", "-m", "init"]);
  if (remote) git(root, ["remote", "add", "origin", remote]);
}

function mappingYaml(paths) {
  return `schemaVersion: 1
projects:
  - id: single
    displayName: Single
    kind: single-repo
    kbRoot: Single
    entry: Single/00-entry.md
    roots:
      - ${paths.single}
    remotes:
      - github.com/example/single
  - id: multi
    displayName: Multi
    kind: multi-repo
    kbRoot: Multi
    entry: Multi/00-entry.md
    roots:
      - ${paths.multiA}
      - ${paths.multiB}
    remotes:
      - github.com/example/multi-a
      - github.com/example/multi-b
  - id: nongit
    displayName: Non Git
    kind: non-git
    kbRoot: NonGit
    entry: NonGit/00-entry.md
    roots:
      - ${paths.nongit}
    remotes:
    references:
  - id: refowner
    displayName: Reference Owner
    kind: multi-repo
    kbRoot: Ref
    entry: Ref/00-entry.md
    roots:
      - ${paths.refExec}
    remotes:
      - github.com/example/ref-exec
    references:
      - ${paths.reference}
`;
}

function eventBlock(count) {
  const lines = [];
  for (let index = 0; index < count; index += 1) {
    const minute = String(59 - index).padStart(2, "0");
    lines.push(`- at: 2026-06-10T10:${minute}:00+08:00
  actor: "owner-a"
  type: validation
  summary: "event ${index + 1}"
  evidenceRefs:
    - "Command: fixture"`);
  }
  return lines.join("\n");
}

function snapshot(count = 4) {
  const bullets = Array.from({ length: count }, (_, index) => `- fact ${index + 1}`).join("\n");
  return `## 当前快照
### 已确认事实
${bullets}

### 假设

### 待验证

### 下一步 / 阻塞
`;
}

function workItem({
  id = "WI-20260610-p2c-good",
  title = "Good item",
  schemaVersion = 1,
  status = "active",
  owner = "owner-a",
  previousOwner,
  ownerTakeoverRef,
  revision = 1,
  snapshotCount = 4,
  events = 2,
  eventMarkdown,
  validation = "- 2026-06-10T10:00:00+08:00 `npm test`: pass；未覆盖项：none；残余风险：none。",
} = {}) {
  return `---
schemaVersion: ${schemaVersion}
id: ${id}
title: ${title}
projectId: p2c
status: ${status}
ownerThread: "${owner}"
${previousOwner ? `previousOwnerThread: "${previousOwner}"\n` : ""}${ownerTakeoverRef ? `ownerTakeoverRef: "${ownerTakeoverRef}"\n` : ""}parentThread: "none"
createdAt: 2026-06-10T10:00:00+08:00
updatedAt: 2026-06-10T10:00:00+08:00
revision: ${revision}
staleAfterDays: 14
kbRefs: []
relatedItems: []
---

# ${title}

## 目标与边界
- 目标：fixture
- 非目标：none
- 完成定义：fixture

${snapshot(snapshotCount)}

## 现场工程状态
- repoRoot: /tmp/fixture
- gitCommonDir: /tmp/fixture/.git
- remote: github.com/example/fixture
- branch: main
- HEAD: abc123
- dirty: clean
- observedAt: 2026-06-10T10:00:00+08:00

## Evidence Refs
- fixture

## 实际验证
${validation}

## KB 回灌候选
- none

## 接力信息
- none

## 事件日志
${eventMarkdown || eventBlock(events)}
`;
}

function lifecycleEvents({ owner = "owner-a", archivedActor = owner, evidenceRef = "none", done = true } = {}) {
  return `- at: 2026-06-10T12:00:00+08:00
  actor: "${archivedActor}"
  type: archived
  summary: "archived"
  evidenceRefs:
    - "${evidenceRef}"
${done ? `- at: 2026-06-10T11:00:00+08:00
  actor: "${owner}"
  type: done
  summary: "done"
  evidenceRefs:
    - "Command: fixture"
` : ""}- at: 2026-06-10T10:00:00+08:00
  actor: "${owner}"
  type: created
  summary: "created"
  evidenceRefs:
    - none`;
}

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "wic-test-"));
const workspace = path.join(temp, "KB", "_工作区");
const active = path.join(workspace, "work-items", "active");
const archive = path.join(workspace, "work-items", "archive");
fs.mkdirSync(active, { recursive: true });
fs.mkdirSync(archive, { recursive: true });
write(path.join(workspace, "00-说明.md"), "# Workspace\n\n## 最近维护\n- fixture\n");

const sourceTemplate = path.join(DEFAULT_WORKSPACE, "work-items", "templates", "work-item.md");
assert.equal(fs.existsSync(sourceTemplate), true, "default Work Item template exists");
const template = fs.readFileSync(sourceTemplate, "utf8");
assert.equal(parseFrontmatter(template).data.schemaVersion, 2, "default Work Item template is v2");
const tempTemplate = path.join(workspace, "work-items", "templates", "work-item.md");
write(tempTemplate, template);

const createScript = path.join(import.meta.dirname, "create-work-item.mjs");
const createdId = "WI-20260710-projectless-created-v2";
const createResult = spawnSync(
  process.execPath,
  [
    createScript,
    "--workspace",
    workspace,
    "--id",
    createdId,
    "--title",
    "Created v2 fixture",
    "--project",
    "projectless",
    "--owner",
    "owner-create",
    "--now",
    "2026-07-10T10:00:00+08:00",
  ],
  { encoding: "utf8" },
);
assert.equal(createResult.status, 0, `create script succeeds: ${createResult.stderr}`);
const createdResult = JSON.parse(createResult.stdout);
assert.equal(createdResult.schemaVersion, 2, "create script reports v2");
assert.equal(createdResult.validation.compatibility, "strict-v2", "created item validates as strict v2");
const createdFile = path.join(active, `${createdId}.md`);
assert.equal(parseFrontmatter(fs.readFileSync(createdFile, "utf8")).data.schemaVersion, 2, "created file is v2");

const legacyTemplate = path.join(workspace, "work-items", "templates", "legacy-work-item.md");
write(legacyTemplate, template.replace(/^schemaVersion: 2$/m, "schemaVersion: 1"));
const rejectedId = "WI-20260710-projectless-rejected-v1";
const legacyCreate = spawnSync(
  process.execPath,
  [
    createScript,
    "--workspace",
    workspace,
    "--template",
    legacyTemplate,
    "--id",
    rejectedId,
    "--title",
    "Rejected legacy template",
    "--project",
    "projectless",
    "--owner",
    "owner-create",
    "--now",
    "2026-07-10T10:00:00+08:00",
  ],
  { encoding: "utf8" },
);
assert.equal(legacyCreate.status, 1, "create script rejects a v1 template");
assert.match(legacyCreate.stdout, /refusing legacy template schemaVersion 1/, "v1 rejection is explicit");
assert.equal(fs.existsSync(path.join(active, `${rejectedId}.md`)), false, "v1 item is not created");

let createdLifecycle = fs.readFileSync(createdFile, "utf8");
createdLifecycle = createdLifecycle
  .replace(/^status: "?active"?$/m, "status: archived")
  .replace("### 已确认事实\n-", "### 已确认事实\n- created through v2 script")
  .replace(
    "## 实际验证\n- 未执行；done 前必须补充实际命令 / 检查、结果、未覆盖项和残余风险。",
    "## 实际验证\n- fixture validation pass；未覆盖项：none；残余风险：none。",
  )
  .replace(/## 事件日志[\s\S]*$/, `## 事件日志\n${lifecycleEvents({ owner: "owner-create" })}\n`);
const createdArchiveFile = path.join(archive, `${createdId}.md`);
write(createdArchiveFile, createdLifecycle);
fs.unlinkSync(createdFile);
assert.equal(validateWorkItem(createdArchiveFile).ok, true, "created v2 done -> archived lifecycle passes");

const createdMissingDone = path.join(archive, "created-v2-missing-done.md");
write(
  createdMissingDone,
  createdLifecycle.replace(
    /## 事件日志[\s\S]*$/,
    `## 事件日志\n${lifecycleEvents({ owner: "owner-create", done: false })}\n`,
  ),
);
assert.match(
  validateWorkItem(createdMissingDone).errors.join("\n"),
  /requires done -> archived event order/,
  "created v2 lifecycle without done fails",
);

const createdActorMismatch = path.join(archive, "created-v2-actor-mismatch.md");
write(
  createdActorMismatch,
  createdLifecycle.replace(
    /## 事件日志[\s\S]*$/,
    `## 事件日志\n${lifecycleEvents({ owner: "owner-create", archivedActor: "owner-other" })}\n`,
  ),
);
assert.match(
  validateWorkItem(createdActorMismatch).errors.join("\n"),
  /latest archived event actor must equal ownerThread/,
  "created v2 lifecycle with wrong archived actor fails",
);

const createdInvalidTakeover = path.join(archive, "created-v2-invalid-takeover.md");
write(
  createdInvalidTakeover,
  createdLifecycle.replace(
    'ownerThread: "owner-create"',
    'ownerThread: "owner-create"\npreviousOwnerThread: "owner-old"\nownerTakeoverRef: "KB/_工作区/不存在.md#最近维护"',
  ),
);
assert.match(
  validateWorkItem(createdInvalidTakeover).errors.join("\n"),
  /ownerTakeoverRef file not found/,
  "created v2 lifecycle with invalid takeover reference fails",
);

const paths = {
  single: path.join(temp, "repos", "single"),
  multiA: path.join(temp, "repos", "multi-a"),
  multiB: path.join(temp, "repos", "multi-b"),
  nongit: path.join(temp, "non-git"),
  refExec: path.join(temp, "repos", "ref-exec"),
  reference: path.join(temp, "repos", "reference"),
};
makeRepo(paths.single, "git@github.com:example/single.git");
makeRepo(paths.multiA, "https://github.com/example/multi-a.git");
makeRepo(paths.multiB, "https://github.com/example/multi-b.git");
makeRepo(paths.refExec, "https://github.com/example/ref-exec.git");
makeRepo(paths.reference, "https://github.com/example/reference.git");
fs.mkdirSync(paths.nongit, { recursive: true });
write(path.join(workspace, "项目映射.yaml"), mappingYaml(paths));

const single = identifyProject({ cwd: paths.single, workspace });
assert.equal(single.projectId, "single", "single-repo project identification");

const multi = identifyProject({ cwd: path.join(paths.multiB), workspace });
assert.equal(multi.projectId, "multi", "multi-repo project identification");

const worktreePath = path.join(temp, "repos", "multi-a-worktree");
git(paths.multiA, ["worktree", "add", "-q", "-b", "wic-test-worktree", worktreePath]);
const worktree = identifyProject({ cwd: worktreePath, workspace });
assert.equal(worktree.projectId, "multi", "worktree project identification");
assert.ok(worktree.identity.gitCommonDir, "worktree common dir captured");
assert.notEqual(
  worktree.identity.gitCommonDir,
  path.join(worktreePath, ".git"),
  "worktree common dir is not mistaken for the worktree root .git file",
);

const nongit = identifyProject({ cwd: paths.nongit, workspace });
assert.equal(nongit.projectId, "nongit", "non-git directory identification");

const projectlessDir = path.join(temp, "unmapped");
fs.mkdirSync(projectlessDir);
const projectless = identifyProject({ cwd: projectlessDir, workspace });
assert.equal(projectless.projectId, "projectless", "projectless identification");

const reference = identifyProject({ cwd: paths.reference, workspace });
assert.equal(reference.projectId, "projectless", "reference repo does not become execution project");
assert.equal(reference.relationship, "reference", "reference relationship reported");

write(path.join(active, "WI-20260610-p2c-good-a.md"), workItem({ title: "Duplicate title" }));
write(
  path.join(active, "WI-20260610-p2c-good-b.md"),
  workItem({ id: "WI-20260610-p2c-good-b", title: "Duplicate title" }),
);
const found = findWorkItems({ workspace, projectId: "p2c", includeArchive: true });
assert.equal(found.duplicates.length, 1, "duplicate Work Item discovery");

const goodFile = path.join(active, "WI-20260610-p2c-validate-good.md");
write(goodFile, workItem({ id: "WI-20260610-p2c-validate-good" }));
assert.equal(validateWorkItem(goodFile, { owner: "owner-a", revision: 1 }).ok, true, "valid item passes");
assert.equal(validateWorkItem(goodFile, { owner: "owner-b" }).ok, false, "owner conflict");
assert.equal(validateWorkItem(goodFile, { revision: 99 }).ok, false, "revision conflict");

const snapshotOver = path.join(active, "WI-20260610-p2c-snapshot-over.md");
write(snapshotOver, workItem({ id: "WI-20260610-p2c-snapshot-over", snapshotCount: 9 }));
assert.equal(validateWorkItem(snapshotOver).ok, false, "snapshot over limit");

const eventOver = path.join(active, "WI-20260610-p2c-event-over.md");
write(eventOver, workItem({ id: "WI-20260610-p2c-event-over", events: 11 }));
assert.equal(validateWorkItem(eventOver).ok, false, "event over limit");

const doneNoValidation = path.join(active, "WI-20260610-p2c-done-no-validation.md");
write(
  doneNoValidation,
  workItem({
    id: "WI-20260610-p2c-done-no-validation",
    status: "done",
    validation: "",
  }),
);
assert.equal(validateWorkItem(doneNoValidation).ok, false, "done without validation");

const archivedNoSnapshot = path.join(archive, "WI-20260610-p2c-archived-no-snapshot.md");
write(
  archivedNoSnapshot,
  workItem({
    id: "WI-20260610-p2c-archived-no-snapshot",
    status: "archived",
    snapshotCount: 0,
  }),
);
assert.equal(validateWorkItem(archivedNoSnapshot).ok, false, "archived without final snapshot");

const strictArchived = path.join(archive, "WI-20260610-p2c-strict-archived.md");
write(
  strictArchived,
  workItem({
    id: "WI-20260610-p2c-strict-archived",
    schemaVersion: 2,
    status: "archived",
    previousOwner: "owner-old",
    ownerTakeoverRef: "KB/_工作区/00-说明.md#最近维护",
    eventMarkdown: lifecycleEvents({ evidenceRef: "KB/_工作区/00-说明.md" }),
  }),
);
const strictArchivedValidation = validateWorkItem(strictArchived);
assert.equal(strictArchivedValidation.ok, true, "strict archived lifecycle passes");
assert.equal(strictArchivedValidation.compatibility, "strict-v2", "strict profile reported");
assert.equal(strictArchivedValidation.counts.evidenceRefs.command, 1, "command evidence classified");
assert.equal(strictArchivedValidation.counts.evidenceRefs.none, 1, "none evidence classified");
assert.equal(strictArchivedValidation.counts.evidenceRefs.localFile, 1, "local evidence classified");

const strictActorMismatch = path.join(archive, "WI-20260610-p2c-strict-actor-mismatch.md");
write(
  strictActorMismatch,
  workItem({
    id: "WI-20260610-p2c-strict-actor-mismatch",
    schemaVersion: 2,
    status: "archived",
    eventMarkdown: lifecycleEvents({ archivedActor: "owner-old" }),
  }),
);
assert.match(
  validateWorkItem(strictActorMismatch).errors.join("\n"),
  /latest archived event actor must equal ownerThread/,
  "strict archived actor mismatch fails",
);

const legacyActorMismatch = path.join(archive, "WI-20260610-p2c-legacy-actor-mismatch.md");
write(
  legacyActorMismatch,
  workItem({
    id: "WI-20260610-p2c-legacy-actor-mismatch",
    status: "archived",
    eventMarkdown: lifecycleEvents({ archivedActor: "owner-old" }),
  }),
);
const legacyActorValidation = validateWorkItem(legacyActorMismatch);
assert.equal(legacyActorValidation.ok, true, "legacy archived actor mismatch remains compatible");
assert.ok(
  legacyActorValidation.warnings.some((warning) => warning.includes("latest archived event actor")),
  "legacy actor mismatch is explicit warning",
);

const missingTakeoverRef = path.join(active, "WI-20260610-p2c-missing-takeover-ref.md");
write(
  missingTakeoverRef,
  workItem({ id: "WI-20260610-p2c-missing-takeover-ref", previousOwner: "owner-old" }),
);
assert.match(
  validateWorkItem(missingTakeoverRef).errors.join("\n"),
  /previousOwnerThread requires ownerTakeoverRef/,
  "previous owner requires takeover reference",
);

const missingTakeoverAnchor = path.join(active, "WI-20260610-p2c-missing-takeover-anchor.md");
write(
  missingTakeoverAnchor,
  workItem({
    id: "WI-20260610-p2c-missing-takeover-anchor",
    previousOwner: "owner-old",
    ownerTakeoverRef: "KB/_工作区/00-说明.md#不存在",
  }),
);
assert.match(
  validateWorkItem(missingTakeoverAnchor).errors.join("\n"),
  /ownerTakeoverRef anchor not found/,
  "takeover anchor must resolve",
);

const missingTakeoverFile = path.join(active, "WI-20260610-p2c-missing-takeover-file.md");
write(
  missingTakeoverFile,
  workItem({
    id: "WI-20260610-p2c-missing-takeover-file",
    previousOwner: "owner-old",
    ownerTakeoverRef: "KB/_工作区/不存在.md#最近维护",
  }),
);
assert.match(
  validateWorkItem(missingTakeoverFile).errors.join("\n"),
  /ownerTakeoverRef file not found/,
  "takeover Markdown file must resolve",
);

const strictMissingDone = path.join(archive, "WI-20260610-p2c-strict-missing-done.md");
write(
  strictMissingDone,
  workItem({
    id: "WI-20260610-p2c-strict-missing-done",
    schemaVersion: 2,
    status: "archived",
    eventMarkdown: lifecycleEvents({ done: false }),
  }),
);
assert.match(
  validateWorkItem(strictMissingDone).errors.join("\n"),
  /requires done -> archived event order/,
  "strict archive requires prior done event",
);

const strictWrongOrder = path.join(archive, "WI-20260610-p2c-strict-wrong-order.md");
write(
  strictWrongOrder,
  workItem({
    id: "WI-20260610-p2c-strict-wrong-order",
    schemaVersion: 2,
    status: "archived",
    eventMarkdown: `- at: 2026-06-10T12:00:00+08:00
  actor: "owner-a"
  type: done
  summary: "done too late"
  evidenceRefs:
    - none
- at: 2026-06-10T11:00:00+08:00
  actor: "owner-a"
  type: archived
  summary: "archived first"
  evidenceRefs:
    - none`,
  }),
);
assert.match(
  validateWorkItem(strictWrongOrder).errors.join("\n"),
  /requires done -> archived event order/,
  "strict archive rejects archived -> done order",
);

const strictMissingEvidence = path.join(archive, "WI-20260610-p2c-strict-missing-evidence.md");
write(
  strictMissingEvidence,
  workItem({
    id: "WI-20260610-p2c-strict-missing-evidence",
    schemaVersion: 2,
    status: "archived",
    eventMarkdown: lifecycleEvents({ evidenceRef: path.join(temp, "does-not-exist.md") }),
  }),
);
assert.match(
  validateWorkItem(strictMissingEvidence).errors.join("\n"),
  /event evidenceRef local file not found/,
  "strict local evidence must exist",
);

const historicalActiveRef = path.join(archive, "WI-20260610-p2c-historical-active-ref.md");
write(
  historicalActiveRef,
  workItem({
    id: "WI-20260610-p2c-historical-active-ref",
    schemaVersion: 2,
    status: "archived",
    eventMarkdown: lifecycleEvents({
      evidenceRef: "KB/_工作区/work-items/active/WI-20260610-p2c-historical-active-ref.md",
    }),
  }),
);
const historicalActiveValidation = validateWorkItem(historicalActiveRef);
assert.equal(historicalActiveValidation.ok, true, "historical active path remains compatible");
assert.equal(
  historicalActiveValidation.counts.evidenceRefs.historicalActivePath,
  1,
  "historical active path classified",
);
assert.ok(
  historicalActiveValidation.warnings.some((warning) => warning.includes("archive compatibility")),
  "historical active path emits warning",
);

const migratedSource = path.join(temp, "repos", "server", "LEGACY_PLAN.md");
const migratedTarget = path.join(temp, "repos", "server", "docs", "archive", "LEGACY_PLAN.md");
write(migratedTarget, "# Migrated evidence\n");
write(
  path.join(workspace, "evidence-path-migrations.json"),
  JSON.stringify({ version: 1, migrations: { [migratedSource]: migratedTarget } }, null, 2),
);
const migratedEvidenceRef = path.join(archive, "WI-20260610-p2c-migrated-evidence-ref.md");
write(
  migratedEvidenceRef,
  workItem({
    id: "WI-20260610-p2c-migrated-evidence-ref",
    schemaVersion: 2,
    status: "archived",
    eventMarkdown: lifecycleEvents({ evidenceRef: migratedSource }),
  }),
);
const migratedEvidenceValidation = validateWorkItem(migratedEvidenceRef);
assert.equal(migratedEvidenceValidation.ok, true, "explicit migrated evidence path remains valid");
assert.equal(
  migratedEvidenceValidation.counts.evidenceRefs.migratedLocalPath,
  1,
  "migrated evidence path classified",
);
assert.ok(
  migratedEvidenceValidation.warnings.some((warning) => warning.includes("explicit path mapping")),
  "migrated evidence path emits warning",
);
fs.rmSync(migratedTarget);
assert.match(
  validateWorkItem(migratedEvidenceRef).errors.join("\n"),
  /event evidenceRef local file not found/,
  "migrated evidence target must exist",
);

const relocatedRepo = path.join(temp, "relocated-server");
const v2Target = path.join(relocatedRepo, "docs", "archive", "LEGACY_V2.md");
write(v2Target, "# Relocated v2 evidence\n");
write(
  path.join(workspace, "evidence-path-migrations.json"),
  JSON.stringify({
    version: 2,
    repositories: {
      server: {
        root: "/configured/root/is-overridden",
        legacyRootNames: ["lowcode-server"],
      },
    },
    migrations: [
      { repoId: "server", from: "LEGACY_V2.md", to: "docs/archive/LEGACY_V2.md" },
    ],
  }, null, 2),
);
const previousRepoOverride = process.env.WORK_ITEM_REPO_ROOT_SERVER;
process.env.WORK_ITEM_REPO_ROOT_SERVER = relocatedRepo;
const historicalMachinePath = "/Users/another-user/Projects/lowcode-server/LEGACY_V2.md";
const v2EvidenceRef = path.join(archive, "WI-20260610-p2c-migrated-evidence-v2.md");
write(
  v2EvidenceRef,
  workItem({
    id: "WI-20260610-p2c-migrated-evidence-v2",
    schemaVersion: 2,
    status: "archived",
    eventMarkdown: lifecycleEvents({ evidenceRef: historicalMachinePath }),
  }),
);
const v2EvidenceValidation = validateWorkItem(v2EvidenceRef);
assert.equal(v2EvidenceValidation.ok, true, "v2 repo-relative migration survives user and root changes");
assert.equal(v2EvidenceValidation.counts.evidenceRefs.migratedLocalPath, 1, "v2 migration classified");
if (previousRepoOverride === undefined) delete process.env.WORK_ITEM_REPO_ROOT_SERVER;
else process.env.WORK_ITEM_REPO_ROOT_SERVER = previousRepoOverride;

const credentialRepo = path.join(temp, "repos", "credential");
const credentialRemoteInput = [
  "https://",
  "user",
  ":",
  "fake-password-for-redaction",
  "@github.com/Example/Credential.git",
].join("");
makeRepo(credentialRepo, credentialRemoteInput);
const credentialIdentity = identifyProject({ cwd: credentialRepo, workspace });
const credentialRemote = credentialIdentity.identity.remotes[0];
assert.equal(credentialRemote.normalized, "github.com/example/credential", "remote normalized");
assert.equal(credentialRemote.url.includes("fake-password-for-redaction"), false, "remote password redacted");
assert.equal(normalizeRemote("https://token@example.com/org/repo.git"), "example.com/org/repo");

process.env.CODEX_MEMORY_DISABLED = "1";
assert.equal(identifyProject({ cwd: paths.single, workspace }).projectId, "single", "memory-off identify");
assert.equal(validateWorkItem(goodFile).ok, true, "memory-off validate");

const updateFile = path.join(active, "WI-20260610-p2c-update.md");
write(updateFile, workItem({ id: "WI-20260610-p2c-update", events: 10 }));
const update = updateWorkItem(updateFile, {
  owner: "owner-a",
  expectRevision: 1,
  now: "2026-06-10T11:00:00+08:00",
  event: { type: "validation", summary: "new event", evidenceRefs: ["fixture"] },
});
assert.equal(update.ok, true, "update with revision succeeds");
assert.equal(parseEvents(fs.readFileSync(updateFile, "utf8")).length, 10, "update compresses events");

console.log(`ok - work-item-continuity tests passed in ${temp}`);
