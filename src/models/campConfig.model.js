const mongoose = require("mongoose");

const CampConfigSchema = new mongoose.Schema({
  _id: { type: String, default: "mid-year-camp" },
  title: { type: String, default: "كامب نص السنة" },
  isRegistrationOpen: { type: Boolean, default: true },
  maxCapacity: { type: Number, default: 100, min: 0 },
  attendancePoints: { type: Number, default: 10 },
  punctualityBonus: { type: Number, default: 5 },
  effortPointsMax: { type: Number, default: 10 },
  recitationPointsMax: { type: Number, default: 20 },
});

module.exports = mongoose.model("CampConfig", CampConfigSchema);
