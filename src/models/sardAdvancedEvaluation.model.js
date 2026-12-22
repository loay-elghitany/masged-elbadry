const mongoose = require("mongoose");

const { Schema } = mongoose;

const SardAdvancedEvaluationSchema = new Schema(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    stage: {
      type: Number,
      enum: [2, 3],
      required: true,
    },
    ageTrack: {
      type: String,
      enum: ["under10", "age10to20", "over20"],
      default: "age10to20",
    },
    evaluatedBy: {
      teacherId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
      },
      name: { type: String, required: true, trim: true },
    },
    breakdown: {
      meaningsCorrect: { type: Number, default: 0, min: 0 },
      meaningsTotal: { type: Number, default: 0, min: 0 },
      meaningResults: [{ type: String, enum: ["full", "half", "zero"] }],
      meaningsScore: { type: Number, default: 0, min: 0 },
      mutashabihatResults: [{ type: String, enum: ["full", "half", "zero"] }],
      mutashabihatScores: [{ type: Number, min: 0 }],
      mutashabihatScore: { type: Number, default: 0, min: 0 },
      tafsirResults: [{ type: String, enum: ["full", "half", "zero"] }],
      tafsirScores: [{ type: Number, min: 0 }],
      tafsirScore: { type: Number, default: 0, min: 0 },
    },
    finalScore: { type: Number, required: true, min: 0 },
    maxScore: { type: Number, required: true, min: 0 },
    passed: { type: Boolean, default: false },
    teacherNote: { type: String, default: "", trim: true, maxlength: 2000 },
    adminOverrides: [
      {
        previousScore: { type: Number, required: true, min: 0 },
        newScore: { type: Number, required: true, min: 0 },
        reason: { type: String, trim: true, default: "" },
        changedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

SardAdvancedEvaluationSchema.index(
  { studentId: 1, stage: 1 },
  { unique: true },
);

module.exports = mongoose.model(
  "SardAdvancedEvaluation",
  SardAdvancedEvaluationSchema,
);
