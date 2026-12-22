const mongoose = require("mongoose");

const CampAttendanceSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  dayId: { type: mongoose.Schema.Types.ObjectId, ref: "CampDay", required: true },
  status: { type: String, enum: ["present", "late", "absent"], required: true },
  attendancePoints: { type: Number, default: 0 },
  recitationPoints: { type: Number, default: 0 },
  effortPoints: { type: Number, default: 0 },
  note: { type: String, default: "" },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  recordedAt: { type: Date, default: Date.now },
});
CampAttendanceSchema.index({ studentId: 1, dayId: 1 }, { unique: true });

module.exports = mongoose.model("CampAttendance", CampAttendanceSchema);
