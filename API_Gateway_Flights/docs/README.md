# API Gateway Guide

The Gateway is the browser-facing authentication and routing boundary. It
owns users and roles, verifies JWTs, applies role checks, and proxies requests
to Flights, Booking, and Support. It does not proxy Notification Service.

## At a glance

- **Default port:** `5000`
- **Gateway-owned HTTP endpoints:** 5 (3 GET, 2 POST). Proxied contracts are
  documented in their owning service references.
- **Database:** MySQL through Sequelize; models are `User`, `Role`, and
  `User_Role`.
- **Authentication:** bcrypt passwords and JWTs in `x-access-token`;
  configured lifetime is `JWT_EXPIRY` (development example: `1h`).
- **Tests:** 14 tests; see [test metrics](../../docs/TEST_METRICS.md).

## Run locally

Create `src/config/config.json` from the [project setup example](../../README.md#run-locally) and copy `.env.example` to `.env`.

```powershell
npm ci
# Configure the local environment.
npx sequelize db:migrate --config src/config/config.json --migrations-path src/migrations --models-path src/models
npm run dev
npm test
```

Default service addresses: Flights `http://localhost:3001`, Booking
`http://localhost:4000`, Support `http://localhost:3003`. Required environment
settings include `PORT`, `JWT_SECRET`, `JWT_EXPIRY`, `SALT_ROUNDS`,
`FLIGHT_SERVICE`, and `BOOKING_SERVICE`; `SUPPORT_SERVICE` defaults to
`http://localhost:3003`. Keep database credentials and JWT secrets local.

## Access and routing

Catalogues can be browsed publicly; protected booking and administrative
operations use JWT authentication and role checks. The Gateway forwards trusted
user context to backend services and passes signed Razorpay callbacks to
Booking Service for verification.

For endpoint contracts, see [API](API.md); for data ownership and request
flow, see [architecture](ARCHITECTURE.md).
