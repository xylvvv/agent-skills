#!/usr/bin/env node
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const requiredScalars = [
  "decisionRef",
  "authorizedBy",
  "limits.maxCalls",
  "limits.maxInputTokens",
  "limits.maxOutputTokens",
  "limits.maxTotalTokens",
  "limits.maxCost.amount",
  "limits.maxCost.currency",
  "targetDb.environment",
  "targetDb.database",
  "continuation.onSuccess",
  "continuation.onFailure",
  "continuation.renewalRequired",
];
const requiredArrays = ["scope.runTypes", "scope.models", "scope.samples", "targetDb.writeTables", "stopConditions"];
const positiveNumbers = new Set([
  "limits.maxCalls",
  "limits.maxInputTokens",
  "limits.maxOutputTokens",
  "limits.maxTotalTokens",
  "limits.maxCost.amount",
]);
const continuations = new Set(["stop", "continue-within-remaining-bounds"]);

function get(value, dotted) {
  return dotted.split(".").reduce((current, key) => current?.[key], value);
}

export function validateAuthorization(value) {
  const missing = [];
  for (const field of requiredScalars) {
    const actual = get(value, field);
    if (actual === undefined || actual === null || actual === "") missing.push(field);
    else if (positiveNumbers.has(field) && (typeof actual !== "number" || !Number.isFinite(actual) || actual <= 0)) missing.push(field);
  }
  for (const field of requiredArrays) {
    const actual = get(value, field);
    if (!Array.isArray(actual) || actual.length === 0 || actual.some((item) => item === "" || item === null || item === undefined)) missing.push(field);
  }
  if (!continuations.has(get(value, "continuation.onSuccess"))) missing.push("continuation.onSuccess");
  if (!continuations.has(get(value, "continuation.onFailure"))) missing.push("continuation.onFailure");
  if (typeof get(value, "continuation.renewalRequired") !== "boolean") missing.push("continuation.renewalRequired");
  if (typeof get(value, "limits.maxTotalTokens") === "number" && typeof get(value, "limits.maxInputTokens") === "number" && typeof get(value, "limits.maxOutputTokens") === "number" && get(value, "limits.maxTotalTokens") < get(value, "limits.maxInputTokens") + get(value, "limits.maxOutputTokens")) {
    missing.push("limits.maxTotalTokens");
  }
  return [...new Set(missing)].sort();
}

function main() {
  const file = process.argv[2];
  let value;
  try {
    if (!file) throw new Error("authorizationPackage");
    value = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    console.log(JSON.stringify({ missing: [file ? "authorizationPackage.validJson" : "authorizationPackage"] }));
    process.exitCode = 2;
    return;
  }
  const missing = validateAuthorization(value);
  console.log(JSON.stringify(missing.length ? { missing } : { authorized: true }));
  if (missing.length) process.exitCode = 2;
}

if (pathToFileURL(process.argv[1]).href === import.meta.url) main();
