const mongoose = require("mongoose");

const CampQuizSubmissionSchema = new mongoose.Schema({
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  dayId: { type: mongoose.Schema.Types.ObjectId, ref: "CampDay", required: true },
  answers: [{ type: Number }],
  score: { type: Number, required: true },
  maxScore: { type: Number, required: true },
  awardedPoints: { type: Number, required: true },
  submittedAt: { type: Date, default: Date.now },
});
CampQuizSubmissionSchema.index({ studentId: 1, dayId: 1 }, { unique: true });

module.exports = mongoose.model("CampQuizSubmission", CampQuizSubmissionSchema);
