const express = require('express');
const bcrypt = require('bcrypt');
const db = require('./db'); // Our db.js file

const app = express();
const PORT = 3000;
const saltRounds = 10;

// Middleware to parse JSON bodies
app.use(express.json());

// --- CUSTOMER AND AUTHENTICATION ENDPOINTS ---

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

// --- CARS ENDPOINTS (for Admins and Customers) ---

/**
 * == API ENDPOINT TO GET ALL AVAILABLE CARS ==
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
 * == API ENDPOINT TO GET A SINGLE CAR ==
 */
app.get('/api/cars/:carId', async (req, res) => {
  const { carId } = req.params;
  
  try {
    const sqlQuery = "SELECT * FROM Cars WHERE car_id = ?";
    const [cars] = await db.query(sqlQuery, [carId]);

    if (cars.length === 0) {
      return res.status(404).json({ message: "Car not found." });
    }
    
    res.status(200).json(cars[0]);

  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ message: "Error fetching car." });
  }
});

/**
 * == API ENDPOINT TO ADD A NEW CAR (Admin) ==
 */
app.post('/api/cars', async (req, res) => {
  const { make, model, year, license_plate, daily_rate, location_id, status } = req.body;

  if (!make || !model || !license_plate || !daily_rate) {
    return res.status(400).json({ message: "Missing required fields for car." });
  }

  try {
    const sqlQuery = `
      INSERT INTO Cars (make, model, year, license_plate, daily_rate, location_id, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    await db.query(sqlQuery, [
      make, model, year, license_plate, daily_rate,
      location_id || null, 
      status || 'available'
    ]);
    
    res.status(201).json({ message: "Car added successfully!" });

  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: "License plate already exists." });
    }
    console.error("Database error:", error);
    res.status(500).json({ message: "Error adding car." });
  }
});

/**
 * == API ENDPOINT TO UPDATE A CAR (Admin) ==
 */
app.put('/api/cars/:carId', async (req, res) => {
  const { carId } = req.params;
  const { daily_rate, status, location_id } = req.body;

  if (!daily_rate || !status) {
    return res.status(400).json({ message: "Missing required fields (daily_rate, status)." });
  }

  try {
    const sqlQuery = `
      UPDATE Cars 
      SET daily_rate = ?, status = ?, location_id = ?
      WHERE car_id = ?
    `;
    const [result] = await db.query(sqlQuery, [
      daily_rate, status, location_id || null, carId
    ]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Car not found." });
    }

    res.status(200).json({ message: "Car updated successfully." });

  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ message: "Error updating car." });
  }
});

// --- THIS MUST BE AT THE VERY END OF THE FILE ---
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});