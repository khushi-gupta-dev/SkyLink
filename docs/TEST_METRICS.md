# Backend test report

Recorded on 2026-12-16. The following Jest suites completed successfully in the recorded run.

| Service | Test files | Passing tests |
|---|---:|---:|
| API Gateway | 2 | 14 |
| Booking Service | 2 | 10 |
| Flights Service | 2 | 13 |
| Notification Service | 1 | 2 |
| Support Service | 1 | 8 |
| **Total** | **8** | **47** |

The suites exercise authentication and routing, booking and inventory operations, flight catalogue behavior, notification handling, and support responses.

## Run the suites

From each backend service directory, run:

```powershell
npm test
```

To display coverage in the terminal:

```powershell
npm test -- --coverageReporters=text
```

Run the frontend checks from `frontend/`:

```powershell
npm run lint
npm run build
```
