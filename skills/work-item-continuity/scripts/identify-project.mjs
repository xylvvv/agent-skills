#!/usr/bin/env node
import { DEFAULT_WORKSPACE, identifyProject, parseArgs, toPublicJson } from "./lib/work-item-lib.mjs";

const args = parseArgs(process.argv.slice(2));
const result = identifyProject({
  cwd: args.cwd || process.cwd(),
  workspace: args.workspace || DEFAULT_WORKSPACE,
  mappingPath: args.mapping,
});

if (args.json === false) {
  console.log(result.projectId || "ambiguous");
} else {
  console.log(toPublicJson(result));
}
