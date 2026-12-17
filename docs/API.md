# Gateway-level API index

Base URL: `http://localhost:5000`. Browser authentication uses JWTs in
`x-access-token`; the Gateway validates roles before proxying. It returns
`401` for missing/invalid tokens, `403` for insufficient roles, and `429` when
the global rate limit is exceeded.

## Gateway-owned endpoints

| Method and route | Auth | Contract |
|---|---|---|
| `GET /` | Public | Gateway greeting |
| `POST /api/v1/user/signup` | Public | Create customer account |
| `POST /api/v1/user/signin` | Public | Authenticate and receive JWT |
| `GET /api/v1/user/me` | JWT | Return current user and roles |
| `GET /api/v2/info` | Public | Gateway information |

Request/response schemas and error codes are in the
[Gateway API reference](../API_Gateway_Flights/docs/API.md).

## Proxied endpoints

| Gateway path | Auth | Backend contract |
|---|---|---|
| `/flightsService/*` | Catalogue reads public; `/api/v1` mutations require admin | [Flights API](../Flights-Service/docs/API.md) |
| `/bookingService/api/v1/bookings/*` | JWT; admin listing requires admin | [Booking API](../Flight-Booking-Service/docs/API.md) |
| `/bookingService/api/v1/recovery-cases/*` | Customer JWT | [Booking API](../Flight-Booking-Service/docs/API.md) |
| `/bookingService/api/v1/recovery-operations/*` | Admin JWT | [Booking API](../Flight-Booking-Service/docs/API.md) |
| `POST /bookingService/webhooks/razorpay` | Public route; provider signature verified by Booking | [Booking API](../Flight-Booking-Service/docs/API.md) |
| `/supportService/api/v1/*` | Customer JWT | [Support API](../Support-Service/docs/API.md) |

The Gateway does not expose Notification Service HTTP routes. Booking
confirmation email is an asynchronous RabbitMQ contract documented in the
[Notification API reference](../Noti-Service/docs/API.md).
