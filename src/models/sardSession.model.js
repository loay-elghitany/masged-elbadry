const mongoose = require("mongoose");

const SardSessionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    date: { type: Date, required: true },
    stage: { type: Number, enum: [1, 2, 3], default: 1 },
    maxBoys: { type: Number, default: 150, min: 0 },
    maxGirls: { type: Number, default: 150, min: 0 },
    isOpen: { type: Boolean, default: true },
    notes: {
      type: String,
      default: "يرجى الحضور قبل صلاة العصر بـ 30 دقيقة وإحضار المصحف.",
    },
    bookedBoysCount: { type: Number, default: 0, min: 0, select: false },
    bookedGirlsCount: { type: Number, default: 0, min: 0, select: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model("SardSession", SardSessionSchema);
