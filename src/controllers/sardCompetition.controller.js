const mongoose = require("mongoose");
const User = require("../models/user.model");
const SardEvaluation = require("../models/sardEvaluation.model");
const SardAdvancedEvaluation = require("../models/sardAdvancedEvaluation.model");
const SardQuestion = require("../models/sardQuestion.model");
const SardSession = require("../models/sardSession.model");
const {
  getCompetitionConfig,
  getStudyMaterials,
  getStudentStageState,
  getFinalLeaderboard,
} = require("../utils/sardCompetition");
const { questionSchema } = require("../validation/schemas/sardCompetition.schema");

const isQuestionForStage = (question) =>
  !(
    (question.stage === 2 && question.category === "tafsir") ||
    (question.stage === 3 && question.category !== "tafsir")
  );

const getConfig = async (req, res, next) => {
  try {
    const config = await getCompetitionConfig();
    return res.json({
      config: { ...config.toObject(), studyMaterials: getStudyMaterials(config) },
    });
  } catch (error) {
    return next(error);
  }
};

const updateConfig = async (req, res, next) => {
  try {
    const config = await getCompetitionConfig();
    const nextConfig = { ...config.toObject(), ...req.body };
    if (nextConfig.stage1PassScore > nextConfig.stage1MaxScore) {
      return res.status(400).json({
        success: false,
        message: "يجب ألا يتجاوز حد اجتياز المرحلة الأولى درجتها النهائية.",
      });
    }
    const stage2MaxScore =
      nextConfig.stage2MeaningsCount * nextConfig.stage2PointsPerMeaning +
      nextConfig.stage2MutashabihatCount *
        nextConfig.stage2PointsPerMutashabih;
    if (nextConfig.stage2PassScore > stage2MaxScore) {
      return res.status(400).json({
        success: false,
        message: "يجب ألا يتجاوز حد اجتياز المرحلة الثانية مجموع درجاتها.",
      });
    }

    Object.assign(config, req.body);
    if (Array.isArray(req.body.studyMaterials)) {
      [2, 3].forEach((stage) => {
        const material = req.body.studyMaterials.find(
          (item) => item.stage === stage,
        );
        config[`stage${stage}PdfUrl`] = material?.url || "";
        if (material) config[`stage${stage}PdfTitle`] = material.title;
      });
    }
    await config.save();
    return res.json({
      success: true,
      config: {
        ...config.toObject(),
        studyMaterials: getStudyMaterials(config),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const uploadStudyPdf = async (req, res, next) => {
  try {
    const stage = Number(req.body.stage);
    if (![1, 2, 3].includes(stage)) {
      return res.status(400).json({
        success: false,
        message: "يجب تحديد مرحلة صالحة لرفع الملف.",
      });
    }
    if (!req.file?.path) {
      return res.status(400).json({
        success: false,
        message: "يرجى اختيار ملف PDF صالح.",
      });
    }
    const config = await getCompetitionConfig();
    const title =
      String(req.body.title || req.file.originalname || `حقيبة المرحلة ${stage}`)
        .replace(/\.pdf$/i, "")
        .trim() || `حقيبة المرحلة ${stage}`;
    if (!config.studyMaterials.length) {
      config.studyMaterials.push(...getStudyMaterials(config));
    }
    config.studyMaterials.push({ stage, title, url: req.file.path });
    if (stage === 2 || stage === 3) {
      config[`stage${stage}PdfUrl`] = req.file.path;
      config[`stage${stage}PdfTitle`] = title;
    }
    await config.save();
    return res.json({
      success: true,
      url: req.file.path,
      config: { ...config.toObject(), studyMaterials: getStudyMaterials(config) },
    });
  } catch (error) {
    return next(error);
  }
};

const listQuestions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.stage !== undefined) {
      const stage = Number(req.query.stage);
      if (![2, 3].includes(stage)) {
        return res.status(400).json({
          success: false,
          message: "المرحلة المحددة غير صالحة.",
        });
      }
      filter.stage = stage;
    }
    if (req.query.category !== undefined) {
      if (!["meaning", "mutashabih", "tafsir"].includes(req.query.category)) {
        return res.status(400).json({
          success: false,
          message: "تصنيف السؤال المحدد غير صالح.",
        });
      }
      filter.category = req.query.category;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === "true";
    }
    const questions = await SardQuestion.find(filter).sort({
      stage: 1,
      category: 1,
      createdAt: -1,
    });
    return res.json({ questions });
  } catch (error) {
    return next(error);
  }
};

const createQuestion = async (req, res, next) => {
  try {
    if (!isQuestionForStage(req.body)) {
      return res.status(400).json({
        success: false,
        message: "تصنيف السؤال لا يتوافق مع المرحلة المحددة.",
      });
    }
    const question = await SardQuestion.create(req.body);
    return res.status(201).json({ question });
  } catch (error) {
    return next(error);
  }
};

const importQuestions = async (req, res, next) => {
  try {
    if (!Array.isArray(req.body.questions)) {
      return res.status(400).json({
        success: false,
        message: "يجب إرسال قائمة الأسئلة في الحقل questions.",
      });
    }
    const validQuestions = [];
    let invalidCount = 0;
    req.body.questions.forEach((question) => {
      const { error, value } = questionSchema.validate(question, {
        abortEarly: true,
        stripUnknown: true,
      });
      if (error || !isQuestionForStage(value)) {
        invalidCount += 1;
      } else {
        validQuestions.push(value);
      }
    });
    const created = validQuestions.length
      ? await SardQuestion.insertMany(validQuestions)
      : [];
    return res.status(201).json({
      success: true,
      importedCount: created.length,
      invalidCount,
      message: `تم استيراد ${created.length} سؤال، وتجاهل ${invalidCount} سؤال غير صالح.`,
    });
  } catch (error) {
    return next(error);
  }
};

const updateQuestion = async (req, res, next) => {
  try {
    const question = await SardQuestion.findById(req.params.id);
    if (!question) {
      return res.status(404).json({
        success: false,
        message: "السؤال غير موجود.",
      });
    }
    const nextQuestion = { ...question.toObject(), ...req.body };
    if (!isQuestionForStage(nextQuestion)) {
      return res.status(400).json({
        success: false,
        message: "تصنيف السؤال لا يتوافق مع المرحلة المحددة.",
      });
    }
    Object.assign(question, req.body);
    await question.save();
    return res.json({ question });
  } catch (error) {
    return next(error);
  }
};

const deleteQuestion = async (req, res, next) => {
  try {
    const question = await SardQuestion.findByIdAndDelete(req.params.id);
    if (!question) {
      return res.status(404).json({
        success: false,
        message: "السؤال غير موجود.",
      });
    }
    return res.json({ success: true, message: "تم حذف السؤال." });
  } catch (error) {
    return next(error);
  }
};

const getRandomQuestions = async (stage, config) => {
  const categories =
    stage === 2
      ? [
          ["meaning", config.stage2MeaningsCount],
          ["mutashabih", config.stage2MutashabihatCount],
        ]
      : [["tafsir", config.stage3QuestionsCount]];

  const questions = {};
  for (const [category, count] of categories) {
    questions[category] = await SardQuestion.aggregate([
      { $match: { stage, category, isActive: true } },
      { $sample: { size: count } },
    ]);
  }
  return questions;
};

const getTeacherStudentStageProfile = async (req, res, next) => {
  try {
    const code = String(req.params.code || "").trim().toUpperCase();
    const student = await User.findOne({
      role: "Student",
      competitionCode: code,
    }).select(
      "_id firstName lastName competitionCode ageOrGrade gender",
    );
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "لم يتم العثور على متسابق بهذا الكود.",
      });
    }
    const config = await getCompetitionConfig();
    const state = await getStudentStageState(student._id, config);
    const randomQuestions = [2, 3].includes(state.eligibleNextStage)
      ? await getRandomQuestions(state.eligibleNextStage, config)
      : {};
    return res.json({
      student,
      ...state,
      config,
      randomQuestions,
    });
  } catch (error) {
    return next(error);
  }
};

const getItemScore = (result, points) => {
  if (result === "full") return points;
  if (result === "half") return points / 2;
  return 0;
};

const submitStageEvaluation = async (req, res, next) => {
  try {
    const { studentId, stage, teacherNote = "" } = req.body;
    if (!mongoose.isValidObjectId(studentId)) {
      return res.status(400).json({
        success: false,
        message: "معرف المتسابق غير صالح.",
      });
    }
    const student = await User.findOne({
      _id: studentId,
      role: "Student",
      competitionCode: { $exists: true, $ne: "" },
    });
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "المتسابق غير موجود.",
      });
    }
    const config = await getCompetitionConfig();
    const state = await getStudentStageState(student._id, config);
    if (state.eligibleNextStage !== stage) {
      return res.status(409).json({
        success: false,
        message: "المتسابق غير مؤهل للتقييم في هذه المرحلة حالياً.",
      });
    }

    let breakdown;
    let finalScore;
    let maxScore;
    let passed;
    if (stage === 2) {
      const meanings = req.body.meaningResults;
      const mutashabihat = req.body.mutashabihatResults;
      if (
        meanings?.length !== config.stage2MeaningsCount ||
        meanings.some((result) => typeof result !== "boolean") ||
        mutashabihat?.length !== config.stage2MutashabihatCount
      ) {
        return res.status(400).json({
          success: false,
          message: "عدد إجابات المرحلة الثانية لا يطابق إعدادات المسابقة.",
        });
      }
      const meaningsCorrect = meanings.filter(Boolean).length;
      const mutashabihatScores = mutashabihat.map((result) =>
        getItemScore(result, config.stage2PointsPerMutashabih),
      );
      const meaningsScore =
        meaningsCorrect * config.stage2PointsPerMeaning;
      const mutashabihatScore = mutashabihatScores.reduce(
        (sum, score) => sum + score,
        0,
      );
      finalScore = meaningsScore + mutashabihatScore;
      maxScore =
        config.stage2MeaningsCount * config.stage2PointsPerMeaning +
        config.stage2MutashabihatCount *
          config.stage2PointsPerMutashabih;
      passed = finalScore >= config.stage2PassScore;
      breakdown = {
        meaningsCorrect,
        meaningsTotal: meanings.length,
        meaningsScore,
        mutashabihatScores,
        mutashabihatScore,
        tafsirScores: [],
        tafsirScore: 0,
      };
    } else {
      const tafsir = req.body.tafsirResults;
      if (
        tafsir?.length !== config.stage3QuestionsCount ||
        tafsir.some((result) => !["full", "half", "zero"].includes(result))
      ) {
        return res.status(400).json({
          success: false,
          message: "عدد إجابات المرحلة الثالثة لا يطابق إعدادات المسابقة.",
        });
      }
      const tafsirScores = tafsir.map((result) =>
        getItemScore(result, config.stage3PointsPerQuestion),
      );
      const tafsirScore = tafsirScores.reduce((sum, score) => sum + score, 0);
      finalScore = tafsirScore;
      maxScore = config.stage3QuestionsCount * config.stage3PointsPerQuestion;
      passed = true;
      breakdown = {
        meaningsCorrect: 0,
        meaningsTotal: 0,
        meaningsScore: 0,
        mutashabihatScores: [],
        mutashabihatScore: 0,
        tafsirScores,
        tafsirScore,
      };
    }

    const teacherName =
      `${req.user.firstName || ""} ${req.user.lastName || ""}`.trim() ||
      req.user.email;
    const evaluation = await SardAdvancedEvaluation.findOneAndUpdate(
      { studentId: student._id, stage },
      {
        $set: {
          evaluatedBy: { teacherId: req.user._id, name: teacherName },
          breakdown,
          finalScore,
          maxScore,
          passed,
          teacherNote,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    if (student.bookedSessionId) {
      const bookedSession = await SardSession.findById(
        student.bookedSessionId,
      ).select("stage");
      if ((bookedSession?.stage || 1) === stage) {
        await User.updateOne(
          { _id: student._id, bookedSessionId: student.bookedSessionId },
          {
            $set: {
              bookedSessionId: null,
              bookedAt: null,
              checkedIn: false,
            },
          },
        );
      }
    }

    return res.status(200).json({ success: true, evaluation });
  } catch (error) {
    return next(error);
  }
};

const getPublicFinalLeaderboard = async (req, res, next) => {
  try {
    const config = await getCompetitionConfig();
    return res.json({
      config,
      students: await getFinalLeaderboard(config),
    });
  } catch (error) {
    return next(error);
  }
};

const getFamilyCompetitionProgress = async (students, config) => {
  const leaderboard = await getFinalLeaderboard(config);
  const honoredById = new Map(
    leaderboard.map((student) => [String(student._id), student]),
  );
  return Promise.all(
    students.map(async (student) => {
      const state = await getStudentStageState(student._id, config);
      const finalRank = honoredById.get(String(student._id));
      return {
        ...student.toObject(),
        ...state,
        eligibleStage:
          typeof state.eligibleNextStage === "number"
            ? state.eligibleNextStage
            : null,
        availableSessions: [],
        isHonored: Boolean(finalRank?.isHonored),
        finalRank: finalRank?.rank || null,
        finalScore: finalRank?.totalScore ?? null,
        ceremonyNote: config.ceremonyNote,
        competitionConfig: {
          ...config.toObject(),
          studyMaterials: getStudyMaterials(config),
        },
      };
    }),
  );
};

module.exports = {
  getConfig,
  updateConfig,
  uploadStudyPdf,
  listQuestions,
  createQuestion,
  importQuestions,
  updateQuestion,
  deleteQuestion,
  getTeacherStudentStageProfile,
  submitStageEvaluation,
  getPublicFinalLeaderboard,
  getRandomQuestions,
  getFamilyCompetitionProgress,
};
