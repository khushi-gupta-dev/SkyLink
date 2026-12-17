jest.mock("../src/services", () => ({
  userService: {
    isAuthenticated: jest.fn(),
    isAdmin: jest.fn(),
    isCustomer: jest.fn(),
  },
}));

const middleware = require("../src/middlewares/auth-request-middlewares");
const { userService } = require("../src/services");

function mockResponse() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

describe("authentication middleware", () => {
  beforeEach(() => jest.clearAllMocks());

  test("validateAuthRequest rejects missing email", () => {
    const res = mockResponse();
    middleware.validateAuthRequest({ body: { password: "secret" } }, res, jest.fn());
    expect(res.statusCode).toBe(400);
  });

  test("validateAuthRequest accepts complete credentials", () => {
    const next = jest.fn();
    middleware.validateAuthRequest({ body: { email: "a@test.com", password: "secret" } }, mockResponse(), next);
    expect(next).toHaveBeenCalled();
  });

  test("checkAuth attaches the authenticated user", async () => {
    userService.isAuthenticated.mockResolvedValue(7);
    const req = { headers: { "x-access-token": "jwt" } };
    const next = jest.fn();
    await middleware.checkAuth(req, mockResponse(), next);
    expect(req.user).toBe(7);
    expect(next).toHaveBeenCalled();
  });

  test("isAdmin forbids non-admin users", async () => {
    userService.isAdmin.mockResolvedValue(false);
    const res = mockResponse();
    await middleware.isAdmin({ user: 7 }, res, jest.fn());
    expect(res.statusCode).toBe(403);
  });

  test("isCustomer rejects missing customer role", async () => {
    userService.isCustomer.mockResolvedValue(false);
    const res = mockResponse();
    await middleware.isCustomer({ headers: {} }, res, jest.fn());
    expect(res.statusCode).toBe(403);
  });
});
