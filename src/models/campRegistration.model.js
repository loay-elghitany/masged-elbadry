const mongoose = require("mongoose");

const CampRegistrationSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  ageOrGrade: { type: String, default: "" },
  notes: { type: String, default: "" },
  registeredAt: { type: Date, default: Date.now },
  totalCampPoints: { type: Number, default: 0, min: 0 },
  spentCampPoints: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ["active", "cancelled"], default: "active" },
});

module.exports = mongoose.model("CampRegistration", CampRegistrationSchema);
