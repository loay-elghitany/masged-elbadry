const User = require("../models/user.model");
const SardEvaluation = require("../models/sardEvaluation.model");
const SardAdvancedEvaluation = require("../models/sardAdvancedEvaluation.model");
const SardCompetitionConfig = require("../models/sardCompetitionConfig.model");
const { normalizeAgeTrack, resolveStudentAgeTrack } = require("./ageTrack");

const JUNIOR_SURAHS = ["النبأ", "النازعات"];

const getCompetitionConfig = async () => {
  const config = await SardCompetitionConfig.findByIdAndUpdate(
    "sard-competition",
    { $setOnInsert: { _id: "sard-competition" } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  if (config.$isDefault("stage3TafsirCount")) {
    config.stage3TafsirCount = config.stage3QuestionsCount;
  }
  if (config.$isDefault("stage3PointsPerTafsir")) {
    config.stage3PointsPerTafsir = config.stage3PointsPerQuestion;
  }
  return config;
};

const getStudyMaterials = (config) => {
  const materials = config.studyMaterials || [];
  if (materials.length) return materials;

  return [2, 3]
    .map((stage) => ({
      stage,
      title: config[`stage${stage}PdfTitle`] || `حقيبة المرحلة ${stage}`,
      url: config[`stage${stage}PdfUrl`] || "",
    }))
    .filter((material) => material.url);
};

const getPublicCompetitionConfig = (config) => {
  const { manualQualifications, ...publicConfig } = config.toObject();
  return {
    ...publicConfig,
    studyMaterials: getStudyMaterials(config),
  };
};

const normalizeStage1Score = (evaluation, config) => {
  if (
    !evaluation ||
    evaluation.completionStatus === "incomplete" ||
    !Number.isFinite(evaluation.finalScore) ||
    !Number.isFinite(evaluation.maxScore) ||
    evaluation.maxScore <= 0
  ) {
    return null;
  }
  return (evaluation.finalScore / evaluation.maxScore) * config.stage1MaxScore;
};

const getStudentStageState = async (studentId, config) => {
  const competitionConfig = config || (await getCompetitionConfig());
  const [stage1, advanced] = await Promise.all([
    SardEvaluation.findOne({ studentId }).sort({ createdAt: -1 }).lean(),
    SardAdvancedEvaluation.find({ studentId }).lean(),
  ]);
  const stage2 = advanced.find((evaluation) => evaluation.stage === 2) || null;
  const stage3 = advanced.find((evaluation) => evaluation.stage === 3) || null;
  const activeQualifications = (competitionConfig.manualQualifications || [])
    .filter(
      (qualification) =>
        qualification.active !== false &&
        String(qualification.studentId) === String(studentId),
    );
  const manuallyQualifiedForStage2 = activeQualifications.some(
    (qualification) => qualification.qualifiedStage === 2,
  );
  const manuallyQualifiedForStage3 = activeQualifications.some(
    (qualification) => qualification.qualifiedStage === 3,
  );
  const normalizedStage1Score = normalizeStage1Score(stage1, competitionConfig);
  const stage1Passed =
    normalizedStage1Score !== null &&
    normalizedStage1Score >= competitionConfig.stage1PassScore;
  const stage2Passed = Boolean(stage2?.passed);

  let eligibleNextStage;
  if (manuallyQualifiedForStage2 && !stage2) {
    eligibleNextStage = 2;
  } else if (manuallyQualifiedForStage3 && !stage3) {
    eligibleNextStage = 3;
  } else if (stage2 && !stage2Passed && !manuallyQualifiedForStage3) {
    eligibleNextStage = "eliminated";
  } else if (!stage1) {
    eligibleNextStage = 1;
  } else if (!stage1Passed) {
    eligibleNextStage = "eliminated";
  } else if (competitionConfig.stage2Enabled && !stage2) {
    eligibleNextStage = 2;
  } else if (
    competitionConfig.stage2Enabled &&
    !stage2Passed &&
    !manuallyQualifiedForStage3
  ) {
    eligibleNextStage = "eliminated";
  } else if (competitionConfig.stage3Enabled && !stage3) {
    eligibleNextStage = 3;
  } else {
    eligibleNextStage = "completed";
  }

  return {
    stage1: stage1
      ? {
          ...stage1,
          passed: stage1Passed,
          normalizedScore: normalizedStage1Score,
        }
      : null,
    stage2,
    stage3,
    manualQualifications: activeQualifications,
    eligibleNextStage,
    stageProgress: {
      stage1: {
        evaluated: Boolean(stage1),
        finalScore: stage1?.finalScore ?? null,
        maxScore: stage1?.maxScore ?? null,
        normalizedScore: normalizedStage1Score,
        passed: stage1Passed,
      },
      stage2: {
        evaluated: Boolean(stage2),
        finalScore: stage2?.finalScore ?? null,
        maxScore: stage2?.maxScore ?? null,
        passed: stage2Passed,
        manuallyQualified: manuallyQualifiedForStage2,
      },
      stage3: {
        evaluated: Boolean(stage3),
        finalScore: stage3?.finalScore ?? null,
        maxScore: stage3?.maxScore ?? null,
        passed: Boolean(stage3?.passed),
        manuallyQualified: manuallyQualifiedForStage3,
      },
    },
  };
};

const getFinalLeaderboard = async (config) => {
  const competitionConfig = config || (await getCompetitionConfig());
  const students = await User.find({
    role: "Student",
    competitionCode: { $exists: true, $ne: "" },
  })
    .select("firstName lastName competitionCode age birthDate ageOrGrade")
    .lean();
  if (!students.length) return [];

  const studentIds = students.map((student) => student._id);
  const [stage1Evaluations, advancedEvaluations] = await Promise.all([
    SardEvaluation.find({ studentId: { $in: studentIds } })
      .sort({ createdAt: -1 })
      .lean(),
    SardAdvancedEvaluation.find({ studentId: { $in: studentIds } }).lean(),
  ]);
  const latestStage1ByStudent = new Map();
  for (const evaluation of stage1Evaluations) {
    const id = String(evaluation.studentId);
    if (!latestStage1ByStudent.has(id)) latestStage1ByStudent.set(id, evaluation);
  }
  const advancedByStudent = new Map();
  for (const evaluation of advancedEvaluations) {
    const id = String(evaluation.studentId);
    if (!advancedByStudent.has(id)) advancedByStudent.set(id, {});
    advancedByStudent.get(id)[`stage${evaluation.stage}`] = evaluation;
  }

  const qualified = students.flatMap((student) => {
    const id = String(student._id);
    const stage1 = latestStage1ByStudent.get(id);
    const advanced = advancedByStudent.get(id) || {};
    const stage2 = advanced.stage2;
    const stage3 = advanced.stage3;
    const stage1Score = normalizeStage1Score(stage1, competitionConfig);
    if (
      stage1Score === null ||
      stage1Score < competitionConfig.stage1PassScore ||
      (competitionConfig.stage2Enabled &&
        (!stage2 || (!stage2.passed && !activeManualQualification(
          competitionConfig,
          id,
          3,
        )))) ||
      (competitionConfig.stage3Enabled && !stage3)
    ) {
      return [];
    }

    const stage2Score = stage2?.finalScore || 0;
    const stage3Score = stage3?.finalScore || 0;
    const totalScore =
      competitionConfig.finalRankingMode === "stage3_only"
        ? stage3Score
        : competitionConfig.finalRankingMode === "all_stages"
          ? stage1Score + stage2Score + stage3Score
          : stage2Score + stage3Score;

    return [
      {
        _id: student._id,
        firstName: student.firstName,
        lastName: student.lastName,
        competitionCode: student.competitionCode,
        ageTrack:
          normalizeAgeTrack(stage3?.ageTrack) ||
          resolveStudentAgeTrack(student),
        stage1Score,
        stage1RawScore: stage1.finalScore,
        stage1MaxScore: stage1.maxScore,
        stage2Score,
        stage3Score,
        totalScore,
      },
    ];
  });

  return ["under10", "age10to20", "over20"].flatMap((ageTrack) =>
    qualified
      .filter((student) => student.ageTrack === ageTrack)
      .sort((first, second) => {
        if (competitionConfig.finalRankingMode === "stage3_only") {
          return (
            second.stage3Score - first.stage3Score ||
            first.competitionCode.localeCompare(second.competitionCode)
          );
        }
        return (
          second.totalScore - first.totalScore ||
          second.stage3Score - first.stage3Score ||
          second.stage2Score - first.stage2Score ||
          second.stage1Score - first.stage1Score ||
          first.competitionCode.localeCompare(second.competitionCode)
        );
      })
      .map((student, index) => ({
        ...student,
        rank: index + 1,
        isHonored: index < competitionConfig.honorsTopCount,
      })),
  );
};

const activeManualQualification = (config, studentId, stage) =>
  (config.manualQualifications || []).some(
    (qualification) =>
      qualification.active !== false &&
      String(qualification.studentId) === String(studentId) &&
      qualification.qualifiedStage === stage,
  );

module.exports = {
  getCompetitionConfig,
  getStudyMaterials,
  getPublicCompetitionConfig,
  getStudentStageState,
  getFinalLeaderboard,
  normalizeStage1Score,
  JUNIOR_SURAHS,
};
