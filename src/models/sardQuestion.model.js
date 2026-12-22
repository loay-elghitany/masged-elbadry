const mongoose = require("mongoose");

const SardQuestionSchema = new mongoose.Schema(
  {
    stage: {
      type: Number,
      enum: [2, 3],
      required: true,
    },
    category: {
      type: String,
      enum: ["meaning", "mutashabih", "tafsir"],
      required: true,
    },
    surahName: { type: String, default: "", trim: true },
    surah: { type: String, default: "", trim: true },
    ageGroup: {
      type: String,
      enum: ["all", "under10", "age10to20", "over20"],
      default: "all",
    },
    questionText: { type: String, required: true, trim: true },
    options: [{ type: String, trim: true }],
    correctAnswer: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

SardQuestionSchema.pre("validate", function () {
  if (this.ageGroup === "over10") this.ageGroup = "age10to20";
  if (
    (this.stage === 2 && this.category === "tafsir")
  ) {
    this.invalidate("category", "Question category does not match its stage.");
  }
});

SardQuestionSchema.index({ stage: 1, category: 1, isActive: 1, ageGroup: 1 });

module.exports = mongoose.model("SardQuestion", SardQuestionSchema);
