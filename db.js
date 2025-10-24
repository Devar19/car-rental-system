const mysql = require('mysql2');
// Load variables from .env file for local development
require('dotenv').config(); 

const pool = mysql.createPool({
  host: process.env.MYSQLHOST,       // From Railway Variables
  user: process.env.MYSQLUSER,       // From Railway Variables
  password: process.env.MYSQLPASSWORD, // From Railway Variables
  database: process.env.MYSQLDATABASE, // From Railway Variables
  port: process.env.MYSQLPORT || 3306, // From Railway Variables (or default 3306)
  ssl: {"rejectUnauthorized":true}, // Required for Railway/most cloud DBs
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = pool.promise();
