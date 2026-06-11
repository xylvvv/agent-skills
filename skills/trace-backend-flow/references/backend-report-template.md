# Backend Report Template

Write concise, evidence-first reports. Use Markdown tables for coverage and evidence; use Mermaid only when embedding diagrams in the report.

## Output Location

Write each report set to `<output-root>/<flow-slug>/backend/<project-slug>/`. Record the selected flow and project names in the scope section. Do not combine independent flows or multiple backend projects into one report set.

## Required Sections

1. Analysis Scope and Assumptions
2. Entry Coverage Matrix
3. Core Flow Breakdown
4. State Changes and Data Landing Points
5. Internal Component Interactions
6. External Dependencies and Cross-Service Calls
7. Failure Paths and Compensation
8. Consistency and Risk Points
9. Diagram Validation Result
10. Open Questions and Unconfirmed Flows

## Coverage Matrix Columns

| Entry | Trigger | Handler | Flow Status | Evidence | Notes |
| --- | --- | --- | --- | --- | --- |

Flow status values: `expanded`, `partially expanded`, `not expanded`.

## Flow Step Columns

| Step | Behavior | Evidence | Evidence Type | Confidence | Notes |
| --- | --- | --- | --- | --- | --- |

## Diagram Guidance

- `flow-core.puml`: activity diagram with `start`, `stop`, `if/else`, `partition`, and step IDs such as `S1`.
- `system-interaction.puml`: sequence diagram with actors grouped by service/repository boundary where useful.
- Do not add unsupported global styling just to improve appearance.
