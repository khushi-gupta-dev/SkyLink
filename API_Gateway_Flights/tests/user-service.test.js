jest.mock("../src/repositories", () => ({
  userRepository: jest.fn(() => ({
    create: jest.fn(),
    getUserByEmail: jest.fn(),
    get: jest.fn(),
    getUserWithRoles: jest.fn(),
  })),
  roleRepository: jest.fn(() => ({
    getRoleByName: jest.fn(),
  })),
}));

jest.mock("../src/utils/common", () => ({
  auth: {
    checkPassword: jest.fn(),
    createToken: jest.fn(),
    verifyToken: jest.fn(),
  },
  enums: { user_roles_enums: { CUSTOMER: "customer", ADMIN: "admin" } },
}));

const { userRepository, roleRepository } = require("../src/repositories");
const { auth } = require("../src/utils/common");
const service = require("../src/services/user-service");
const userRepo = userRepository.mock.results[0].value;
const roleRepo = roleRepository.mock.results[0].value;

describe("API gateway user service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("create assigns the customer role", async () => {
    roleRepo.getRoleByName.mockResolvedValue({ id: 2 });
    const user = { id: 1, email: "a@test.com", addRole: jest.fn() };
    userRepo.create.mockResolvedValue(user);
    await expect(service.create({ email: "a@test.com", password: "secret" })).resolves.toBe(user);
    expect(user.addRole).toHaveBeenCalledWith({ id: 2 });
  });

  test("create rejects missing customer role configuration", async () => {
    roleRepo.getRoleByName.mockResolvedValue(null);
    await expect(service.create({})).rejects.toMatchObject({ statusCode: 500 });
  });

  test("signIn validates password and creates a token", async () => {
    userRepo.getUserByEmail.mockResolvedValue({ id: 3, email: "a@test.com", password: "hash" });
    auth.checkPassword.mockReturnValue(true);
    auth.createToken.mockReturnValue("jwt");
    await expect(service.signIn({ email: "a@test.com", password: "secret" })).resolves.toBe("jwt");
  });

  test("signIn rejects unknown users", async () => {
    userRepo.getUserByEmail.mockResolvedValue(null);
    await expect(service.signIn({ email: "none@test.com", password: "secret" })).rejects.toMatchObject({ statusCode: 401 });
  });

  test("isAuthenticated validates token and user", async () => {
    auth.verifyToken.mockReturnValue({ id: 4 });
    userRepo.get.mockResolvedValue({ id: 4 });
    await expect(service.isAuthenticated("token")).resolves.toBe(4);
  });

  test("isAuthenticated rejects missing tokens", async () => {
    await expect(service.isAuthenticated()).rejects.toMatchObject({ statusCode: 400 });
  });

  test("isAdmin checks administrator role", async () => {
    userRepo.get.mockResolvedValue({ hasRole: jest.fn().mockResolvedValue(true) });
    roleRepo.getRoleByName.mockResolvedValue({ id: 1 });
    await expect(service.isAdmin(4)).resolves.toBe(true);
  });

  test("isCustomer excludes administrators", async () => {
    const user = { hasRole: jest.fn((role) => Promise.resolve(role.name === "customer" || role.name === "admin")) };
    userRepo.get.mockResolvedValue(user);
    roleRepo.getRoleByName.mockImplementation(async (name) => ({ name }));
    await expect(service.isCustomer(4)).resolves.toBe(false);
  });

  test("getUserWithRoles returns a safe response shape", async () => {
    userRepo.getUserWithRoles.mockResolvedValue({ id: 4, email: "a@test.com", role: [{ name: "customer" }] });
    await expect(service.getUserWithRoles(4)).resolves.toEqual({ id: 4, email: "a@test.com", roles: ["customer"] });
  });
});
