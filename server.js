const express = require('express');
const bcrypt = require('bcrypt');
const db = require('./db'); // Our db.js file

const app = express();
const PORT = 3000;
const saltRounds = 10;

// Middleware to parse JSON bodies
app.use(express.json());

/**
 * == API ENDPOINT TO GET ALL CARS ==
 */
app.get('/api/cars', async (req, res) => {
  try {
    const sqlQuery = "SELECT * FROM Cars WHERE status = 'available'";
    const [cars] = await db.query(sqlQuery);
    res.status(200).json(cars);
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ message: "Error fetching cars." });
  }
});

/**
 * == API ENDPOINT TO REGISTER A NEW CUSTOMER ==
 */
app.post('/api/register', async (req, res) => {
  const { first_name, last_name, email, phone, license, password } = req.body;

  if (!email || !password || !first_name || !license) {
    return res.status(400).json({ message: "Missing required fields." });
  }

  try {
    const password_hash = await bcrypt.hash(password, saltRounds);
    
    const sqlQuery = `
      INSERT INTO Customers (first_name, last_name, email, phone_number, driver_license_id, password_hash)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    
    await db.query(sqlQuery, [first_name, last_name, email, phone, license, password_hash]);
    res.status(201).json({ message: "Customer registered successfully!" });

  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: "Email already in use." });
    }
    console.error("Database error:", error);
    res.status(500).json({ message: "Error registering customer." });
  }
});

/**
 * == API ENDPOINT TO LOGIN A CUSTOMER ==
 */
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required." });
  }

  try {
    const sqlQuery = "SELECT * FROM Customers WHERE email = ?";
    const [users] = await db.query(sqlQuery, [email]);

    if (users.length === 0) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const user = users[0];
    const match = await bcrypt.compare(password, user.password_hash);

    if (match) {
      res.status(200).json({ 
        message: "Login successful!",
        customer_id: user.customer_id 
      });
    } else {
      res.status(401).json({ message: "Invalid email or password." });
    }
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ message: "Error during login." });
  }
});


// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});