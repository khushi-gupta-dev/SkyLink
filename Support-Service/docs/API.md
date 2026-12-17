# Support Service API

Direct base URL: `http://localhost:3003`. Through the Gateway, prefix
application routes with `/supportService`.

The Gateway validates the JWT and permits only a non-admin customer, then
forwards `x-user-role: customer`. Support checks this header; it does not
validate JWTs itself. Keep direct access private. Each POST route is limited
to 20 requests per IP per 10 minutes.

| Method and route | Auth | Request | Success response | Error codes |
|---|---|---|---|---|
| `GET /` | Public | None | `200` `{ "service": "support-service", "status": "ok" }` | — |
| `POST /api/v1/chat` | Gateway customer role header | `{ "message": "…", "history": [{ "role": "user", "text": "…" }] }`; message 1–500 chars; history optional | `200` `{ answer, suggestions }`; local fallback may add `fallback` and `notice`; closing response returns `ended: true` | `400` invalid message/JSON; `403` missing customer header; `429` rate limit |
| `POST /api/v1/assistant` | Gateway customer role header | Same body and message/history limits | `200` `{ type: "conversation_end", message }`, `{ type: "collect_details", message, search }`, or `{ type: "flight_results", message, search, results }`; results are capped at 10 | `400` invalid message/JSON; `403` missing customer header; `429` rate limit; `502` Gemini configuration rejected; `503` Flights Service/search failure |

History keeps only `user`/`assistant` entries with string `text`, takes the
last eight, and truncates each text to 500 characters. Gemini provider
unavailability falls back to local search parsing; live results still require
Flights Service. The assistant search
result's `search` contains `origin`, `destination`, `date`, `travellers`,
`minPrice`, `maxPrice`, and `sort`. If required search details are missing,
the response uses `collect_details`; it does not create a booking.
