# Booking Service architecture

Booking Service coordinates customer bookings, seat inventory requests, Razorpay payments and refunds, and approval-based disruption recovery. It owns the persisted workflow state and integrates with Flights Service and RabbitMQ.

## Component view

```mermaid
flowchart LR
  Gateway[API Gateway] -->|Authenticated requests| Booking[Booking Service]
  Booking --> DB[(MySQL booking and workflow data)]
  Booking -->|Flight lookup and inventory operations| Flights[Flights Service]
  Flights -->|disruption.created| Events[(RabbitMQ)]
  Events -->|booking-recovery-queue| Booking
  Booking -->|Orders, verification, refunds| Razorpay[Razorpay]
  Razorpay -->|Signed webhook through Gateway| Gateway
  Booking -->|Confirmation payload| Mail[(RabbitMQ noti-queue)]
  Mail --> Notification[Notification Service]
```

## Domain model

| Model group | Purpose |
|---|---|
| `Booking` | Passenger request, flight/user references, seat count, total cost, and lifecycle status |
| `PaymentAttempt`, `PaymentWebhookEvent` | Provider order/payment state and deduplicated webhook processing |
| `RefundAttempt` | Refund request identifiers, attempts, and provider outcome |
| `RecoveryCase`, `RecoveryAlternative` | One affected booking's recovery state and candidate flights |
| `RebookingAttempt` | Current saga step, idempotency key, and inventory operation IDs |
| `ProcessedRecoveryEvent`, `RecoveryAuditEvent` | Event deduplication and traceable recovery actions |

The Express application follows routes -> controllers -> services -> repositories -> Sequelize models. Controllers validate HTTP input and shape responses; services coordinate workflows; repositories persist domain records and enforce ownership/idempotency constraints through database transactions and unique keys.

## Booking and inventory flow

1. Gateway authenticates the customer and supplies verified user identity.
2. Booking validates the idempotency key and passenger details, obtains flight data, calculates the price, and stores a pending booking.
3. Booking requests a seat hold from Flights Service using a stable operation ID.
4. Booking records the result and returns the current booking state.
5. A scheduled process expires pending holds and retries eligible cleanup work.

The idempotency key binds the booking request to its payload. Matching retries can resume the existing operation; a request reusing the key with different data is rejected. Seat holds are idempotent in Flights Service, so retrying the remote call does not decrement inventory twice.

## Payment lifecycle

```mermaid
sequenceDiagram
  participant C as Customer browser
  participant B as Booking Service
  participant R as Razorpay
  participant D as Booking database
  participant Q as RabbitMQ

  C->>B: Request order + idempotency key
  B->>D: Persist payment attempt
  B->>R: Create order
  R-->>B: Provider order
  B-->>C: Checkout order details
  C->>R: Complete Checkout
  C->>B: Submit verification fields
  B->>R: Verify provider status
  B->>D: Persist verified payment and booking state
  B->>Q: Enqueue confirmation email
```

Booking stores provider order and payment identifiers and validates the saved order, amount, currency, HMAC signature, and provider status before confirmation. The Razorpay webhook endpoint receives the preserved raw payload, verifies the provider signature, and records the event ID to make duplicate deliveries safe. Refunds are tracked as attempts so provider outcomes and retries remain visible.

Late captures and cancellations have dedicated workflow states and persisted refund processing. Payment and refund state remain under Booking Service ownership.

## Disruption recovery saga

The recovery consumer receives `disruption.created` events, records the event ID for deduplication, finds confirmed bookings on the affected flight, and creates one recovery case per affected booking. It queries Flights Service for same-route alternatives in the configured search window and stores ranked candidates for review.

When a customer or admin approves an option, the persisted rebooking saga:

1. Claims the case using an idempotency key and records the active attempt.
2. Holds replacement seats in Flights Service with a stable inventory operation ID.
3. Updates the booking to the selected flight and records the completed step.
4. Releases the original seats as a compensating inventory operation.
5. Stores final state and audit details for customer/admin views.

Each transition is persisted so a retry can resume the same attempt. A failed step remains inspectable and retryable; inventory coordination uses local transactions, operation IDs, and compensation across the service boundary.

## Messaging and email

Flights Service publishes disruption events to the RabbitMQ topic exchange; Booking consumes them from `booking-recovery-queue`. Booking publishes confirmation email JSON to `noti-queue`. Notification Service handles delivery independently of booking/payment transactions.

## Reliability patterns

- Unique idempotency keys for booking, payment, refund, and rebooking actions.
- Provider event IDs and recovery event IDs for duplicate suppression.
- Database row locks and local transactions around state transitions.
- Stable inventory operation identifiers across REST retries.
- Persisted saga steps, audit events, and explicit compensation.
- Scheduled expiry and cleanup work for pending bookings.

See the [API reference](API.md) for customer and admin endpoints and the [integrated architecture](../../docs/ARCHITECTURE.md) for system-wide data flow.
