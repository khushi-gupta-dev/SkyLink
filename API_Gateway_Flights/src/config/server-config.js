const dotenv = require('dotenv');

dotenv.config();

module.exports = {
    PORT: Number(process.env.PORT) || 5000,
    SALT_ROUNDS: process.env.SALT_ROUNDS,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRY: process.env.JWT_EXPIRY,
    FLIGHT_SERVICE: process.env.FLIGHT_SERVICE || 'http://localhost:3001',
    BOOKING_SERVICE: process.env.BOOKING_SERVICE || 'http://localhost:4000',
    SUPPORT_SERVICE: process.env.SUPPORT_SERVICE || 'http://localhost:3003',
}
