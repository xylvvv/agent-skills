#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { validateAuthorization } from "./validate-authorization.mjs";

const fixtures = path.resolve(import.meta.dirname, "..", "fixtures");
const read = (name) => JSON.parse(fs.readFileSync(path.join(fixtures, name), "utf8"));

assert.deepEqual(validateAuthorization(read("authorization-valid.json")), []);
assert.deepEqual(validateAuthorization(read("authorization-missing-owner.json")), ["authorizedBy"]);
assert.deepEqual(validateAuthorization(read("authorization-missing-budget.json")), [
  "limits.maxCalls",
  "limits.maxCost.amount",
  "limits.maxCost.currency",
  "limits.maxInputTokens",
  "limits.maxOutputTokens",
  "limits.maxTotalTokens",
]);
assert.deepEqual(validateAuthorization(read("authorization-missing-db.json")), [
  "targetDb.database",
  "targetDb.environment",
  "targetDb.writeTables",
]);
assert.deepEqual(validateAuthorization(read("authorization-missing-stop.json")), ["stopConditions"]);

console.log("Real-chain authorization fixtures passed: 1 positive, 4 negative; no provider or DB access");
