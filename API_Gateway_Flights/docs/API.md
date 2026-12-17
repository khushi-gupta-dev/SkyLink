# API Gateway API

Base URL: `http://localhost:5000`. Proxied endpoints retain their downstream
status and response body. Their full request and response contracts are in the
[Flights](../../Flights-Service/docs/API.md),
[Booking](../../Flight-Booking-Service/docs/API.md), and
[Support](../../Support-Service/docs/API.md) API references.

The Gateway applies a global limit of 120 requests per two minutes per client
IP. Exceeding it returns `429`. Downstream application responses are
forwarded to the client; transport failures are returned by the proxy layer.

## Direct Gateway endpoints

| Method and route | Auth | Request | Success | Error codes |
|---|---|---|---|---|
| `GET /` | Public | None | `200` plain-text greeting | `429` |
| `POST /api/v1/user/signup` | Public | JSON `{ "email": "…", "password": "…" }` | `201` `{ success, message, data: { id, email }, error }` | `400` missing/invalid/duplicate fields; `500` internal/role configuration |
| `POST /api/v1/user/signin` | Public | JSON `{ "email": "…", "password": "…" }` | `200` envelope with JWT string in `data` | `400` missing fields; `401` invalid credentials; `500` internal |
| `GET /api/v1/user/me` | JWT in `x-access-token` | None | `200` envelope with `{ id, email, roles }` | `400` missing/invalid/expired JWT; `404` user missing; `500` internal |
| `GET /api/v2/info` | Public | None | `200` `{ "message": "coming from v2 api" }` | `429` |

## Proxied endpoints

| Gateway route | Auth and behavior | Downstream contract |
|---|---|---|
| `/flightsService/*` | `GET` public; mutation methods under `/api/v1` require JWT + admin. Gateway forwards the verified admin ID as `x-user-id`. | [Flights API](../../Flights-Service/docs/API.md) |
| `/bookingService/api/v1/bookings/*` | JWT required; Gateway supplies verified `x-user-id`. `GET .../admin` additionally requires admin. | [Booking API](../../Flight-Booking-Service/docs/API.md) |
| `/bookingService/api/v1/recovery-cases/*` | JWT required; Gateway supplies verified `x-user-id`. | [Booking API](../../Flight-Booking-Service/docs/API.md) |
| `/bookingService/api/v1/recovery-operations/*` | JWT + admin required; Gateway supplies verified `x-user-id`. | [Booking API](../../Flight-Booking-Service/docs/API.md) |
| `POST /bookingService/webhooks/razorpay` | Public provider callback; preserves raw body. Booking Service verifies signature and event ID. | [Booking API](../../Flight-Booking-Service/docs/API.md) |
| `/supportService/api/v1/*` | JWT + customer role required; Gateway sets trusted `x-user-role: customer`. | [Support API](../../Support-Service/docs/API.md) |

The service itself returns `401` for missing/invalid auth and `403` for
insufficient roles. All routes can also return `429` from the Gateway limiter.
