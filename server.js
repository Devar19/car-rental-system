const express = require('express');
const bcrypt = require('bcrypt');
const db = require('./db'); // The db.js file
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const saltRounds = 10;

// --- MIDDLEWARE ---
app.use(cors({
  origin: '*', // Allow requests from any origin (suitable for this project)
  methods: ['GET', 'POST', 'PUT', 'DELETE'], // Allow common methods
  allowedHeaders: ['Content-Type', 'Authorization'] // Allow necessary headers
}));
app.use(express.json()); // Middleware to parse JSON request bodies 

// --- Basic Root Route for Health Check/Testing ---
app.get('/', (req, res) => {
  res.status(200).send('Car Rental API is running!');
});

// API ENDPOINT TO REGISTER A NEW CUSTOMER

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

// API ENDPOINT TO LOGIN A CUSTOMER 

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
        customer_id: user.customer_id,
        first_name: user.first_name // Send the user's name
      });
    } else {
      res.status(401).json({ message: "Invalid email or password." });
    }
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ message: "Error during login." });
  }
});

// API ENDPOINT TO GET ALL AVAILABLE CARS (for Customers)

app.get('/api/cars', async (req, res) => {
  try {
    const sqlQuery = "SELECT * FROM Cars WHERE status = 'Available'";
    const [cars] = await db.query(sqlQuery);
    res.status(200).json(cars);
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ message: "Error fetching cars." });
  }
});

// API ENDPOINT TO GET ALL CARS (for Admin)
 
app.get('/api/cars/all', async (req, res) => {
  try {
    // This query gets ALL cars, regardless of status
    const sqlQuery = "SELECT * FROM Cars ORDER BY car_id";
    const [cars] = await db.query(sqlQuery);
    res.status(200).json(cars);
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ message: "Error fetching all cars." });
  }
});

// API ENDPOINT TO GET A SINGLE CAR ==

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

// API ENDPOINT TO ADD A NEW CAR (Admin)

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
      status || 'Available'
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

// API ENDPOINT TO UPDATE A CAR (Admin)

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

// API ENDPOINT TO CREATE A RESERVATION

app.post('/api/reservations', async (req, res) => {
  const { customer_id, car_id, start_date, end_date } = req.body;

  if (!customer_id || !car_id || !start_date || !end_date) {
    return res.status(400).json({ message: "Missing required fields for reservation." });
  }

  try {
    // Get the car's daily rate and status
    const carQuery = "SELECT daily_rate, status FROM Cars WHERE car_id = ?";
    const [cars] = await db.query(carQuery, [car_id]);

    if (cars.length === 0) {
      return res.status(404).json({ message: "Car not found." });
    }
    
    // Check if the car is available
    if (cars[0].status !== 'Available') {
      return res.status(400).json({ message: "Car is not available for rent." });
    }

    // Calculate the total cost
    const dailyRate = cars[0].daily_rate;
    const startDate = new Date(start_date);
    const endDate = new Date(end_date);
    // Calculate the number of days (add 1 to be inclusive)
    const durationInDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24)) + 1;
    
    if(durationInDays <= 0) {
       return res.status(400).json({ message: "End date must be after start date." });
    }

    const totalCost = durationInDays * dailyRate;

    // Insert the new reservation into the database
    const reservationQuery = `
      INSERT INTO Reservations (customer_id, car_id, start_date, end_date, total_cost, status)
      VALUES (?, ?, ?, ?, ?, 'Confirmed')
    `;
    await db.query(reservationQuery, [customer_id, car_id, start_date, end_date, totalCost]);

    // Update the car's status to 'rented'
    const updateCarQuery = "UPDATE Cars SET status = 'Rented' WHERE car_id = ?";
    await db.query(updateCarQuery, [car_id]);

    res.status(201).json({ message: "Reservation created successfully!" });

  } catch (error) {
    console.error("Database Error:", error);
    res.status(500).json({ message: "Error creating reservation." });
  }
});

// API ENDPOINT TO GET ALL RESERVATIONS (Admin) ==

app.get('/api/reservations', async (req, res) => {
  try {
    // This query JOINS three tables to get all the useful info
    const sqlQuery = `
      SELECT 
        r.reservation_id,
        r.start_date,
        r.end_date,
        r.total_cost,
        r.status,
        c.make,
        c.model,
        cust.first_name,
        cust.last_name
      FROM Reservations r
      JOIN Cars c ON r.car_id = c.car_id
      JOIN Customers cust ON r.customer_id = cust.customer_id
    `;
    const [reservations] = await db.query(sqlQuery);
    res.status(200).json(reservations);
    
  } catch (error) {
    console.error("Database error:", error);
    res.status(500).json({ message: "Error fetching reservations." });
  }
});

// START THE SERVER
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});