const mongoose = require("mongoose");

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Database connect");

  } catch (err) {
    console.error("Error with database:", err.message);
   
  }
}

module.exports = connectDB;
