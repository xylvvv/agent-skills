#!/usr/bin/env node
import {
  DEFAULT_WORKSPACE,
  createWorkItem,
  parseArgs,
  toPublicJson,
} from "./lib/work-item-lib.mjs";

const args = parseArgs(process.argv.slice(2));
const id = args.id || args._[0];
const title = args.title;
const projectId = args.project || args.projectId;
const ownerThread = args.owner || args.ownerThread;

if (!id || !title || !projectId || !ownerThread) {
  console.error(
    "Usage: create-work-item.mjs --id <WI-YYYYMMDD-slug> --title <title> --project <project-id> --owner <owner> [--parent <parent-or-none>] [--workspace <path>] [--template <path>] [--now <ISO timestamp>]",
  );
  process.exit(2);
}

const result = createWorkItem({
  workspace: args.workspace || DEFAULT_WORKSPACE,
  templatePath: args.template,
  id,
  title,
  projectId,
  ownerThread,
  parentThread: args.parent || args.parentThread || "none",
  now: args.now || new Date().toISOString(),
});

console.log(toPublicJson(result));
process.exit(result.ok ? 0 : 1);
