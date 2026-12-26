const express = require("express");
const pool = require("./db");

const app = express();

app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "Healthcare Management Application",
    status: "Running",
    version: "1.0.0"
  });
});

app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({
      status: "healthy",
      database: "connected"
    });
  } catch (error) {
    res.status(503).json({
      status: "unhealthy",
      database: "disconnected"
    });
  }
});

app.post("/patients", async (req, res) => {
  try {
    const { name, age, email } = req.body;

    if (!name || !email || !Number.isInteger(age) || age <= 0) {
      return res.status(400).json({
        error: "Valid name, age and email are required"
      });
    }

    const result = await pool.query(
      `INSERT INTO patients (name, age, email)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [name, age, email]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: "Unable to create patient" });
  }
});

app.get("/patients", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM patients ORDER BY id"
    );

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: "Unable to fetch patients" });
  }
});

module.exports = app;
