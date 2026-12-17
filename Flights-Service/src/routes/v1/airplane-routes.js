const express = require("express");
const {airplaneController} = require("../../controllers");
const {airplaneMiddlewares} = require("../../middlewares");
const router = express.Router();

//    /api/v1/airplanes      POST
router.post(
    "/" , 
    airplaneMiddlewares.validateCreateRequest,
     airplaneController.createAirplane);

//    /api/v1/airplanes      GET
router.get(
    "/" , 
    airplaneController.getAirplanes);


router.delete(
    "/:id",
    airplaneController.destroyAirplane
)   


router.patch(
    "/:id",

    airplaneController.updateAirplane
)


module.exports = router;