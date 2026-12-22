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
const {
  AGE_TRACKS,
  calculateAge,
  normalizeAgeTrack,
  resolveAgeTrack,
} = require("../utils/ageTrack");

const isQuestionForStage = (question) =>
  !(question.stage === 2 && question.category === "tafsir");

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
      nextConfig.stage3MeaningsCount * nextConfig.stage3PointsPerMeaning +
      nextConfig.stage3MutashabihatCount *
        nextConfig.stage3PointsPerMutashabih +
      nextConfig.stage3TafsirCount * nextConfig.stage3PointsPerTafsir;
    if (nextConfig.stage3PassScore > stage3MaxScore) {
      return res.status(400).json({
        success: false,
        message: "يجب ألا يتجاوز حد اجتياز المرحلة الثالثة مجموع درجاتها.",
      });
    }

    const updates = { ...req.body };
    if (
      updates.stage3QuestionsCount !== undefined &&
      updates.stage3TafsirCount === undefined
    ) {
      updates.stage3TafsirCount = updates.stage3QuestionsCount;
    } else if (updates.stage3TafsirCount !== undefined) {
      updates.stage3QuestionsCount = updates.stage3TafsirCount;
    }
    if (
      updates.stage3PointsPerQuestion !== undefined &&
      updates.stage3PointsPerTafsir === undefined
    ) {
      updates.stage3PointsPerTafsir = updates.stage3PointsPerQuestion;
    } else if (updates.stage3PointsPerTafsir !== undefined) {
      updates.stage3PointsPerQuestion = updates.stage3PointsPerTafsir;
    }
    Object.assign(config, updates);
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
    if (req.query.ageGroup !== undefined) {
      const ageGroup = normalizeAgeTrack(req.query.ageGroup);
      if (req.query.ageGroup !== "all" && !ageGroup) {
        return res.status(400).json({
          success: false,
          message: "المسار العمري المحدد غير صالح.",
        });
      }
      if (req.query.ageGroup === "all") {
        filter.ageGroup = "all";
      } else {
        filter.ageGroup =
          ageGroup === "age10to20"
            ? { $in: ["age10to20", "over10"] }
            : ageGroup;
      }
    }
    const questions = await SardQuestion.find(filter).sort({
      stage: 1,
      category: 1,
      createdAt: -1,
    });
    const config = await getCompetitionConfig();
    const readiness = {};
    for (const ageTrack of AGE_TRACKS) {
      readiness[ageTrack] = {};
      for (const category of ["meaning", "mutashabih", "tafsir"]) {
        const applicableAgeGroups =
          ageTrack === "age10to20"
            ? ["all", "age10to20", "over10"]
            : ["all", ageTrack];
        const count = await SardQuestion.countDocuments({
          stage: 3,
          category,
          isActive: true,
          $or: [
            { ageGroup: { $in: applicableAgeGroups } },
            { ageGroup: { $exists: false } },
          ],
        });
        const countField =
          category === "meaning"
            ? "stage3MeaningsCount"
            : category === "mutashabih"
              ? "stage3MutashabihatCount"
              : "stage3TafsirCount";
        readiness[ageTrack][category] = {
          active: count,
          required: config[countField],
          ready: count >= config[countField],
        };
      }
    }
    return res.json({ questions, readiness });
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
  {
    ageTrack: requestedAgeTrack,
    isUnder10 = false,
    redrawCategory,
    excludeIds = [],
  } = {},
) => {
  const ageTrack =
    normalizeAgeTrack(requestedAgeTrack) ||
    (isUnder10 ? "under10" : "age10to20");
  const isJuniorStage2 = stage === 2 && ageTrack === "under10";
  const categories =
    stage === 2
      ? [
          ["meaning", config.stage2MeaningsCount],
          ...(!isJuniorStage2
            ? [["mutashabih", config.stage2MutashabihatCount]]
            : []),
        ]
      : [
          ["meaning", config.stage3MeaningsCount],
          ["mutashabih", config.stage3MutashabihatCount],
          ["tafsir", config.stage3TafsirCount],
        ];

  const questions = isJuniorStage2 ? { mutashabih: [] } : {};
  const requestedCategories = redrawCategory
    ? categories.filter(([category]) => category === redrawCategory)
    : categories;
  for (const [category, count] of requestedCategories) {
    const match = {
      stage,
      category,
      isActive: true,
      ...(stage === 2 && !isJuniorStage2
        ? { ageGroup: { $ne: "under10" } }
        : {}),
      ...(stage === 3
        ? {
            $or: [
              {
                ageGroup:
                  ageTrack === "age10to20"
                    ? { $in: ["all", "age10to20", "over10"] }
                    : { $in: ["all", ageTrack] },
              },
              { ageGroup: { $exists: false } },
            ],
          }
        : {}),
      ...(excludeIds.length ? { _id: { $nin: excludeIds } } : {}),
    };
    const draw = (query, size) =>
      SardQuestion.aggregate([{ $match: query }, { $sample: { size } }]);
    if (isJuniorStage2) {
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
      const drawn = await draw(match, count);
      if (stage === 2 && drawn.length < count) {
        const fallbackMatch = {
          stage,
          category,
          isActive: true,
          ...(excludeIds.length ? { _id: { $nin: excludeIds } } : {}),
        };
        const fallback = await draw(
          fallbackMatch,
          count - drawn.length,
        );
        questions[category] = [...drawn, ...fallback];
      } else {
        questions[category] = drawn;
      }
    }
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
    if (req.query.ageTrack !== undefined && !normalizeAgeTrack(req.query.ageTrack)) {
      return res.status(400).json({
        success: false,
        message: "المسار العمري المحدد غير صالح.",
      });
    }
    const age = calculateAge(student);
    const ageTrack = normalizeAgeTrack(req.query.ageTrack) || resolveAgeTrack(age);
    const isUnder10 = ageTrack === "under10";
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
          ageTrack,
          isUnder10,
          redrawCategory,
          excludeIds,
        })
      : {};
    const syllabusLabel = isUnder10
      ? "مقرر البراعم (أقل من 10 سنوات): سورتا النبأ والنازعات"
      : ageTrack === "age10to20"
        ? "مقرر الناشئة والشباب (من 10 إلى 20 سنة): جزء عمّ كاملاً"
        : "مقرر الكبار (فوق 20 سنة): جزء عمّ كاملاً";
    return res.json({
      student,
      ...state,
      age,
      isUnder10,
      ageTrack,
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
      if (req.body.ageTrack !== undefined && !normalizeAgeTrack(req.body.ageTrack)) {
        return res.status(400).json({
          success: false,
          message: "المسار العمري المحدد غير صالح.",
        });
      }
      const age = calculateAge(student);
      const ageTrack =
        normalizeAgeTrack(req.body.ageTrack) || resolveAgeTrack(age);
      const isUnder10 = ageTrack === "under10";
      const expectedMutashabihatCount = isUnder10
        ? 0
        : config.stage2MutashabihatCount;
      const expectedQuestionCount =
        config.stage2MeaningsCount + expectedMutashabihatCount;
      if (
        !Array.isArray(meanings) ||
        meanings.length !== config.stage2MeaningsCount ||
        meanings.some(
          (result) =>
            typeof result !== "boolean" &&
            !["full", "half", "zero"].includes(result),
        ) ||
        !Array.isArray(mutashabihat) ||
        mutashabihat.length !== expectedMutashabihatCount ||
        meanings.length + mutashabihat.length !== expectedQuestionCount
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
        mutashabihat.length * config.stage2PointsPerMutashabih;
      const configuredMaxScore =
        config.stage2MeaningsCount * config.stage2PointsPerMeaning +
        config.stage2MutashabihatCount *
          config.stage2PointsPerMutashabih;
      const adjustedPassScore =
        configuredMaxScore > 0
          ? (config.stage2PassScore * maxScore) / configuredMaxScore
          : config.stage2PassScore;
      passed = finalScore >= adjustedPassScore;
      breakdown = {
        meaningsCorrect,
        meaningsTotal: meanings.length,
        meaningResults: meanings.map((result) =>
          result === true ? "full" : result === false ? "zero" : result,
        ),
        meaningsScore,
        mutashabihatResults: mutashabihat,
        mutashabihatScores,
        mutashabihatScore,
        tafsirScores: [],
        tafsirScore: 0,
      };
    } else {
      if (req.body.ageTrack !== undefined && !normalizeAgeTrack(req.body.ageTrack)) {
        return res.status(400).json({
          success: false,
          message: "المسار العمري المحدد غير صالح.",
        });
      }
      const ageTrack =
        normalizeAgeTrack(req.body.ageTrack) ||
        resolveAgeTrack(calculateAge(student));
      const meanings = req.body.meaningResults;
      const mutashabihat = req.body.mutashabihatResults;
      const tafsir = req.body.tafsirResults;
      if (
        !Array.isArray(meanings) ||
        meanings.length !== config.stage3MeaningsCount ||
        meanings.some(
          (result) =>
            typeof result !== "boolean" &&
            !["full", "half", "zero"].includes(result),
        ) ||
        !Array.isArray(mutashabihat) ||
        mutashabihat.length !== config.stage3MutashabihatCount ||
        mutashabihat.some(
          (result) => !["full", "half", "zero"].includes(result),
        ) ||
        !Array.isArray(tafsir) ||
        tafsir.length !== config.stage3TafsirCount ||
        tafsir.some((result) => !["full", "half", "zero"].includes(result))
      ) {
        return res.status(400).json({
          success: false,
          message: "عدد إجابات المرحلة الثالثة لا يطابق إعدادات المسابقة.",
        });
      }
      const normalizedMeanings = meanings.map((result) =>
        result === true ? "full" : result === false ? "zero" : result,
      );
      const meaningScores = normalizedMeanings.map((result) =>
        getItemScore(result, config.stage3PointsPerMeaning),
      );
      const mutashabihatScores = mutashabihat.map((result) =>
        getItemScore(result, config.stage3PointsPerMutashabih),
      );
      const tafsirScores = tafsir.map((result) =>
        getItemScore(result, config.stage3PointsPerTafsir),
      );
      const meaningsScore = meaningScores.reduce((sum, score) => sum + score, 0);
      const mutashabihatScore = mutashabihatScores.reduce(
        (sum, score) => sum + score,
        0,
      );
      const tafsirScore = tafsirScores.reduce((sum, score) => sum + score, 0);
      finalScore = meaningsScore + mutashabihatScore + tafsirScore;
      maxScore =
        config.stage3MeaningsCount * config.stage3PointsPerMeaning +
        config.stage3MutashabihatCount * config.stage3PointsPerMutashabih +
        config.stage3TafsirCount * config.stage3PointsPerTafsir;
      passed = finalScore >= config.stage3PassScore;
      breakdown = {
        meaningsCorrect: normalizedMeanings.filter((result) => result === "full")
          .length,
        meaningsTotal: normalizedMeanings.length,
        meaningResults: normalizedMeanings,
        meaningsScore,
        mutashabihatResults: mutashabihat,
        mutashabihatScores,
        mutashabihatScore,
        tafsirResults: tafsir,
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
          ageTrack:
            stage === 3
              ? normalizeAgeTrack(req.body.ageTrack) ||
                resolveAgeTrack(calculateAge(student))
              : normalizeAgeTrack(req.body.ageTrack) ||
                resolveAgeTrack(calculateAge(student)),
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

const getAdminLiveBoard = async (req, res, next) => {
  try {
    const config = await getCompetitionConfig();
    const students = await User.find({
      role: "Student",
      competitionCode: { $exists: true, $ne: "" },
    })
      .select("firstName lastName competitionCode age birthDate ageOrGrade")
      .lean();
    const evaluations = await SardAdvancedEvaluation.find({
      stage: 3,
      studentId: { $in: students.map((student) => student._id) },
    }).lean();
    const evaluationById = new Map(
      evaluations.map((evaluation) => [String(evaluation.studentId), evaluation]),
    );
    const contestants = students.flatMap((student) => {
      const evaluation = evaluationById.get(String(student._id));
      if (!evaluation) return [];
      return [{
        _id: student._id,
        firstName: student.firstName,
        lastName: student.lastName,
        competitionCode: student.competitionCode,
        ageTrack:
          normalizeAgeTrack(evaluation.ageTrack) ||
          resolveAgeTrack(calculateAge(student)),
        stage3Score: evaluation.finalScore,
        maxScore: evaluation.maxScore,
        rank: null,
      }];
    });
    for (const ageTrack of AGE_TRACKS) {
      contestants
        .filter((student) => student.ageTrack === ageTrack)
        .sort(
          (first, second) =>
            second.stage3Score - first.stage3Score ||
            first.competitionCode.localeCompare(second.competitionCode),
        )
        .forEach((student, index) => {
          student.rank = index + 1;
        });
    }
    contestants.sort((first, second) =>
      first.competitionCode.localeCompare(second.competitionCode),
    );
    return res.json({
      config: getPublicCompetitionConfig(config),
      contestants,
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
  getAdminLiveBoard,
  getRandomQuestions,
  getFamilyCompetitionProgress,
};
