# Flights Service architecture

Flights Service owns flight catalogue data and remaining seat inventory. It exposes REST APIs for browsing and administration, provides inventory operations to Booking Service, and publishes disruption events for recovery processing.

## Component view

```mermaid
flowchart LR
  Gateway[API Gateway] -->|Catalogue and admin API| Flights[Flights Service]
  Booking[Booking Service] -->|Flight lookup, seat holds/releases| Flights
  Support[Support Service] -->|Airport catalogue and live search| Flights
  Flights --> DB[(MySQL catalogue and inventory)]
  Flights -->|disruption.created| Events[(RabbitMQ topic exchange)]
  Events -->|booking-recovery-queue| Booking
```

## Domain model

- `City` has many `Airport` records; city names are unique.
- `Airport` records carry the code, name, address, and city association used by flight routes.
- `Airplane` has many flights and seats. Each flight references its airplane, departure airport, and arrival airport.
- `Flights.totalSeats` represents remaining inventory used by search and reservation flows.
- `SeatAdjustment` records operation identifiers and compensating-operation links for retryable seat changes.
- `FlightDisruption` records simulator-created disruption details and a unique idempotency key.

## Service layers

The Express service is organized as routes -> middleware -> controllers -> services -> repositories -> Sequelize models. Routes expose versioned catalogue, flight, inventory, and disruption APIs. Services contain search, seat-adjustment, and disruption publication behavior; repositories own database queries and relationship loading.

## Inventory consistency

Seat adjustments execute in a database transaction while locking the flight row. The service checks a stable `operationId` before applying a change, making a matching retry idempotent and a conflicting reuse explicit. It validates availability before decrementing. A compensating release links back through `compensatesOperationId`; tombstones preserve release intent if requests arrive out of order.

Booking Service coordinates these operations with its own persisted booking state. The local transaction protects Flights inventory, while the higher-level workflow uses stable operation IDs and compensation to handle cross-service failures.

## Disruption event flow

1. An authorized admin submits a disruption with flight, type, severity, reason, effective time, and idempotency key.
2. Flights Service validates the schedule and persists the disruption record.
3. The publisher sends a durable `disruption.created` event to the `skylink.events` RabbitMQ topic exchange.
4. Booking Service consumes the event from `booking-recovery-queue`, deduplicates it, and locates affected bookings.
5. Booking stores recovery cases and alternatives for customer or admin action.

Publication status is persisted so an unsuccessful publish can be retried through the API. Supported disruption types and payload details are listed in the [API reference](API.md).

## Search path

The public flight search API accepts route, price range, date, passenger count, and sort options. It joins airport/city and aircraft details to provide the frontend and Support Service with results ready for presentation. Search availability uses the current remaining-seat value.

The [system architecture](../../docs/ARCHITECTURE.md) explains how inventory holds and disruption recovery span Flights and Booking.
