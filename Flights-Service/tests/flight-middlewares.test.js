const middleware = require("../src/middlewares/flight-middlewares");

function mockResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

describe("flight request validation", () => {
  test("rejects missing flight number", () => {
    const res = mockResponse();
    middleware.validateCreateRequest({ body: { airplaneId: 1 } }, res, jest.fn());
    expect(res.statusCode).toBe(400);
  });

  test("accepts a complete flight request", () => {
    const next = jest.fn();
    middleware.validateCreateRequest({
      body: { flightNumber: "AI-1", airplaneId: 1, departureAirportId: "DEL", arrivalAirportId: "BOM",
        departureTime: "2026-12-20", arrivalTime: "2026-12-21", price: 5000, totalSeats: 100 },
    }, mockResponse(), next);
    expect(next).toHaveBeenCalled();
  });

  test("rejects missing seat count", () => {
    const res = mockResponse();
    middleware.validateUpdateSeatsRequest({ body: {} }, res, jest.fn());
    expect(res.statusCode).toBe(400);
  });

  test("rejects unsafe operation ids", () => {
    const res = mockResponse();
    middleware.validateUpdateSeatsRequest({ body: { seats: 1, operationId: "bad id" } }, res, jest.fn());
    expect(res.statusCode).toBe(400);
  });

  test("accepts valid operation ids", () => {
    const next = jest.fn();
    middleware.validateUpdateSeatsRequest({ body: { seats: 1, operationId: "booking-hold-key-123", dec: 1 } }, mockResponse(), next);
    expect(next).toHaveBeenCalled();
  });
});
