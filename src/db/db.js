const mongoose = require("mongoose");

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Database connect");

  } catch (err) {
    console.log("Error with database");
   
  }
}

module.exports = connectDB;
