# Flights Service guide

Flights Service powers the SkyLink flight catalogue and search, manages remaining seat inventory, and publishes disruption events for booking recovery.

## At a glance

- **Default port:** `3001`; API prefix: `/api/v1`.
- **HTTP endpoints:** 22 (`GET`, `POST`, `PATCH`, and `DELETE`).
- **Data:** Cities, airports, aircraft, flights, seats, seat adjustments, and disruptions.
- **Messaging:** RabbitMQ topic exchange `skylink.events`, routing key `disruption.created`.
- **Tests:** 13 tests; see [test report](../../docs/TEST_METRICS.md).

## Run locally

Create `src/config/config.json` from the [project setup example](../../README.md#run-locally) and copy `.env.example` to `.env`.

```powershell
npm ci
# Configure the local environment.
npx sequelize db:migrate --config src/config/config.json --migrations-path src/migrations --models-path src/models
npm run dev
npm test
```

`PORT` defaults to `3001`; `RABBITMQ_URL` defaults to
`amqp://localhost`; `RABBITMQ_EVENTS_EXCHANGE` defaults to
`skylink.events`.

## Inventory and disruptions

Seat updates use database transactions, row locking, and operation IDs to
protect inventory and support safe retries. Disruption events are recorded
before publication and can be retried through the API.

To explore the catalogue, run `npm run seed:showcase`. It creates 12 Indian
airports, 22 directional routes, three aircraft, and sample daily flights for
the next 30 days. Run `npm run reset:showcase` to remove the showcase data.

See [API](API.md) for route contracts and [architecture](ARCHITECTURE.md) for
inventory and event flows.
