'use strict';

const flightsDb = require('../src/models');

const SHOWCASE_PREFIX = 'SKY-SHOWCASE';
const SHOWCASE_AIRCRAFT_PREFIX = 'SKYSHOWCASE';
const DAYS_TO_SEED = 30;
const AIRCRAFT = [
  { modelNumber: `${SHOWCASE_AIRCRAFT_PREFIX} A320`, capacity: 180, seatRows: 30 },
  { modelNumber: `${SHOWCASE_AIRCRAFT_PREFIX} B737`, capacity: 189, seatRows: 31 },
  { modelNumber: `${SHOWCASE_AIRCRAFT_PREFIX} E190`, capacity: 100, seatRows: 17 },
];
const AIRPORTS = [
  ['DEL', 'Delhi', 'Indira Gandhi International Airport'],
  ['BOM', 'Mumbai', 'Chhatrapati Shivaji Maharaj International Airport'],
  ['BLR', 'Bengaluru', 'Kempegowda International Airport'],
  ['HYD', 'Hyderabad', 'Rajiv Gandhi International Airport'],
  ['MAA', 'Chennai', 'Chennai International Airport'],
  ['CCU', 'Kolkata', 'Netaji Subhas Chandra Bose International Airport'],
  ['GOI', 'Goa', 'Manohar International Airport'],
  ['COK', 'Kochi', 'Cochin International Airport'],
  ['AMD', 'Ahmedabad', 'Sardar Vallabhbhai Patel International Airport'],
  ['PNQ', 'Pune', 'Pune International Airport'],
  ['JAI', 'Jaipur', 'Jaipur International Airport'],
  ['LKO', 'Lucknow', 'Chaudhary Charan Singh International Airport'],
];
const ROUTES = [
  ['DEL', 'BOM', 2, 2.2, 4200],
  ['BOM', 'DEL', 2, 2.2, 4200],
  ['DEL', 'BLR', 2, 2.8, 5200],
  ['BLR', 'DEL', 2, 2.8, 5200],
  ['BOM', 'BLR', 2, 1.8, 3900],
  ['BLR', 'BOM', 2, 1.8, 3900],
  ['BLR', 'HYD', 2, 1.2, 2800],
  ['HYD', 'BLR', 2, 1.2, 2800],
  ['MAA', 'CCU', 2, 2.3, 4400],
  ['CCU', 'MAA', 2, 2.3, 4400],
  ['DEL', 'GOI', 2, 2.5, 4600],
  ['GOI', 'DEL', 2, 2.5, 4600],
  ['BOM', 'COK', 2, 2.1, 4100],
  ['COK', 'BOM', 2, 2.1, 4100],
  ['DEL', 'AMD', 2, 1.4, 3100],
  ['AMD', 'DEL', 2, 1.4, 3100],
  ['BOM', 'PNQ', 2, 1, 2400],
  ['PNQ', 'BOM', 2, 1, 2400],
  ['DEL', 'JAI', 2, 1, 2300],
  ['JAI', 'DEL', 2, 1, 2300],
  ['DEL', 'LKO', 2, 1.2, 2600],
  ['LKO', 'DEL', 2, 1.2, 2600],
];

function assertDevelopmentMode() {
  if ((process.env.NODE_ENV || 'development') === 'production') {
    throw new Error('Showcase seeding is disabled when NODE_ENV=production.');
  }
}

function dateAtOffset(dayOffset, hour, minute) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date;
}

async function ensureAirports() {
  const airports = {};
  for (const [code, cityName, airportName] of AIRPORTS) {
    const [city] = await flightsDb.City.findOrCreate({ where: { name: cityName } });
    const [airport] = await flightsDb.Airport.findOrCreate({
      where: { code },
      defaults: {
        name: airportName,
        address: `${cityName}, India`,
        cityId: city.id,
      },
    });
    airports[code] = airport;
  }
  return airports;
}

async function ensureAircraft() {
  const aircraft = [];
  for (const definition of AIRCRAFT) {
    const [airplane] = await flightsDb.Airplane.findOrCreate({
      where: { modelNumber: definition.modelNumber },
      defaults: { capacity: definition.capacity },
    });
    const seatCount = await flightsDb.Seat.count({ where: { airplaneId: airplane.id } });
    if (!seatCount) {
      const seats = [];
      for (let row = 1; row <= definition.seatRows; row += 1) {
        for (const col of ['A', 'B', 'C', 'D', 'E', 'F']) {
          if (seats.length >= definition.capacity) break;
          seats.push({ row, col, airplaneId: airplane.id, createdAt: new Date(), updatedAt: new Date() });
        }
      }
      await flightsDb.Seat.bulkCreate(seats);
    }
    aircraft.push(airplane);
  }
  return aircraft;
}

async function ensureFlights(airports, aircraft) {
  let created = 0;
  for (const [routeIndex, [departure, arrival, departuresPerDay, durationHours, basePrice]] of ROUTES.entries()) {
    for (let day = 1; day <= DAYS_TO_SEED; day += 1) {
      for (let departureIndex = 0; departureIndex < departuresPerDay; departureIndex += 1) {
        const hour = departureIndex === 0 ? 6 + (routeIndex % 3) : 15 + (routeIndex % 4);
        const minute = departureIndex === 0 ? 30 : 15;
        const departureTime = dateAtOffset(day, hour, minute);
        const arrivalTime = new Date(departureTime.getTime() + durationHours * 60 * 60 * 1000);
        const flightNumber = `${SHOWCASE_PREFIX}-${departure}-${arrival}-${String(day).padStart(2, '0')}-${departureIndex + 1}`;
        const [flight, wasCreated] = await flightsDb.flights.findOrCreate({
          where: { flightNumber },
          defaults: {
            price: basePrice + (departureIndex * 450) + ((day + routeIndex) % 4) * 150,
            airplaneId: aircraft[(routeIndex + day + departureIndex) % aircraft.length].id,
            departureAirportId: airports[departure].code,
            arrivalAirportId: airports[arrival].code,
            departureTime,
            arrivalTime,
            boardingGate: `${String.fromCharCode(65 + (routeIndex % 5))}${departureIndex + 1}`,
            totalSeats: 80 + ((routeIndex + day) % 3) * 20,
          },
        });
        if (wasCreated) created += 1;
        if (!flight) throw new Error(`Could not create showcase flight ${flightNumber}.`);
      }
    }
  }
  return created;
}

async function resetShowcaseData() {
  const demoFlights = await flightsDb.flights.findAll({
    where: { flightNumber: { [flightsDb.Sequelize.Op.like]: `${SHOWCASE_PREFIX}-%` } },
    attributes: ['id'],
  });
  const flightIds = demoFlights.map((flight) => flight.id);
  if (flightIds.length) await flightsDb.flights.destroy({ where: { id: flightIds } });
  const aircraftIds = await findAircraftIds();
  if (aircraftIds.length) {
    await flightsDb.Seat.destroy({ where: { airplaneId: aircraftIds } });
  }
  await flightsDb.Airplane.destroy({ where: { modelNumber: { [flightsDb.Sequelize.Op.like]: `${SHOWCASE_AIRCRAFT_PREFIX}%` } } });
  console.log(`Removed ${flightIds.length} showcase flights and showcase aircraft.`);
}

async function findAircraftIds() {
  const aircraft = await flightsDb.Airplane.findAll({
    where: { modelNumber: { [flightsDb.Sequelize.Op.like]: `${SHOWCASE_AIRCRAFT_PREFIX}%` } },
    attributes: ['id'],
  });
  return aircraft.map((airplane) => airplane.id);
}

async function seedShowcaseData() {
  assertDevelopmentMode();
  const airports = await ensureAirports();
  const aircraft = await ensureAircraft();
  const createdFlights = await ensureFlights(airports, aircraft);
  console.log(`Showcase catalogue ready: ${AIRPORTS.length} airports, ${ROUTES.length} routes, ${createdFlights} new flights.`);
  console.log(`Flight dates run from tomorrow through ${DAYS_TO_SEED} days from today.`);
  console.log('Use Flight-Booking-Service/scripts/seed-demo-data.js for customers, bookings, and recovery cases.');
}

async function main() {
  try {
    if (process.argv.includes('--reset')) {
      assertDevelopmentMode();
      await resetShowcaseData();
    } else {
      await seedShowcaseData();
    }
  } finally {
    await flightsDb.sequelize.close();
  }
}

main().catch((error) => {
  console.error(`Showcase data operation failed: ${error.message}`);
  process.exitCode = 1;
});
