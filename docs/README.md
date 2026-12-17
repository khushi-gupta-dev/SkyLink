# Project guide

SkyLink is a full-stack flight booking application built around five backend services and a React frontend. This guide links the project overview, technical references, and local setup instructions.

## Explore the project

- [Project overview](../README.md)
- [System architecture and workflows](ARCHITECTURE.md)
- [Gateway route index](API.md)
- [Backend test report](TEST_METRICS.md)
- Component guides: [Gateway](../API_Gateway_Flights/docs/README.md), [Flights](../Flights-Service/docs/README.md), [Booking](../Flight-Booking-Service/docs/README.md), [Notifications](../Noti-Service/docs/README.md), [Support](../Support-Service/docs/README.md), and [Frontend](../frontend/docs/README.md)

Each component guide links its API contracts and service architecture notes.

## Local setup

### Prerequisites

- Node.js and npm
- MySQL and RabbitMQ
- Razorpay test credentials for payment flows
- Gmail SMTP credentials for email delivery
- Optional Gemini API key for provider-backed support responses

### Install and configure

Run `npm ci` from each component directory: `API_Gateway_Flights`, `Flights-Service`, `Flight-Booking-Service`, `Noti-Service`, `Support-Service`, and `frontend`.

For each component, copy `.env.example` to `.env` and configure local credentials. MySQL connection settings are configured in the Gateway, Flights, and Booking `src/config/config.json` files. Create the database and apply migrations from each of those three service directories:

```sql
CREATE DATABASE Flights;
```

```powershell
npx sequelize db:migrate --config src/config/config.json --migrations-path src/migrations --models-path src/models
```

Start MySQL and RabbitMQ. Run `npm run dev` from each service directory, starting Flights and Booking before the Gateway; start the frontend last. The local development defaults are documented in each component guide.

### Sample data

- Run `npm run seed:showcase` in `Flights-Service` to create a sample catalogue.
- Run `npm run seed:demo` in `Flight-Booking-Service` to create sample bookings and recovery cases. Set `DEMO_CUSTOMER_PASSWORD` to a development-only value first.

## Configuration overview

| Component | Main settings |
|---|---|
| Gateway | `PORT`, `JWT_SECRET`, `JWT_EXPIRY`, `SALT_ROUNDS`, service URLs |
| Flights | Database settings, `PORT`, RabbitMQ connection and exchange |
| Booking | Database settings, `PORT`, Flights URL, RabbitMQ queues, Razorpay credentials, recovery search window |
| Notifications | `PORT`, RabbitMQ connection, Gmail SMTP credentials |
| Support | `PORT`, Flights URL, optional Gemini key and model |
| Frontend | `VITE_API_PROXY_TARGET`, optional `VITE_API_BASE_URL` |

Keep personal credentials in local configuration and out of source control. `VITE_*` settings are included in the browser bundle and should contain public configuration only.

## Feature walkthrough

The sample-data scripts let you explore flight search, booking, and disruption recovery locally. The [architecture guide](ARCHITECTURE.md) describes the end-to-end booking, payment, event-processing, and recovery workflows. Use the [API references](API.md) for request paths and payloads.
