const mongoose = require("mongoose");

const CampDaySchema = new mongoose.Schema({
  dayNumber: { type: Number, required: true, unique: true },
  title: { type: String, default: "" },
  date: { type: Date, default: null },
  hadithTopic: { type: String, default: "" },
  quranTopic: { type: String, default: "" },
  aiTopic: { type: String, default: "" },
  isQuizOpen: { type: Boolean, default: false },
  quizTimeLimitMinutes: { type: Number, default: null },
  quizQuestions: [{
    questionText: { type: String, required: true },
    options: [{ type: String, required: true }],
    correctIndex: { type: Number, required: true },
    points: { type: Number, default: 1 },
  }],
});

module.exports = mongoose.model("CampDay", CampDaySchema);
