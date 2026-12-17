jest.mock("../src/repositories", () => ({
  flightRepository: jest.fn(() => ({
    create: jest.fn(),
    getAllFlights: jest.fn(),
    get: jest.fn(),
    updateRemainingSeats: jest.fn(),
  })),
  airplaneRepository: jest.fn(() => ({ get: jest.fn() })),
}));

jest.mock("../src/utils/helpers/datetime-helper", () => ({
  compareTime: jest.fn(() => false),
}));

const { flightRepository, airplaneRepository } = require("../src/repositories");
const compare = require("../src/utils/helpers/datetime-helper");
const service = require("../src/services/flight-service");
const flightRepo = flightRepository.mock.results[0].value;
const airplaneRepo = airplaneRepository.mock.results[0].value;

describe("Flights flight service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("createFlight rejects seats above aircraft capacity", async () => {
    airplaneRepo.get.mockResolvedValue({ capacity: 100 });
    await expect(service.createFlight({ airplaneId: 1, totalSeats: 101, departureTime: "2026-12-20", arrivalTime: "2026-12-21" }))
      .rejects.toMatchObject({ statusCode: 400 });
  });

  test("createFlight rejects arrival before departure", async () => {
    airplaneRepo.get.mockResolvedValue({ capacity: 200 });
    compare.compareTime.mockReturnValueOnce(true);
    await expect(service.createFlight({ airplaneId: 1, totalSeats: 100, departureTime: "2026-12-21", arrivalTime: "2026-12-20" }))
      .rejects.toMatchObject({ statusCode: 400 });
  });

  test("createFlight creates a valid flight", async () => {
    airplaneRepo.get.mockResolvedValue({ capacity: 200 });
    flightRepo.create.mockResolvedValue({ id: 8 });
    await expect(service.createFlight({ airplaneId: 1, totalSeats: 100, departureTime: "2026-12-20", arrivalTime: "2026-12-21" }))
      .resolves.toEqual({ id: 8 });
  });

  test("getAllFlights rejects invalid trips format", async () => {
    await expect(service.getAllFlights({ trips: "DEL" })).rejects.toMatchObject({ statusCode: 400 });
  });

  test("getAllFlights rejects identical airports", async () => {
    await expect(service.getAllFlights({ trips: "DEL-DEL" })).rejects.toMatchObject({ statusCode: 400 });
  });

  test("getAllFlights applies repository filters", async () => {
    flightRepo.getAllFlights.mockResolvedValue([{ id: 1 }]);
    await expect(service.getAllFlights({ trips: "DEL-BOM", travellers: 2, sort: "price_ASC" }))
      .resolves.toEqual([{ id: 1 }]);
  });

  test("getFlight converts not-found repository errors", async () => {
    flightRepo.get.mockRejectedValue({ statusCode: 404 });
    await expect(service.getFlight(99)).rejects.toMatchObject({ statusCode: 404 });
  });

  test("updateSeats delegates to repository", async () => {
    flightRepo.updateRemainingSeats.mockResolvedValue({ remaining: 90 });
    await expect(service.updateSeats({ flightId: 1, seats: 10, dec: 1 }))
      .resolves.toEqual({ remaining: 90 });
  });
});
