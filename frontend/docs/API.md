# Frontend API dependencies

The frontend is a browser client, not an HTTP API server. It calls the
Gateway; request/response schemas and error codes are maintained in the
backend API references.

| Feature | Gateway calls | Contract |
|---|---|---|
| Auth/profile | `POST /api/v1/user/signup`, `POST /api/v1/user/signin`, `GET /api/v1/user/me` | [Gateway API](../../API_Gateway_Flights/docs/API.md) |
| Flight search | `GET /flightsService/api/v1/airports`, `/cities`, `/flights` | [Flights API](../../Flights-Service/docs/API.md) |
| Admin catalogue | `GET` airports/airplanes/cities/flights; `POST` flights/airports/airplanes/cities | [Flights API](../../Flights-Service/docs/API.md) |
| Admin disruptions | `GET|POST /flightsService/api/v1/disruptions`, `POST /:id/retry`, `POST /:id/cancel` | [Flights API](../../Flights-Service/docs/API.md) |
| Customer bookings | `GET|POST /bookingService/api/v1/bookings`, `GET /:id`, `POST /:id/cancel`, payment order and verification POSTs | [Booking API](../../Flight-Booking-Service/docs/API.md) |
| Admin bookings | `GET /bookingService/api/v1/bookings/admin` | [Booking API](../../Flight-Booking-Service/docs/API.md) |
| Customer recovery | `GET /bookingService/api/v1/recovery-cases`, `POST /:id/approve`, `/decline`, `/retry` | [Booking API](../../Flight-Booking-Service/docs/API.md) |
| Admin recovery | `GET /bookingService/api/v1/recovery-operations`, `/summary`; `POST` retry, alternative assignment, and override | [Booking API](../../Flight-Booking-Service/docs/API.md) |
| Customer assistance | `POST /supportService/api/v1/chat`, `/assistant` | [Support API](../../Support-Service/docs/API.md) |

Authenticated calls carry the JWT in `x-access-token`. The Gateway checks
customer/admin roles and injects trusted service identity headers.
