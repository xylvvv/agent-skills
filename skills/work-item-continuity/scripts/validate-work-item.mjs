#!/usr/bin/env node
import { parseArgs, toPublicJson, validateWorkItem } from "./lib/work-item-lib.mjs";

const args = parseArgs(process.argv.slice(2));
const files = []
  .concat(args.file || [])
  .concat(args._ || [])
  .filter(Boolean);

if (files.length === 0) {
  console.error("Usage: validate-work-item.mjs --file <work-item.md> [--owner <owner>] [--revision <n>]");
  process.exit(2);
}

const results = files.map((file) =>
  validateWorkItem(file, {
    owner: args.owner,
    revision: args.revision,
  }),
);
console.log(toPublicJson(results.length === 1 ? results[0] : results));
if (results.some((result) => !result.ok)) process.exit(1);
