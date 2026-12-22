const Joi = require("joi");

const competitionConfigSchema = Joi.object({
  stage1MaxScore: Joi.number().min(1),
  stage1PassScore: Joi.number().min(0),
  stage2Enabled: Joi.boolean(),
  studyMaterials: Joi.array().items(
    Joi.object({
      stage: Joi.number().integer().valid(1, 2, 3).required(),
      title: Joi.string().trim().min(1).required(),
      url: Joi.string().trim().min(1).required(),
    }),
  ),
  stage2PdfUrl: Joi.string().allow(""),
  stage2PdfTitle: Joi.string().allow(""),
  stage2MeaningsCount: Joi.number().integer().min(1),
  stage2PointsPerMeaning: Joi.number().min(0),
  stage2MutashabihatCount: Joi.number().integer().min(1),
  stage2PointsPerMutashabih: Joi.number().min(0),
  stage2PassScore: Joi.number().min(0),
  stage3Enabled: Joi.boolean(),
  stage3PdfUrl: Joi.string().allow(""),
  stage3PdfTitle: Joi.string().allow(""),
  stage3MeaningsCount: Joi.number().integer().min(1),
  stage3PointsPerMeaning: Joi.number().min(0),
  stage3MutashabihatCount: Joi.number().integer().min(1),
  stage3PointsPerMutashabih: Joi.number().min(0),
  stage3TafsirCount: Joi.number().integer().min(1),
  stage3PointsPerTafsir: Joi.number().min(0),
  stage3QuestionsCount: Joi.number().integer().min(1),
  stage3PointsPerQuestion: Joi.number().min(0),
  stage3PassScore: Joi.number().min(0),
  finalRankingMode: Joi.string().valid(
    "stage3_only",
    "stage2_plus_stage3",
    "all_stages",
  ),
  honorsTopCount: Joi.number().integer().min(1),
  ceremonyNote: Joi.string().allow(""),
}).min(1);

const questionSchema = Joi.object({
  stage: Joi.number().valid(2, 3).required(),
  category: Joi.string().valid("meaning", "mutashabih", "tafsir").required(),
  surahName: Joi.string().allow("").default(""),
  surah: Joi.string().allow("").default(""),
  ageGroup: Joi.string()
    .valid("all", "under10", "age10to20", "over20")
    .default("all"),
  questionText: Joi.string().trim().min(1).required(),
  options: Joi.array().items(Joi.string().allow("")).default([]),
  correctAnswer: Joi.string().trim().min(1).required(),
  isActive: Joi.boolean().default(true),
});

const questionUpdateSchema = Joi.object({
  stage: Joi.number().valid(2, 3),
  category: Joi.string().valid("meaning", "mutashabih", "tafsir"),
  surahName: Joi.string().allow(""),
  surah: Joi.string().allow(""),
  ageGroup: Joi.string().valid("all", "under10", "age10to20", "over20"),
  questionText: Joi.string().trim().min(1),
  options: Joi.array().items(Joi.string().allow("")),
  correctAnswer: Joi.string().trim().min(1),
  isActive: Joi.boolean(),
}).min(1);

const stageEvaluationSchema = Joi.object({
  studentId: Joi.string()
    .pattern(/^[a-fA-F0-9]{24}$/)
    .required(),
  stage: Joi.number().valid(2, 3).required(),
  ageTrack: Joi.string().valid("under10", "age10to20", "over20"),
  meaningResults: Joi.array().items(
    Joi.boolean(),
    Joi.string().valid("full", "half", "zero"),
  ),
  mutashabihatResults: Joi.array().items(
    Joi.string().valid("full", "half", "zero"),
  ),
  tafsirResults: Joi.array().items(
    Joi.string().valid("full", "half", "zero"),
  ),
  teacherNote: Joi.string().allow("").max(2000),
});

const adminResultOverrideSchema = Joi.object({
  studentId: Joi.string()
    .pattern(/^[a-fA-F0-9]{24}$/)
    .required(),
  scores: Joi.object({
    1: Joi.number().min(0),
    2: Joi.number().min(0),
    3: Joi.number().min(0),
  }).min(1),
  manualQualification: Joi.object({
    qualifiedStage: Joi.number().valid(2, 3).required(),
    enabled: Joi.boolean().required(),
    reason: Joi.string().trim().max(1000).allow("").default(""),
  }),
  reason: Joi.string().trim().max(1000).allow("").default(""),
}).or("scores", "manualQualification");

module.exports = {
  competitionConfigSchema,
  questionSchema,
  questionUpdateSchema,
  stageEvaluationSchema,
  adminResultOverrideSchema,
};
