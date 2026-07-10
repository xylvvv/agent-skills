#!/usr/bin/env node
import {
  DEFAULT_WORKSPACE,
  findWorkItems,
  identifyProject,
  parseArgs,
  toPublicJson,
} from "./lib/work-item-lib.mjs";

const args = parseArgs(process.argv.slice(2));
let projectId = args.project || args.projectId;
if (!projectId && args.cwd) {
  const identified = identifyProject({
    cwd: args.cwd,
    workspace: args.workspace || DEFAULT_WORKSPACE,
    mappingPath: args.mapping,
  });
  if (!identified.ambiguous) projectId = identified.projectId;
}

const result = findWorkItems({
  workspace: args.workspace || DEFAULT_WORKSPACE,
  projectId,
  query: args.query || args.q,
  includeArchive: Boolean(args["include-archive"] || args.archive),
});

console.log(toPublicJson(result));
