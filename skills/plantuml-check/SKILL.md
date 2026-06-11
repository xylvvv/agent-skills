---
name: plantuml-check
description: Use when validating, syntax-checking, or optionally rendering PlantUML .puml files, especially before claiming generated diagrams are valid or when another skill produces PlantUML artifacts.
---

# PlantUML Check

## Purpose

Use this skill to verify PlantUML `.puml` files with the strongest available local method. Prefer render-level validation when tooling exists, and fall back to explicit static checks when it does not.

## Core Rules

- Validate the `.puml` source; do not use raster image generation as proof that PlantUML syntax is valid.
- Do not send diagram content to a public network service unless the user explicitly allows it.
- Report the validation method used: `plantuml-cli`, `plantuml-jar`, `docker`, `podman`, `kroki`, or `static`.
- If only static validation was possible, state that render-level validation was not completed.

## Quick Start

Run the bundled checker:

```bash
python skills/plantuml-check/scripts/check_plantuml.py docs/code-analysis
python skills/plantuml-check/scripts/check_plantuml.py docs/code-analysis --format svg --out-dir /tmp/puml-check
python skills/plantuml-check/scripts/check_plantuml.py docs/code-analysis --json
```

Use network rendering only when explicitly permitted:

```bash
python skills/plantuml-check/scripts/check_plantuml.py docs/code-analysis \
  --kroki-url http://internal-kroki/render --allow-network
```

## Workflow

1. Identify `.puml` files or directories to validate.
2. Run `scripts/check_plantuml.py` against those paths.
3. Read the method and summary from the output.
4. Treat `render_level_validation=false` as a weaker result, not a failure by itself.
5. Fix failed files before claiming the diagrams are valid.

## Exit Codes

- `0`: all files passed render-level validation or static fallback validation.
- `1`: at least one file failed validation.
- `2`: usage error, missing path, or no `.puml` files found.

## More Detail

See `references/validation-strategy.md` for renderer priority, safety rules, and expected reporting language.
