const mongoose = require("mongoose");

const CampRedemptionSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  rewardId: { type: mongoose.Schema.Types.ObjectId, ref: "CampReward", required: true },
  pointsSpent: { type: Number, required: true },
  voucherCode: { type: String, required: true, unique: true },
  status: { type: String, enum: ["pending", "approved", "cancelled"], default: "pending" },
  redeemedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("CampRedemption", CampRedemptionSchema);
