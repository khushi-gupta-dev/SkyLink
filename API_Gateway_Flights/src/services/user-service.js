const { StatusCodes } = require("http-status-codes");

const { userRepository , roleRepository} = require("../repositories");
const AppError = require("../utils/errors/app-error");
const { auth ,enums} = require("../utils/common");
const userRepo = new userRepository();
const roleRepo = new roleRepository();
async function create(data) {
  try {
    const role = await roleRepo.getRoleByName(enums.user_roles_enums.CUSTOMER);
    if (!role) {
      throw new AppError("Customer role is not configured", StatusCodes.INTERNAL_SERVER_ERROR);
    }
    const user = await userRepo.create(data);
    await user.addRole(role);
    return user;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (
      error.name == "SequelizeValidationError" ||
      error.name == "SequelizeUniqueConstraintError"
    ) {
      let explanation = [];
      error.errors.forEach((err) => {
        explanation.push(err.message);
      });

      throw new AppError(explanation, StatusCodes.BAD_REQUEST);
    }

    throw new AppError(
      "Cannot create a new user object",
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

async function signIn(data) {
  try {
    const user = await userRepo.getUserByEmail(data.email);
    if (!user) {
      throw new AppError(
        "Invalid email or password",
        StatusCodes.UNAUTHORIZED,
      );
    }

    const passwordMatch = auth.checkPassword(data.password, user.password);

    if (!passwordMatch) {
      throw new AppError("Invalid email or password", StatusCodes.UNAUTHORIZED);
    }

    const jwt = auth.createToken({ id: user.id, email: user.email });
    return jwt;
  } catch (error) {
    console.log(error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      "Something went wrong ",
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

async function isAuthenticated(token) {
  try {
    if (!token) {
      throw new AppError("Missing JWT token ", StatusCodes.BAD_REQUEST);
    }
    const response = auth.verifyToken(token);

    const user = await userRepo.get(response.id);
    if (!user) {
      throw new AppError(
        "No user found for the corresponding JWT token",
        StatusCodes.NOT_FOUND,
      );
    }
    return user.id;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    if (error.name == "JsonWebTokenError") {
      throw new AppError("Invalid JWT token ", StatusCodes.BAD_REQUEST);
    }
     if (error.name == "TokenExpiredError") {
      throw new AppError(" JWT token expired", StatusCodes.BAD_REQUEST);
    }
    throw new AppError("Something went wrong", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function isAdmin(id){
  try {
  const user = await userRepo.get(id);
  if(!user){
    throw new AppError("No user found for the given id", StatusCodes.NOT_FOUND);
  }
  const adminRole = await roleRepo.getRoleByName(enums.user_roles_enums.ADMIN);
  if(!adminRole){
    throw new AppError("No user found for the given role", StatusCodes.NOT_FOUND);
  }
  return user.hasRole(adminRole);
}
catch (error) {
 if(error instanceof AppError){
  throw error;
 }
 console.log(error);
 throw new AppError("Something went wrong", StatusCodes.INTERNAL_SERVER_ERROR);
}
}

async function isCustomer(id) {
  try {
    const user = await userRepo.get(id);
    if (!user) throw new AppError("No user found for the corresponding user id", StatusCodes.NOT_FOUND);
    const customerRole = await roleRepo.getRoleByName(enums.user_roles_enums.CUSTOMER);
    if (!customerRole) throw new AppError("Customer role is not configured", StatusCodes.INTERNAL_SERVER_ERROR);
    const adminRole = await roleRepo.getRoleByName(enums.user_roles_enums.ADMIN);
    return (await user.hasRole(customerRole)) && !(adminRole && await user.hasRole(adminRole));
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Something went wrong", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function getUserWithRoles(id) {
  const user = await userRepo.getUserWithRoles(id);
  if (!user) {
    throw new AppError("No user found for the corresponding JWT token", StatusCodes.NOT_FOUND);
  }
  return { id: user.id, email: user.email, roles: user.role.map((role) => role.name) };
}

module.exports = {
  create,
  signIn,
  isAuthenticated,
  isAdmin,
  isCustomer,
  getUserWithRoles
  
};
