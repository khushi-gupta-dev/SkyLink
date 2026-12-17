# Flight Booking Service guide

Booking Service coordinates customer bookings, seat reservations, Razorpay payments and refunds, and approval-based disruption recovery.

## At a glance

- **Default port:** `4000`; API prefix: `/api/v1`.
- **HTTP endpoints:** 19, including booking, payment, customer recovery, and admin recovery operations.
- **Data:** Bookings, payment and refund attempts, webhook events, recovery cases, alternatives, rebooking attempts, and audit events.
- **Integrations:** Flights Service, Razorpay, and RabbitMQ.
- **Tests:** 10 tests; see [test report](../../docs/TEST_METRICS.md).

## Run locally

Create `src/config/config.json` from the [project setup example](../../README.md#run-locally) and copy `.env.example` to `.env`.

```powershell
npm ci
# Configure the local environment.
npx sequelize db:migrate --config src/config/config.json --migrations-path src/migrations --models-path src/models
npm run dev
npm test
```

Configure `PORT` (default `4000`), `FLIGHT_SERVICE` (default
`http://localhost:3001`), RabbitMQ settings, `RECOVERY_SEARCH_WINDOW_HOURS`,
and Razorpay credentials. Set `DEMO_CUSTOMER_PASSWORD` before loading sample
bookings.

## Booking and recovery workflows

Booking requests use `x-idempotency-key` and passenger details for each seat.
Payment orders, provider callbacks, and refund attempts are persisted so their
status can be tracked. Pending seat holds expire after five minutes.

The recovery consumer processes disruption events, finds affected bookings,
and stores up to five ranked flight alternatives. Customer approval starts a
retryable rebooking workflow that reserves the replacement seats and updates
the booking.

Run `npm run seed:demo` to load sample bookings and recovery cases. Use
`npm run reset:demo` to remove only the `SKY-DEMO` sample records.

See [API](API.md) for request and response contracts and
[architecture](ARCHITECTURE.md) for workflow details.
