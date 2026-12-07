const mongoose = require("mongoose");
const User = require("../models/user.model");
const SardEvaluation = require("../models/sardEvaluation.model");
const SardAdvancedEvaluation = require("../models/sardAdvancedEvaluation.model");
const SardQuestion = require("../models/sardQuestion.model");
const SardSession = require("../models/sardSession.model");
const {
  getCompetitionConfig,
  getStudyMaterials,
  getPublicCompetitionConfig,
  getStudentStageState,
  getFinalLeaderboard,
  JUNIOR_SURAHS,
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
      config: getPublicCompetitionConfig(config),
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
    const stage3MaxScore =
      nextConfig.stage3QuestionsCount * nextConfig.stage3PointsPerQuestion;
    if (nextConfig.stage3PassScore > stage3MaxScore) {
      return res.status(400).json({
        success: false,
        message: "يجب ألا يتجاوز حد اجتياز المرحلة الثالثة مجموع درجاتها.",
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
      config: getPublicCompetitionConfig(config),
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
      config: getPublicCompetitionConfig(config),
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

const getRandomQuestions = async (
  stage,
  config,
  { isUnder10 = false, redrawCategory, excludeIds = [] } = {},
) => {
  const categories =
    stage === 2
      ? [
          ["meaning", config.stage2MeaningsCount],
          ["mutashabih", config.stage2MutashabihatCount],
        ]
      : [["tafsir", config.stage3QuestionsCount]];

  const questions = {};
  const requestedCategories = redrawCategory
    ? categories.filter(([category]) => category === redrawCategory)
    : categories;
  for (const [category, count] of requestedCategories) {
    const match = {
      stage,
      category,
      isActive: true,
      ...(isUnder10 ? {} : { ageGroup: { $ne: "under10" } }),
      ...(excludeIds.length ? { _id: { $nin: excludeIds } } : {}),
    };
    const draw = (query, size) =>
      SardQuestion.aggregate([{ $match: query }, { $sample: { size } }]);
    if (isUnder10) {
      const junior = await draw(
        {
          ...match,
          $or: [
            ...JUNIOR_SURAHS.flatMap((surah) => [
              { surah: { $regex: surah } },
              { surahName: { $regex: surah } },
            ]),
            { ageGroup: "under10" },
          ],
        },
        count,
      );
      if (junior.length < count) {
        const remainingIds = [...excludeIds, ...junior.map((item) => item._id)];
        const fallback = await draw(
          {
            ...match,
            ...(remainingIds.length ? { _id: { $nin: remainingIds } } : {}),
          },
          count - junior.length,
        );
        questions[category] = [...junior, ...fallback];
      } else {
        questions[category] = junior;
      }
    } else {
      questions[category] = await draw(match, count);
    }
  }
  return questions;
};

const calculateAge = (student) => {
  if (student.birthDate) {
    const birthDate = new Date(student.birthDate);
    if (!Number.isNaN(birthDate.getTime())) {
      const now = new Date();
      let age = now.getFullYear() - birthDate.getFullYear();
      if (
        now.getMonth() < birthDate.getMonth() ||
        (now.getMonth() === birthDate.getMonth() &&
          now.getDate() < birthDate.getDate())
      ) {
        age -= 1;
      }
      return age >= 0 ? age : null;
    }
  }
  return Number.isFinite(student.age) ? student.age : null;
};

const getTeacherStudentStageProfile = async (req, res, next) => {
  try {
    const code = String(req.params.code || "").trim().toUpperCase();
    const student = await User.findOne({
      role: "Student",
      competitionCode: code,
    }).select(
      "_id firstName lastName competitionCode ageOrGrade gender age birthDate",
    );
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "لم يتم العثور على متسابق بهذا الكود.",
      });
    }
    const config = await getCompetitionConfig();
    const state = await getStudentStageState(student._id, config);
    if (
      req.query.ageTrack !== undefined &&
      !["under10", "over10"].includes(req.query.ageTrack)
    ) {
      return res.status(400).json({
        success: false,
        message: "المسار العمري المحدد غير صالح.",
      });
    }
    const age = calculateAge(student);
    const isUnder10 =
      req.query.ageTrack === "under10"
        ? true
        : req.query.ageTrack === "over10"
          ? false
          : age !== null && age < 10;
    const redrawCategory = req.query.redrawCategory;
    if (
      redrawCategory &&
      !["meaning", "mutashabih", "tafsir"].includes(redrawCategory)
    ) {
      return res.status(400).json({
        success: false,
        message: "تصنيف السؤال المحدد غير صالح.",
      });
    }
    const excludeIds = String(req.query.excludeIds || "")
      .split(",")
      .filter(Boolean);
    if (excludeIds.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({
        success: false,
        message: "معرف السؤال المستثنى غير صالح.",
      });
    }
    const randomQuestions = [2, 3].includes(state.eligibleNextStage)
      ? await getRandomQuestions(state.eligibleNextStage, config, {
          isUnder10,
          redrawCategory,
          excludeIds,
        })
      : {};
    const syllabusLabel = isUnder10
      ? "مقرر البراعم (أقل من 10 سنوات): سورتا النبأ والنازعات"
      : "مقرر الناشئة (10 سنوات فأكثر): جزء عمّ كاملاً";
    return res.json({
      student,
      ...state,
      age,
      isUnder10,
      ageTrack: isUnder10 ? "under10" : "over10",
      syllabusLabel,
      config: getPublicCompetitionConfig(config),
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
        meanings.some(
          (result) =>
            typeof result !== "boolean" &&
            !["full", "half", "zero"].includes(result),
        ) ||
        mutashabihat?.length !== config.stage2MutashabihatCount
      ) {
        return res.status(400).json({
          success: false,
          message: "عدد إجابات المرحلة الثانية لا يطابق إعدادات المسابقة.",
        });
      }
      const meaningScores = meanings.map((result) =>
        getItemScore(
          result === true ? "full" : result === false ? "zero" : result,
          config.stage2PointsPerMeaning,
        ),
      );
      const meaningsCorrect = meanings.filter(
        (result) => result === true || result === "full",
      ).length;
      const mutashabihatScores = mutashabihat.map((result) =>
        getItemScore(result, config.stage2PointsPerMutashabih),
      );
      const meaningsScore = meaningScores.reduce((sum, score) => sum + score, 0);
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
      passed = finalScore >= config.stage3PassScore;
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
      config: getPublicCompetitionConfig(config),
      students: await getFinalLeaderboard(config),
    });
  } catch (error) {
    return next(error);
  }
};

const overrideStudentResult = async (req, res, next) => {
  try {
    const { studentId, scores, manualQualification, reason = "" } = req.body;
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
    const updates = [];
    const pendingUpdates = [];
    for (const [stageString, newScore] of Object.entries(scores || {})) {
      const stage = Number(stageString);
      const evaluation =
        stage === 1
          ? await SardEvaluation.findOne({ studentId }).sort({ createdAt: -1 })
          : await SardAdvancedEvaluation.findOne({ studentId, stage });
      if (!evaluation) {
        return res.status(409).json({
          success: false,
          message: `لا توجد نتيجة للمرحلة ${stage} لتعديلها.`,
        });
      }
      const isIncompleteStage1 =
        stage === 1 && evaluation.completionStatus === "incomplete";
      if (stage === 1 && !isIncompleteStage1 && evaluation.completionStatus !== "completed") {
        return res.status(409).json({
          success: false,
          message: "لا توجد نتيجة مكتملة للمرحلة الأولى لتعديلها.",
        });
      }
      const scoreMaximum = isIncompleteStage1
        ? config.stage1MaxScore
        : evaluation.maxScore;
      if (newScore > scoreMaximum) {
        return res.status(400).json({
          success: false,
          message: "لا يمكن أن تتجاوز النتيجة الدرجة النهائية للمرحلة.",
        });
      }
      pendingUpdates.push({ stage, evaluation, newScore, isIncompleteStage1 });
    }

    for (const {
      stage,
      evaluation,
      newScore,
      isIncompleteStage1,
    } of pendingUpdates) {
      const previousScore = evaluation.finalScore;
      if (stage === 1) {
        if (isIncompleteStage1) {
          const adminName =
            `${req.user.firstName || ""} ${req.user.lastName || ""}`.trim() ||
            req.user.email;
          const completedEvaluation = await SardEvaluation.create({
            studentId,
            teacherId: req.user._id,
            evaluatedBy: { teacherId: req.user._id, name: adminName },
            completionStatus: "completed",
            maxScore: config.stage1MaxScore,
            scoreOverride: newScore,
            adminOverrides: [
              {
                previousScore: null,
                previousCompletionStatus: "incomplete",
                previousEncouragementGrade: evaluation.encouragementGrade || "",
                newScore,
                reason,
                changedBy: req.user._id,
                changedAt: new Date(),
              },
            ],
            createdAt: new Date(
              Math.max(Date.now(), evaluation.createdAt.getTime() + 1),
            ),
          });
          updates.push({ stage, evaluation: completedEvaluation });
          continue;
        }
        evaluation.scoreOverride = newScore;
      } else {
        evaluation.finalScore = newScore;
        evaluation.passed =
          newScore >=
          (stage === 2 ? config.stage2PassScore : config.stage3PassScore);
      }
      evaluation.adminOverrides.push({
        previousScore,
        newScore,
        reason,
        changedBy: req.user._id,
        changedAt: new Date(),
      });
      await evaluation.save();
      updates.push({ stage, evaluation });
    }

    if (manualQualification) {
      const { qualifiedStage, enabled, reason: qualificationReason = "" } =
        manualQualification;
      const active = config.manualQualifications.filter(
        (qualification) =>
          String(qualification.studentId) === String(studentId) &&
          qualification.qualifiedStage === qualifiedStage &&
          qualification.active !== false,
      );
      if (enabled && !active.length) {
        config.manualQualifications.push({
          studentId,
          qualifiedStage,
          reason: qualificationReason || reason,
          grantedBy: req.user._id,
          grantedAt: new Date(),
          active: true,
        });
      } else if (!enabled) {
        active.forEach((qualification) => {
          qualification.active = false;
          qualification.revokedBy = req.user._id;
          qualification.revokedAt = new Date();
        });
      }
      await config.save();
    }

    return res.json({
      success: true,
      updates,
      manualQualifications: config.manualQualifications.filter(
        (qualification) =>
          String(qualification.studentId) === String(studentId) &&
          qualification.active !== false,
      ),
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
          ...getPublicCompetitionConfig(config),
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
  overrideStudentResult,
  getPublicFinalLeaderboard,
  getRandomQuestions,
  getFamilyCompetitionProgress,
};
