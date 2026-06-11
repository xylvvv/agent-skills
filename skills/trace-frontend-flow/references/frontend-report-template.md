# Frontend Report Template

Write concise, evidence-first reports. Use Mermaid for user flow and component/state diagrams inside Markdown reports.

## Output Location

Write each report set to `<output-root>/<flow-slug>/frontend/<project-slug>/`. Record the selected flow and project names in the scope section. Do not combine independent flows or multiple frontend applications into one report set.

## Required Sections

1. Analysis Scope and Assumptions
2. Route/Page Coverage Matrix
3. User Flow Breakdown
4. Component Hierarchy and Data Flow
5. State Ownership and Cache Behavior
6. API Calls and Backend Boundaries
7. UI States and Error Handling
8. Permissions, Feature Flags, and Visibility Rules
9. Diagram Validation Result
10. Open Questions and Unconfirmed Flows

## Coverage Matrix Columns

| Route/Page | Trigger | Main Component | Flow Status | Evidence | Notes |
| --- | --- | --- | --- | --- | --- |

Flow status values: `expanded`, `partially expanded`, `not expanded`.

## Flow Step Columns

| Step | Behavior | Evidence | Evidence Type | Confidence | Notes |
| --- | --- | --- | --- | --- | --- |

## Diagram Guidance

- `user-flow.mmd`: Mermaid `flowchart TD` for the user-visible workflow.
- `component-data-flow.mmd`: Mermaid `flowchart TD` for components, stores, hooks, and data ownership.
- `api-interaction.puml`: PlantUML sequence diagram only when API timing or cross-boundary details matter.
- The report may embed Mermaid code blocks directly; do not embed PlantUML in the report body unless the user explicitly asks.
