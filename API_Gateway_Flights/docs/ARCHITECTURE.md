# API Gateway architecture

The API Gateway is the browser-facing boundary for SkyLink. It owns user identity and coordinates authentication, role authorization, request limits, and HTTP routing to Flights, Booking, and Support.

## Request architecture

```mermaid
flowchart LR
  Browser[React frontend] -->|x-access-token| Gateway[API Gateway]
  Gateway -->|Public catalogue / admin writes| Flights[Flights Service]
  Gateway -->|Customer booking / admin recovery| Booking[Booking Service]
  Gateway -->|Customer assistant| Support[Support Service]
  Razorpay[Razorpay] -->|Signed raw callback| Gateway
  Gateway --> Booking
  Gateway --> DB[(MySQL identity data)]
```

## Responsibilities

- **Identity:** Signup/signin, bcrypt password verification, user/role persistence, and JWT issuance.
- **Authentication:** Verify JWTs supplied in `x-access-token` and reject invalid or expired credentials.
- **Authorization:** Apply customer/admin role requirements before protected routes are forwarded.
- **Trusted context:** Derive user ID and role headers from verified token claims rather than browser-supplied identity values.
- **Routing:** Proxy service-owned API requests while retaining downstream response behavior.
- **Payment callback routing:** Preserve the Razorpay raw body and forward the signed webhook for Booking Service verification.

## Internal layers and data

The Express application uses a route -> middleware -> controller -> service -> repository/model flow. Routes define versioned user APIs and proxy boundaries; middleware validates request identity and roles; services perform account/JWT operations; repositories persist `User`, `Role`, and `User_Role` records through Sequelize.

The Gateway owns identity data. Flight catalogue, booking, payment, and recovery records remain with their owning services. Notification messages are sent by Booking through RabbitMQ rather than via Gateway HTTP proxying.

## Security flow

1. Signup validates user input, hashes the password with bcrypt, and persists the account and role assignment.
2. Signin verifies the supplied password and returns a signed JWT.
3. Protected requests carry the token in `x-access-token`.
4. Authentication middleware verifies the token; role middleware applies customer or admin policy.
5. Proxy handlers add verified identity context before forwarding the request to the service responsible for the operation.

Catalogue reads are public. Flight mutations and recovery operations are admin-scoped; customer booking and support flows use authenticated customer identity. The [API reference](API.md) documents each route and access rule.

## Resilience and traffic control

The Gateway applies a global per-IP request limit and service-specific proxies keep domain logic in the downstream services. A downstream service response is returned through the same Gateway request path, allowing clients to use one browser-facing base URL.

For cross-service booking and recovery design, see the [system architecture](../../docs/ARCHITECTURE.md).
