const mysql = require('mysql2');

// Create a connection pool
const pool = mysql.createPool({
  host: 'localhost',      // database host
  user: 'root',           // MySQL username
  password: 'DBMSl@68', // Password
  database: 'car_rental_db', // The name of database
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool.promise();