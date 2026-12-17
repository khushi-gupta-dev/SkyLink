const { StatusCodes } = require("http-status-codes");
const { flightRepository, airplaneRepository } = require("../repositories");
const AppError = require("../utils/errors/app-error");
const compare = require("../utils/helpers/datetime-helper");

const {Op} = require("sequelize");
const flightRepo = new flightRepository();
const airplaneRepo = new airplaneRepository();

async function createFlight(data) {
  try {
    const airplane = await airplaneRepo.get(data.airplaneId);
    if (Number(data.totalSeats) > Number(airplane.capacity)) {
      throw new AppError(
        `Available seats cannot exceed the selected aircraft's capacity of ${airplane.capacity}.`,
        StatusCodes.BAD_REQUEST,
      );
    }
    if (compare.compareTime(data.departureTime, data.arrivalTime)) {
      throw new AppError(
        "Departure time must be less than arrival time",
        StatusCodes.BAD_REQUEST,
      );
    }
    const flight = await flightRepo.create(data);
    return flight;
  } catch (error) {
    if (error instanceof AppError) {
      if (error.statusCode === StatusCodes.NOT_FOUND) {
        throw new AppError("Choose an existing aircraft.", StatusCodes.BAD_REQUEST);
      }
      throw error;
    }

    if (["SequelizeValidationError", "SequelizeUniqueConstraintError", "SequelizeForeignKeyConstraintError"].includes(error.name)) {
      const explanation = error.errors?.map((err) => err.message) || ["Check the flight details and selected airport and aircraft IDs."];
      if (error.name === "SequelizeForeignKeyConstraintError") explanation.push("Choose an existing aircraft and airports.");
      throw new AppError(explanation, StatusCodes.BAD_REQUEST);
    }

    throw new AppError(
      "Cannot create a new flight object",
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

async function getAllFlights(query) {
  let customFilter = {};
    let sortFilter = [];
  //trips = MUM-DEL

    if (query.trips) {
        const [departureAirportId, arrivalAirportId] = query.trips.split("-");

        if (!departureAirportId || !arrivalAirportId) {
            throw new AppError("Trips parameter is invalid", StatusCodes.BAD_REQUEST);
        }

        // validation for departure and arrival airport id should not be same
        if (departureAirportId == arrivalAirportId) {
            throw new AppError(
                "Departure and Arrival airport cannot be same",
                StatusCodes.BAD_REQUEST,
            );
        }
        customFilter.departureAirportId = departureAirportId;
        customFilter.arrivalAirportId = arrivalAirportId;
    }
    
    



    if (query.price) {
        const [minPrice, maxPrice] = query.price.split("-");
        customFilter.price = {
            [Op.between]: [minPrice, ((maxPrice == undefined) ? 200000 : maxPrice)],
        }
    }

    if (query.travellers) {
        customFilter.totalSeats = {
            [Op.gte]: query.travellers,
        }
    }

    if (query.tripDate) {
        customFilter.departureTime = {
            [Op.between]: [query.tripDate, query.tripDate + " 23:59:59"],
        }
    }

    if (query.sort) {
        const params = query.sort.split(",");
        const sortFilters = params.map((param) => param.split("_"));
        sortFilter = sortFilters;

    }

    try {
      const flights = await flightRepo.getAllFlights(customFilter , sortFilter);
      return flights;
    } catch (error) {
      console.log(error);
      throw new AppError(
        "Cannot fetch data of all the flights",
        StatusCodes.INTERNAL_SERVER_ERROR,
      );
    
    }

 
}


async function getFlight(id) {
  try {
    const flight = await flightRepo.get(id);
    
    return flight ;
  } catch (error) {
     if (error.statusCode == StatusCodes.NOT_FOUND) {
    throw new AppError(
      "The Flight you requested is not present",
      error.statusCode,
    );
  }
    throw new AppError(
      "Cannot fetch data of the specified flight",
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}


async function updateSeats(data) {
  try {
    const response = await flightRepo.updateRemainingSeats(data.flightId, data.seats, data.dec, data.operationId, data.compensatesOperationId);
    return response;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      "Cannot update data of the flight",
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

module.exports = {
  createFlight,
  getAllFlights,
  getFlight,
  updateSeats
};
