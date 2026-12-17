# SkyLink system architecture

SkyLink is organized around independently focused backend services, with a React client and an API Gateway at the system boundary. REST handles request/response interactions; RabbitMQ carries asynchronous disruption and notification events.

## System context

```mermaid
flowchart LR
  subgraph Client
    Browser[React frontend]
  end
  subgraph Backend
    Gateway[API Gateway]
    Flights[Flights Service]
    Booking[Booking Service]
    Support[Support Service]
    Notification[Notification Service]
  end
  subgraph Infrastructure
    GatewayDB[(MySQL: identity)]
    FlightsDB[(MySQL: catalogue and inventory)]
    BookingDB[(MySQL: bookings and workflows)]
    Rabbit[(RabbitMQ)]
  end
  Browser -->|REST + JWT| Gateway
  Gateway -->|Proxy, verified user context| Flights
  Gateway -->|Proxy, verified user context| Booking
  Gateway -->|Customer assistant| Support
  Booking -->|Flight reads, seat holds/releases| Flights
  Flights -->|disruption.created| Rabbit
  Rabbit -->|booking-recovery-queue| Booking
  Booking -->|email payload| Rabbit
  Rabbit -->|noti-queue| Notification
  Gateway --> GatewayDB
  Flights --> FlightsDB
  Booking --> BookingDB
  Booking -->|Orders and refunds| Razorpay[Razorpay]
  Browser -->|Checkout| Razorpay
  Razorpay -->|Signed webhook| Gateway
  Notification -->|SMTP| Gmail[Gmail]
  Support -. optional .-> Gemini[Gemini API]
```

Each service owns its domain logic and data model. The local development configurations may point the database-backed services at one MySQL database; the workflows still use service-level ownership and do not rely on a shared transaction.

## Service boundaries and data ownership

| Service | Domain data | Responsibilities |
|---|---|---|
| API Gateway | `User`, `Role`, `User_Role` | Signup/signin, JWT handling, role checks, rate limiting, reverse proxy |
| Flights Service | `City`, `Airport`, `Airplane`, `Flights`, `Seat`, `SeatAdjustment`, `FlightDisruption` | Catalogue management, search, remaining seat inventory, disruption publishing |
| Booking Service | `Booking`, payment/refund attempts, recovery cases/alternatives, rebooking attempts, processed events, audit events | Booking lifecycle, payment/refund orchestration, recovery and rebooking |
| Notification Service | Queue message payloads | Booking confirmation email delivery |
| Support Service | Request-scoped message/history | Product answers and flight-search assistance |
| Frontend | Browser UI and temporary auth token | Customer/admin experience and API requests |

Gateway, Flights, and Booking use route/controller/service/repository/model layers, Sequelize models, and migrations. Notification is implemented as a RabbitMQ consumer. Support is a compact Express service. Each service API reference documents the resource contracts owned by that service.

## Request security and identity flow

1. The user signs up or signs in through Gateway. Passwords are stored as bcrypt hashes and the Gateway issues a JWT.
2. The frontend sends the token in `x-access-token` on protected requests.
3. Gateway verifies the token and applies route-level customer/admin role checks.
4. Gateway derives trusted user identity and role headers from the verified token before proxying protected requests.
5. Booking and Flights apply the supplied identity to ownership/audit fields. Razorpay callbacks are forwarded with their raw body so Booking can verify the provider signature.

Catalogue reads are public. Booking and support routes require customer authentication; administrative catalogue and recovery operations require an admin role. See [Gateway API](../API_Gateway_Flights/docs/API.md) and the component API references for route-level access rules.

## Synchronous and asynchronous communication

| Caller | Receiver | Protocol | Purpose |
|---|---|---|---|
| Browser | Gateway | HTTP REST | Authentication, search, bookings, support, and admin operations |
| Gateway | Flights, Booking, Support | HTTP proxy | Authorization-aware backend routing |
| Booking | Flights | HTTP REST | Flight lookup and seat hold/release |
| Booking | Razorpay | HTTPS | Order creation, payment lookup, and refunds |
| Razorpay | Gateway, then Booking | Signed HTTP webhook | Provider payment event processing |
| Flights | RabbitMQ exchange | AMQP topic event | Publish disruption event for booking recovery |
| RabbitMQ | Booking | AMQP queue | Consume and process disruption events |
| Booking | RabbitMQ | AMQP queue | Publish booking email payload |
| RabbitMQ | Notification | AMQP queue | Deliver queued email messages |
| Notification | Gmail | SMTP | Send email after message consumption |
| Support | Flights, Gemini | HTTP/HTTPS | Validate search intent, retrieve results, optional response generation |

The Gateway does not proxy Notification Service. Booking publishes email messages directly to RabbitMQ, allowing email delivery to proceed independently of the customer API response.

## Booking and payment lifecycle

```mermaid
sequenceDiagram
  participant C as Customer browser
  participant G as API Gateway
  participant B as Booking Service
  participant F as Flights Service
  participant D as Booking database
  participant R as Razorpay
  participant Q as RabbitMQ
  participant N as Notification Service

  C->>G: Create booking + JWT + idempotency key
  G->>B: Authorized request + verified user ID
  B->>F: Read flight and validate schedule
  B->>D: Store pending booking
  B->>F: Hold seats with stable operation ID
  F-->>B: Inventory result
  B->>D: Record booking state
  B-->>C: Booking response
  C->>G: Request payment order
  G->>B: Authorized payment request
  B->>R: Create order
  B-->>C: Order details for Checkout
  C->>R: Complete Checkout
  C->>G: Submit payment verification
  G->>B: Authorized verification
  B->>R: Confirm payment status
  B->>D: Persist payment attempt and booking outcome
  B->>Q: Publish confirmation email
  Q->>N: Deliver email payload
```

Booking creation has an idempotency key and stores a pending record before making the remote inventory request. Stable seat-operation IDs let Flights safely recognize retries. Pending holds expire after five minutes; a scheduled job processes expiry cleanup and eligible retries.

Payment orders and attempts are persisted. Verification checks the saved order, amount, currency, HMAC signature, and provider status before confirming a booking. Webhook event IDs are stored for deduplication. Refunds are represented as attempts with their own idempotency identifiers and provider status.

## Inventory consistency across services

Flights Service is the authority for remaining seats. Each inventory adjustment:

1. Starts a database transaction and locks the flight inventory row.
2. Checks the operation ID and request values to distinguish a retry from a conflicting reuse.
3. Applies the change if enough inventory remains and records the operation.
4. Returns the persisted result to Booking Service.

Booking uses a stable operation ID for a hold. A compensating release references that hold so a repeated or delayed request cannot incorrectly apply the same seat change twice. Local transactions protect each service's own data; cross-service consistency is coordinated through idempotent operations and persisted workflow state.

## Disruption detection and rebooking saga

```mermaid
sequenceDiagram
  participant A as Admin
  participant G as Gateway
  participant F as Flights Service
  participant X as RabbitMQ exchange
  participant B as Booking Service
  participant DB as Booking database
  participant I as Flights inventory
  participant C as Customer

  A->>G: Create disruption
  G->>F: Authorized request + actor ID
  F->>F: Persist disruption and event state
  F->>X: Publish disruption.created
  X->>B: Deliver to recovery queue
  B->>DB: Deduplicate event and find affected bookings
  B->>F: Search eligible alternative flights
  B->>DB: Store recovery cases and ranked options
  C->>G: Approve selected alternative + idempotency key
  G->>B: Authenticated approval
  B->>I: Hold replacement seats
  B->>DB: Persist saga step and update booking
  B->>I: Release original seats
  B-->>C: Return recovery status
```

Flights Service stores admin-created disruption records with unique idempotency keys and publishes `disruption.created` to the RabbitMQ topic exchange. Failed publication can be retried. Booking consumes the event, deduplicates it, identifies booked passengers on the affected flight, and creates a recovery case for each affected booking.

Booking searches same-route alternatives within `RECOVERY_SEARCH_WINDOW_HOURS`, scores the candidates, and stores up to five options with audit information. A customer can approve, decline, or retry an eligible case. Admin operations can inspect recovery status, retry work, assign an alternative, or override a case.

The rebooking saga persists its current step and inventory operation IDs. It holds replacement seats, updates the booking, and releases the original seats. Retryable failures stay recorded for inspection and resumption.

## Support and notification flows

Support receives customer requests through the Gateway, bounds the message and conversation history, and responds with local FAQ guidance or optional Gemini-backed text. The assistant validates airport, date, traveller count, price, and sort values before searching Flights Service. It provides guidance or flight results; booking remains a separate customer workflow.

For email, Booking publishes a JSON payload with recipient, subject, and body to `noti-queue`. Notification consumes the message, sends it through Nodemailer/Gmail SMTP, and acknowledges after the send resolves. Notifications do not change booking or payment state.

## Configuration and local topology

The local ports and environment variables are listed in the [project guide](README.md) and individual component guides. MySQL is used by Gateway, Flights, and Booking. RabbitMQ supports disruption recovery and email delivery. Razorpay handles payment orders and refunds; Gmail SMTP handles email; Gemini is optional for Support.

For component-level module organization, data relationships, failure behavior, and API contracts, see the [service documentation index](../README.md#service-repositories).
