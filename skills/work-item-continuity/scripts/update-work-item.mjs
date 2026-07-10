#!/usr/bin/env node
import { parseArgs, toPublicJson, updateWorkItem, validateWorkItem } from "./lib/work-item-lib.mjs";

const args = parseArgs(process.argv.slice(2));
const file = args.file || args._[0];

if (!file) {
  console.error("Usage: update-work-item.mjs --file <work-item.md> --owner <owner> --expect-revision <n> [--append-event <type> --summary <text>] [--status <status>] [--dry-run] [--validate-only]");
  process.exit(2);
}

if (args["validate-only"]) {
  const result = validateWorkItem(file, {
    owner: args.owner,
    revision: args["expect-revision"] || args.revision,
  });
  console.log(toPublicJson(result));
  process.exit(result.ok ? 0 : 1);
}

if (!args.owner || !(args["expect-revision"] || args.revision)) {
  console.error("Writes require --owner and --expect-revision.");
  process.exit(2);
}

const evidence = []
  .concat(args.evidence || [])
  .concat(args["evidence-ref"] || [])
  .filter(Boolean);

const eventType = args["append-event"] || args.eventType;
const result = updateWorkItem(file, {
  owner: args.owner,
  expectRevision: args["expect-revision"] || args.revision,
  status: args.status,
  dryRun: Boolean(args["dry-run"]),
  event: eventType
    ? {
        type: eventType,
        summary: args.summary || "",
        evidenceRefs: evidence,
      }
    : null,
});

console.log(toPublicJson(result.dryRun ? { ...result, markdown: undefined } : result));
process.exit(result.ok ? 0 : 1);
