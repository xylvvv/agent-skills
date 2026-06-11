# Backend Search Patterns

Use `rg` first when available. Combine framework-specific and generic searches.

## Entry Points

- Java/Spring: `@RestController|@Controller|@RequestMapping|@GetMapping|@PostMapping|@Scheduled|@KafkaListener|@RabbitListener|CommandLineRunner`
- Go: `http.Handle|HandleFunc|router\\.|gin\\.|echo\\.|cobra.Command|cron|Subscribe|Consume`
- Node/Nest/Express: `@Controller|@Get\\(|@Post\\(|router\\.|app\\.(get|post|put|delete)|consumer|subscribe|cron|schedule`
- Python/FastAPI/Django/Celery: `@app\\.|APIRouter|urlpatterns|ViewSet|APIView|@shared_task|celery|beat|cron`
- .NET: `\\[Http(Get|Post|Put|Delete)|ControllerBase|BackgroundService|IHostedService|MassTransit|Consumer`

## Core Flow

- Validation/auth: `validate|validator|authorize|permission|policy|guard|interceptor|middleware`
- Transaction: `transaction|Transactional|UnitOfWork|begin|commit|rollback`
- Persistence: `Repository|DAO|Mapper|Entity|Model|save|insert|update|delete|findBy|select`
- Events/MQ: `publish|emit|send|produce|enqueue|dispatch|topic|exchange|queue|dead.?letter`
- Idempotency/concurrency: `idempot|dedupe|requestId|operationId|lock|mutex|version|optimistic`
- Resilience: `retry|timeout|circuit|fallback|bulkhead|rate.?limit|degrade`

## External Boundaries

- HTTP/RPC: `FeignClient|RestTemplate|WebClient|grpc|protobuf|axios|fetch|http.Client|requests`
- Storage/cache: `redis|cache|s3|oss|blob|bucket`
- Config/contracts: `application.yml|application.yaml|bootstrap.yml|openapi|swagger|proto|avro|asyncapi`
