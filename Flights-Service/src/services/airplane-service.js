const { StatusCodes } = require("http-status-codes");
const { airplaneRepository } = require("../repositories");
const AppError = require("../utils/errors/app-error");
const airplaneRepo = new airplaneRepository();

async function createAirplane(data) {
  try {
    const airplane = await airplaneRepo.create(data);
    return airplane;
  } catch (error) {
    if (["SequelizeValidationError", "SequelizeUniqueConstraintError"].includes(error.name)) {
      const explanation = error.errors?.map((err) => err.message) || ["Check the aircraft model and capacity."];
      throw new AppError(explanation, StatusCodes.BAD_REQUEST);
    }

    throw new AppError(
      "Cannot create a new airplane object",
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

async function getAirplanes() {
  try {
    const airplanes = await airplaneRepo.getAll();
    return airplanes;
  }
  catch (error) {
   
    
    throw new AppError(
      "Cannot fetch data of all the airplanes",
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

async function destroyAirplane(id) {
  try {
    const response = await airplaneRepo.destroy(id);
    return response;
  } catch (error) {
    if (error.statusCode == StatusCodes.NOT_FOUND) {
      throw new AppError(
        "The Airplane you requested is not present",
        error.statusCode,
      );
    }
    throw new AppError(
      "Cannot delete the specified airplane",
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}


async function updateAirplane(id, data) {
  try {
    const airplanes = await airplaneRepo.update(id, data);
    return airplanes;
  } catch (error) {
    if (error.statusCode == StatusCodes.NOT_FOUND) {
      throw new AppError(
        "The Airplane you requested is not present",
        error.statusCode,
      );
    } 
        throw new AppError(
      "Cannot update the specified airplane",
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}
module.exports = {
  createAirplane,
  getAirplanes,
  destroyAirplane,
  updateAirplane
};
