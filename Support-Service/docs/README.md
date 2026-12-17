# Support Service guide

Support Service provides customer product guidance and natural-language flight search. It uses Gemini when configured and local FAQ/search fallbacks for core responses.

## At a glance

- **Default port:** `3003`; Gateway prefix: `/supportService`.
- **HTTP endpoints:** `GET /`, `POST /api/v1/chat`, and `POST /api/v1/assistant`.
- **Access:** Customer requests are authenticated and role-checked by the Gateway.
- **Integrations:** Flights Service REST and optional Google Gemini API.
- **Tests:** 8 tests; see [test report](../../docs/TEST_METRICS.md).

## Run locally

```powershell
npm ci
Copy-Item .env.example .env
npm run dev
npm test
```

`PORT` defaults to `3003`; `FLIGHT_SERVICE` defaults to
`http://localhost:3001`; `GEMINI_MODEL` defaults to `gemini-3.5-flash`.
`GEMINI_API_KEY` enables provider-backed responses and should be configured
server-side.

## Behavior

Chat answers product questions. The assistant validates flight-search details
against the Flights Service catalogue before requesting live results. Search
results are capped at 10. Conversation history is bounded to the last eight
user/assistant messages, with each text truncated to 500 characters.

See [API](API.md) for response shapes and [architecture](ARCHITECTURE.md) for
the request flow.
