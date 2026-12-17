# SkyLink

**A flight commerce platform demonstrating end-to-end microservices design.**

SkyLink brings flight discovery, concurrency-safe seat inventory, bookings, Razorpay payments, customer support, notifications, and disruption recovery into one React application. Its backend uses an API Gateway, focused Node.js services, MySQL persistence, and RabbitMQ event processing.

## Service repositories

The components are developed as separate repositories and are also included together here as an integrated project snapshot. Repository links:

| Component | Responsibility | Repository |
|---|---|---|
| API Gateway | Identity, JWT authentication, role authorization, and request routing | [API Gateway Repo](API_Gateway_Flights/) |
| Flights Service | Flight catalogue, search, seat inventory, and disruption events | [Flights Service Repo](Flights-Service/) |
| Booking Service | Booking lifecycle, payment/refund workflows, and recovery saga | [Booking Service Repo](Flight-Booking-Service/) |
| Notification Service | RabbitMQ consumer and booking email delivery | [Notification Service Repo](Noti-Service/) |
| Support Service | Customer guidance and natural-language flight search | [Support Service Repo](Support-Service/) |
| Frontend | Customer and admin React application | [frontend Repo](frontend/) |

## System architecture

```mermaid
flowchart LR
  Browser[React frontend] -->|REST + JWT| Gateway[API Gateway]
  Gateway -->|Proxy + verified identity| Flights[Flights Service]
  Gateway -->|Proxy + verified identity| Booking[Booking Service]
  Gateway -->|Customer requests| Support[Support Service]
  Booking -->|Flight lookup and inventory operations| Flights
  Flights -->|disruption.created| Events[(RabbitMQ topic exchange)]
  Events -->|recovery queue| Booking
  Booking -->|booking email| MailQueue[(RabbitMQ noti-queue)]
  MailQueue --> Notification[Notification Service]
  Notification -->|SMTP| Gmail[Gmail]
  Booking -->|orders, verification, refunds| Razorpay[Razorpay]
  Razorpay -->|signed webhook| Gateway
  Support -. optional .-> Gemini[Gemini API]
  Gateway --> GatewayDB[(MySQL)]
  Flights --> FlightsDB[(MySQL)]
  Booking --> BookingDB[(MySQL)]
```

The Gateway is the browser-facing authorization boundary. Each backend service owns its domain behavior and persistence. Services use synchronous REST when a response is needed immediately; RabbitMQ carries disruption and notification work that can proceed asynchronously.

## Backend and system design

### Domain ownership

| Service | Owns | Main dependencies |
|---|---|---|
| API Gateway | Users, roles, authentication, authorization, and HTTP routing | MySQL; Flights, Booking, and Support APIs |
| Flights Service | Cities, airports, aircraft, flights, remaining seats, and disruption records | MySQL; RabbitMQ publisher |
| Booking Service | Bookings, payment/refund attempts, recovery cases, rebooking attempts, and audit history | MySQL; Flights API; Razorpay; RabbitMQ publisher and consumer |
| Notification Service | Booking email delivery | RabbitMQ consumer; Gmail SMTP |
| Support Service | Request-scoped chat and flight-search assistance | Flights API; optional Gemini API |

Gateway, Flights, and Booking use Express route/controller/service/repository/model layers with Sequelize migrations. Notification is a queue consumer; Support is a compact Express service. The frontend calls backend APIs through the Gateway.

### Consistency and reliable operations

- **Seat inventory:** Flights Service changes remaining seats in a transaction while locking the flight row. Stable operation IDs deduplicate retries; compensating releases reference the hold they reverse.
- **Booking creation:** Booking Service records the request under an idempotency key before asking Flights Service to hold seats. Repeated matching requests resume the same operation; conflicting reuse is rejected.
- **Payment integrity:** Booking Service persists payment attempts, validates the saved order, amount, currency, signature, and provider status, and deduplicates webhook event IDs.
- **Refund tracking:** Refund requests are represented as persisted attempts so provider outcomes and retry work can be reconciled.
- **Rebooking saga:** A selected alternative triggers replacement seat hold, booking update, and original seat release. Each step and its operation identifiers are persisted for retries and audit.
- **Asynchronous work:** Disruption events are persisted and published for recovery processing. Booking confirmation email is queued independently of the customer request.

These patterns coordinate state across services without requiring a cross-service database transaction.

### Implemented workflows

1. **Search:** The frontend queries airport, city, and flight endpoints through the Gateway. Search supports route, date, passenger count, price range, and sorting.
2. **Reserve and book:** Booking Service validates the flight, records passenger details, and requests an idempotent seat hold from Flights Service.
3. **Pay:** Booking Service creates a Razorpay order. The browser completes checkout; server verification and signed provider webhooks update persisted payment and booking state.
4. **Notify:** A confirmed booking produces a RabbitMQ message that Notification Service turns into an email.
5. **Recover:** An admin-created disruption produces a RabbitMQ event. Booking Service identifies impacted bookings and ranks same-route alternatives. Customer approval starts the persisted rebooking saga.
6. **Assist:** Support answers product questions and validates natural-language search details before querying live flight inventory.

## Technology

| Area | Technologies |
|---|---|
| Frontend | React, React Router, Vite, Tailwind CSS |
| Backend | Node.js, Express |
| Persistence | MySQL, Sequelize, Sequelize CLI |
| Messaging | RabbitMQ, AMQP |
| Authentication | JWT, bcrypt, Gateway role checks |
| Payments | Razorpay Orders/Payments API, Checkout, signed webhooks |
| Email and AI | Nodemailer/Gmail SMTP; optional Google Gemini |
| Engineering | Jest, Oxlint, database migrations, service Dockerfiles |

## Run locally

Requirements: Node.js/npm, MySQL, RabbitMQ, Razorpay test credentials for payment flows, and Gmail SMTP credentials for email. Gemini is optional.

Install dependencies from each component folder (`API_Gateway_Flights`, `Flights-Service`, `Flight-Booking-Service`, `Noti-Service`, `Support-Service`, and `frontend`):

```powershell
$components = @('API_Gateway_Flights', 'Flights-Service', 'Flight-Booking-Service', 'Noti-Service', 'Support-Service', 'frontend')
foreach ($component in $components) {
  Push-Location $component
  npm ci
  Pop-Location
}
```

Copy each component's `.env.example` to `.env` and configure local settings. The Gateway, Flights, and Booking services also need a local `src/config/config.json`; use this development shape in each service and set your own MySQL credentials:

```json
{
  "development": {
    "username": "root",
    "password": "YOUR_LOCAL_MYSQL_PASSWORD",
    "database": "Flights",
    "host": "127.0.0.1",
    "dialect": "mysql"
  }
}
```

Create the development database, then run Sequelize migrations from the Gateway, Flights, and Booking folders:

```sql
CREATE DATABASE Flights;
```

```powershell
npx sequelize db:migrate --config src/config/config.json --migrations-path src/migrations --models-path src/models
```

Start MySQL and RabbitMQ, then run `npm run dev` in each component directory. Start Flights and Booking before the Gateway, then launch the frontend. Use `npm run seed:showcase` in Flights Service and `npm run seed:demo` in Booking Service to load sample data.

## Documentation and tests

- [Complete architecture and workflow diagrams](docs/ARCHITECTURE.md)
- [Gateway-level API index](docs/API.md)
- [Backend test report](docs/TEST_METRICS.md)
- [Local setup and configuration guide](docs/README.md)
- Each service folder includes its own API, architecture, and setup guide.

The backend suites contain 47 recorded passing Jest tests across five services. Frontend lint/build commands are documented in [the frontend guide](frontend/docs/README.md).
