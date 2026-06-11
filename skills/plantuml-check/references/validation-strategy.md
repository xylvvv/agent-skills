# PlantUML Validation Strategy

Use the strongest available validator in this order:

1. `plantuml` CLI on `PATH`
2. `java -jar "$PLANTUML_JAR"`
3. Docker image `plantuml/plantuml`
4. Podman image `plantuml/plantuml`
5. Kroki or PlantUML-compatible HTTP service, only with explicit `--allow-network`
6. Static self-check fallback

Docker and Podman are used only when the `plantuml/plantuml` image is already present locally. Do not pull images automatically during validation.

## Static Fallback

Static fallback checks only structural basics:

- file exists and has `.puml` extension
- `@startuml` is present
- `@enduml` is present
- start/end marker counts match
- first `@startuml` appears before the final `@enduml`

Static fallback cannot prove that PlantUML can render the diagram.

## Reporting Language

Use clear wording in reports:

- Render-level pass: `PlantUML render-level validation passed using <method>.`
- Static fallback pass: `Static PlantUML self-check passed; render-level validation was not completed because no renderer was available.`
- Failure: `PlantUML validation failed for <file>: <message>.`

## Security

Do not use public Kroki or remote PlantUML services for internal system diagrams unless the user explicitly approves sending diagram content over the network. Prefer local CLI, jar, Docker, or an internal service.
