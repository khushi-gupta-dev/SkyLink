const dotenv = require('dotenv');

dotenv.config();

module.exports = {
    PORT: Number(process.env.PORT) || 3002,
    GMAIL_PASS: process.env.GMAIL_PASS,
    GMAIL_EMAIL: process.env.GMAIL_EMAIL,
    RABBITMQ_URL: process.env.RABBITMQ_URL || 'amqp://localhost'
}
