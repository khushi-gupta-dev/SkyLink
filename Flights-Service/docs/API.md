# Flights Service API

Direct base URL: `http://localhost:3001`; service prefix `/api/v1`. Through the
Gateway, prefix paths with `/flightsService`.

Direct service routes do not enforce user authentication. Use the Gateway:
catalogue/search `GET`s are public, while mutation methods require an admin.
Success responses use `{ success, message, data, error }`; most service errors
use the same envelope with `success: false`. The route-specific `data` value
is described below.

## Health and catalogue

| Method and route | Auth via Gateway | Request | Success response | Error codes |
|---|---|---|---|---|
| `GET /` | Public | None | `200` plain-text service greeting | — |
| `GET /api/v1/cities` | Public | None | `200`, `data` is a city array | `500` |
| `POST /api/v1/cities` | Admin | `{ "name": "…" }` | `201`, `data` is the created city | `400` missing/invalid/duplicate name; `500` |
| `PATCH /api/v1/cities/:id` | Admin | City fields, currently `name` | `200`, `data` is `[affectedRowCount]` | `500`; an unknown ID may return `[0]` with `200` |
| `DELETE /api/v1/cities/:id` | Admin | None | `200`, `data` is `1` | `404` unknown ID; `500` |
| `GET /api/v1/airports` | Public | None | `200`, `data` is an airport array | `500` |
| `POST /api/v1/airports` | Admin | `{ "name": "…", "code": "…", "address": "…", "cityId": 1 }`; `address` optional | `201`, `data` is the created airport | `400` missing/invalid/duplicate fields or unknown city; `500` |
| `PATCH /api/v1/airports/:id` | Admin | Airport fields | `200`, `data` is `[affectedRowCount]` | `500`; an unknown ID may return `[0]` with `200` |
| `DELETE /api/v1/airports/:id` | Admin | None | `200`, `data` is `1` | `404` unknown ID; `500` |
| `GET /api/v1/airplanes` | Public | None | `200`, `data` is an airplane array | `500` |
| `POST /api/v1/airplanes` | Admin | `{ "modelNumber": "…", "capacity": 200 }` | `201`, `data` is the created airplane | `400` invalid model/capacity; `500` |
| `PATCH /api/v1/airplanes/:id` | Admin | Airplane fields | `200`, `data` is `[affectedRowCount]` | `500`; an unknown ID may return `[0]` with `200` |
| `DELETE /api/v1/airplanes/:id` | Admin | None | `200`, `data` is `1` | `404` unknown ID; `500` |

## Flights and inventory

`GET /api/v1/flights` accepts optional query parameters:

| Query | Meaning |
|---|---|
| `trips=AAA-BBB` | Departure and arrival airport codes |
| `price=min-max` | Price interval; max is optional |
| `travellers=n` | Minimum remaining seats |
| `tripDate=YYYY-MM-DD` | Departure date |
| `sort=price_ASC,departureTime_DESC` | Comma-separated field/direction pairs |

| Method and route | Auth via Gateway | Request | Success response | Error codes |
|---|---|---|---|---|
| `GET /api/v1/flights` | Public | Query parameters above | `200`, flight array with airplane, airport, and city details | `400` invalid `trips`; `500` |
| `POST /api/v1/flights` | Admin | `{ "flightNumber": "…", "airplaneId": 1, "departureAirportId": "AAA", "arrivalAirportId": "BBB", "departureTime": "ISO-8601", "arrivalTime": "ISO-8601", "price": 1000, "totalSeats": 100, "boardingGate": "A1" }`; `boardingGate` optional | `201`, created flight | `400` missing/invalid fields, invalid times, unknown references, or seats over aircraft capacity; `500` |
| `GET /api/v1/flights/:id` | Public | None | `200`, flight record | `404` unknown flight; `500` |
| `PATCH /api/v1/flights/:id/seats` | Admin via Gateway; Booking also calls directly | `{ "seats": 2, "dec": true, "operationId": "booking-hold-…", "compensatesOperationId": "…" }`; `seats` required, IDs optional | `200`, updated flight record | `400` invalid seats/operation ID; `404` unknown flight; `409` insufficient inventory or operation ID reused with different values; `500` |

`dec` defaults to decrementing unless it is `false` or `0`. A compensating
release uses `dec: false` and references its hold with
`compensatesOperationId`.

## Disruption simulator

| Method and route | Auth via Gateway | Request | Success response | Error codes |
|---|---|---|---|---|
| `GET /api/v1/disruptions` | Public | None | `200`, disruption array including flight details | `500` |
| `GET /api/v1/disruptions/:id` | Public | None | `200`, disruption including flight details | `404` unknown disruption; `500` |
| `POST /api/v1/disruptions` | Admin | `{ "flightId": 1, "type": "delay", "severity": "medium", "reason": "…", "effectiveAt": "ISO-8601", "delayMinutes": 30, "idempotencyKey": "…" }`; `delayMinutes` required only for `delay` | `201`, saved disruption; `createdBy` comes from trusted Gateway header | `400` invalid fields/time/flight; `503` saved but event publication failed; `500` |
| `POST /api/v1/disruptions/:id/retry` | Admin | None | `200`, disruption with `published` status | `404` unknown ID; `409` not in `failed` state; `500` publish failure |
| `POST /api/v1/disruptions/:id/cancel` | Admin | None | `200`, disruption with `cancelled` status | `404` unknown ID; `409` already published/cancelled; `500` |

Supported `type`: `delay`, `cancellation`, `overbooking`, `airport_closure`.
Supported `severity`: `low`, `medium`, `high`, `critical`. Effective time must
be in the future and before the flight departure. The create idempotency key
must be 8–160 safe characters.
