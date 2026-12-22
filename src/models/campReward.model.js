const mongoose = require("mongoose");

const CampRewardSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: "" },
  pointsCost: { type: Number, required: true, min: 0 },
  stock: { type: Number, default: null, min: 0 },
  isActive: { type: Boolean, default: true },
});

module.exports = mongoose.model("CampReward", CampRewardSchema);
