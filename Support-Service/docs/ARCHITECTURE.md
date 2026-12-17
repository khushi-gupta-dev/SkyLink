# Support Service architecture

Support Service provides customer product guidance and natural-language flight search. It uses Flights Service for current catalogue and search results, with optional Gemini integration for provider-backed responses.

```mermaid
flowchart LR
  Browser[Customer browser] --> Gateway[API Gateway]
  Gateway --> Support[Support Service]
  Support -->|Catalogue and search| Flights[Flights Service]
  Support -. optional .-> Gemini[Gemini API]
```

## Request flow

The Gateway authenticates customers and forwards chat or assistant requests. Support validates and bounds the submitted message and conversation history. It can answer common product questions from local guidance, extract a search request, validate search fields, and query live flight results.

The assistant returns guidance or search results; booking actions remain in Booking Service. Local FAQ and search parsing provide fallback behavior when Gemini is not configured or unavailable.

## Implementation

Support is a small Express application with request validation, rate-limited routes, a Gemini client, local fallback logic, and a Flights Service client. It does not persist conversation history. See the [API reference](API.md) and [service guide](README.md) for details.
