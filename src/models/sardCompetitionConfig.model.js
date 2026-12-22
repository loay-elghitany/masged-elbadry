const mongoose = require("mongoose");

const { Schema } = mongoose;

const SardCompetitionConfigSchema = new Schema(
  {
    _id: {
      type: String,
      default: "sard-competition",
    },
    stage1MaxScore: { type: Number, default: 560, min: 1 },
    stage1PassScore: { type: Number, default: 500, min: 0 },
    stage2Enabled: { type: Boolean, default: true },
    studyMaterials: [
      {
        stage: { type: Number, enum: [1, 2, 3], required: true },
        title: { type: String, required: true, trim: true },
        url: { type: String, required: true, trim: true },
      },
    ],
    stage2PdfUrl: { type: String, default: "" },
    stage2PdfTitle: {
      type: String,
      default: "حقيبة المرحلة الثانية: معاني كلمات جزء عمّ والمتشابهات",
    },
    stage2MeaningsCount: { type: Number, default: 15, min: 1 },
    stage2PointsPerMeaning: { type: Number, default: 2, min: 0 },
    stage2MutashabihatCount: { type: Number, default: 2, min: 1 },
    stage2PointsPerMutashabih: { type: Number, default: 10, min: 0 },
    stage2PassScore: { type: Number, default: 40, min: 0 },
    stage3Enabled: { type: Boolean, default: true },
    stage3PdfUrl: { type: String, default: "" },
    stage3PdfTitle: {
      type: String,
      default: "حقيبة المرحلة الثالثة: التفسير ومعاني آيات جزء عمّ",
    },
    stage3MeaningsCount: { type: Number, default: 5, min: 1 },
    stage3PointsPerMeaning: { type: Number, default: 10, min: 0 },
    stage3MutashabihatCount: { type: Number, default: 2, min: 1 },
    stage3PointsPerMutashabih: { type: Number, default: 10, min: 0 },
    stage3TafsirCount: { type: Number, default: 5, min: 1 },
    stage3PointsPerTafsir: { type: Number, default: 10, min: 0 },
    stage3QuestionsCount: { type: Number, default: 5, min: 1 },
    stage3PointsPerQuestion: { type: Number, default: 10, min: 0 },
    stage3PassScore: { type: Number, default: 0, min: 0 },
    manualQualifications: [
      {
        studentId: {
          type: Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        qualifiedStage: { type: Number, enum: [2, 3], required: true },
        reason: { type: String, trim: true, default: "" },
        grantedBy: { type: Schema.Types.ObjectId, ref: "User" },
        grantedAt: { type: Date, default: Date.now },
        active: { type: Boolean, default: true },
        revokedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
        revokedAt: { type: Date, default: null },
      },
    ],
    finalRankingMode: {
      type: String,
      enum: ["stage3_only", "stage2_plus_stage3", "all_stages"],
      default: "stage3_only",
    },
    honorsTopCount: { type: Number, default: 30, min: 1 },
    ceremonyNote: {
      type: String,
      default: "مبارك! تم ترشيحك للتكريم في الحفل الختامي لمسابقة مسجد البدري.",
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model(
  "SardCompetitionConfig",
  SardCompetitionConfigSchema,
);
