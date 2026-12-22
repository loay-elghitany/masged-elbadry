const express = require("express");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");
const ApiError = require("../utils/apiError");
const normalizePhone = require("../utils/normalizePhone");
const User = require("../models/user.model");
const Sequence = require("../models/sequence.model");
const CampConfig = require("../models/campConfig.model");
const CampRegistration = require("../models/campRegistration.model");
const CampDay = require("../models/campDay.model");
const CampAttendance = require("../models/campAttendance.model");
const CampQuizSubmission = require("../models/campQuizSubmission.model");
const CampReward = require("../models/campReward.model");
const CampRedemption = require("../models/campRedemption.model");

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

const getConfig = () =>
  CampConfig.findByIdAndUpdate(
    "mid-year-camp",
    { $setOnInsert: { _id: "mid-year-camp" } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

const recomputeCampPoints = async (studentId) => {
  const [attendance, quizzes] = await Promise.all([
    CampAttendance.find({ studentId }),
    CampQuizSubmission.find({ studentId }),
  ]);
  const attendanceTotal = attendance.reduce(
    (sum, row) => sum + Number(row.attendancePoints || 0) + Number(row.recitationPoints || 0) + Number(row.effortPoints || 0),
    0,
  );
  const quizTotal = quizzes.reduce((sum, row) => sum + Number(row.awardedPoints || 0), 0);
  await CampRegistration.updateOne(
    { studentId },
    { $set: { totalCampPoints: attendanceTotal + quizTotal } },
  );
};

const publicRouter = express.Router();
publicRouter.get("/public-info", asyncHandler(async (req, res) => {
  const config = await getConfig();
  const registered = await CampRegistration.countDocuments({ status: "active" });
  res.json({
    success: true,
    title: config.title,
    isRegistrationOpen: config.isRegistrationOpen,
    remainingCapacity: Math.max(0, config.maxCapacity - registered),
  });
}));

publicRouter.post("/lookup", asyncHandler(async (req, res) => {
  const code = String(req.body.competitionCode || "").trim().toUpperCase();
  const phone = normalizePhone(req.body.parentPhone || req.body.phone || "");
  const query = code
    ? { competitionCode: code }
    : phone
      ? { $or: [{ parentPhoneNormalized: phone }, { phone }] }
      : null;
  if (!query) throw new ApiError("أدخل كود BDR أو رقم ولي الأمر.", 400);
  const student = await User.findOne(query).select("firstName lastName competitionCode ageOrGrade age phone parentPhoneNormalized");
  if (!student) throw new ApiError("لم يتم العثور على طالب بهذه البيانات.", 404);
  res.json({
    success: true,
    student: {
      id: student._id,
      name: `${student.firstName || ""} ${student.lastName || ""}`.trim(),
      competitionCode: student.competitionCode,
      ageOrGrade: student.ageOrGrade || (student.age != null ? String(student.age) : ""),
    },
  });
}));

publicRouter.post("/register", asyncHandler(async (req, res) => {
  const config = await getConfig();
  if (!config.isRegistrationOpen) throw new ApiError("التسجيل في الكامب مغلق حالياً.", 403);
  const activeCount = await CampRegistration.countDocuments({ status: "active" });
  if (activeCount >= config.maxCapacity) throw new ApiError("اكتملت السعة القصوى للكامب.", 403);

  let student;
  const code = String(req.body.competitionCode || req.body.existingStudentCode || "").trim().toUpperCase();
  if (req.body.existingStudentId || code) {
    student = req.body.existingStudentId
      ? await User.findById(req.body.existingStudentId)
      : await User.findOne({ competitionCode: code });
    if (!student) throw new ApiError("لم يتم العثور على الطالب.", 404);
  } else {
    const parentName = String(req.body.parentName || "").trim();
    const parentPhone = normalizePhone(req.body.parentPhone || req.body.phone || "");
    const studentName = String(req.body.studentName || req.body.name || "").trim();
    if (!parentName || !parentPhone || !studentName) throw new ApiError("يرجى إدخال بيانات ولي الأمر والطالب.", 400);
    await Sequence.updateOne({ _id: "sard-registration" }, [{ $set: { value: { $max: [{ $ifNull: ["$value", 0] }, 100] } } }], { upsert: true });
    const sequence = await Sequence.findOneAndUpdate({ _id: "sard-registration" }, { $inc: { value: 1 } }, { new: true });
    const competitionCode = `BDR-${sequence.value}`;
    const nameParts = studentName.split(/\s+/);
    const firstName = nameParts.shift();
    const lastName = nameParts.join(" ") || firstName;
    const slug = competitionCode.toLowerCase().replace(/[^a-z0-9]+/g, ".");
    let email = `camp.${slug}@albadri.local`;
    let suffix = 1;
    while (await User.exists({ email })) email = `camp.${slug}.${suffix++}@albadri.local`;
    const password = await bcrypt.hash(crypto.randomBytes(8).toString("hex"), 10);
    student = await User.create({
      firstName,
      lastName,
      email,
      password,
      role: "Student",
      phone: parentPhone,
      parentPhoneNormalized: parentPhone,
      competitionCode,
      ageOrGrade: String(req.body.ageOrGrade || req.body.age || ""),
    });
  }

  const existing = await CampRegistration.findOne({ studentId: student._id });
  if (existing) {
    if (existing.status === "cancelled") {
      existing.status = "active";
      existing.ageOrGrade = req.body.ageOrGrade || existing.ageOrGrade;
      await existing.save();
    }
    return res.json({ success: true, alreadyRegistered: true, student: { id: student._id, name: `${student.firstName} ${student.lastName}`.trim(), competitionCode: student.competitionCode } });
  }
  await CampRegistration.create({
    studentId: student._id,
    ageOrGrade: req.body.ageOrGrade || student.ageOrGrade || "",
    notes: req.body.notes || "",
  });
  res.status(201).json({ success: true, alreadyRegistered: false, student: { id: student._id, name: `${student.firstName} ${student.lastName}`.trim(), competitionCode: student.competitionCode } });
}));

const adminRouter = express.Router();
adminRouter.use(authMiddleware, roleMiddleware("SuperAdmin"));
adminRouter.get("/config", asyncHandler(async (req, res) => res.json({ success: true, config: await getConfig() })));
adminRouter.put("/config", asyncHandler(async (req, res) => {
  const allowed = ["title", "isRegistrationOpen", "maxCapacity", "attendancePoints", "punctualityBonus", "effortPointsMax", "recitationPointsMax"];
  const update = {};
  allowed.forEach((key) => { if (req.body[key] !== undefined) update[key] = req.body[key]; });
  res.json({ success: true, config: await CampConfig.findByIdAndUpdate("mid-year-camp", { $set: update }, { new: true, upsert: true, setDefaultsOnInsert: true }) });
}));

adminRouter.get("/days", asyncHandler(async (req, res) => res.json({ success: true, days: await CampDay.find().sort({ dayNumber: 1 }) })));
adminRouter.post("/days", asyncHandler(async (req, res) => {
  const day = await CampDay.create(req.body);
  res.status(201).json({ success: true, day });
}));
adminRouter.put("/days/:id", asyncHandler(async (req, res) => {
  const day = await CampDay.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!day) throw new ApiError("اليوم غير موجود.", 404);
  res.json({ success: true, day });
}));
adminRouter.delete("/days/:id", asyncHandler(async (req, res) => {
  await CampDay.findByIdAndDelete(req.params.id);
  res.json({ success: true });
}));
adminRouter.post("/days/reorder", asyncHandler(async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  await Promise.all(ids.map((id, index) => CampDay.updateOne({ _id: id }, { $set: { dayNumber: 100000 + index } })));
  await Promise.all(ids.map((id, index) => CampDay.updateOne({ _id: id }, { $set: { dayNumber: index + 1 } })));
  res.json({ success: true, days: await CampDay.find().sort({ dayNumber: 1 }) });
}));

adminRouter.get("/registrations", asyncHandler(async (req, res) => {
  const query = {};
  if (req.query.status) query.status = req.query.status;
  let registrations = await CampRegistration.find(query).populate("studentId", "firstName lastName competitionCode phone");
  const search = String(req.query.search || "").trim().toLowerCase();
  if (search) registrations = registrations.filter((r) => `${r.studentId?.firstName} ${r.studentId?.lastName} ${r.studentId?.competitionCode}`.toLowerCase().includes(search));
  res.json({ success: true, registrations });
}));
adminRouter.get("/registrations/export", asyncHandler(async (req, res) => {
  const registrations = await CampRegistration.find().populate("studentId", "firstName lastName competitionCode phone");
  const rows = [["name", "code", "phone", "ageOrGrade", "totalCampPoints", "spentCampPoints"]];
  registrations.forEach((r) => rows.push([`${r.studentId?.firstName || ""} ${r.studentId?.lastName || ""}`.trim(), r.studentId?.competitionCode || "", r.studentId?.phone || "", r.ageOrGrade || "", r.totalCampPoints, r.spentCampPoints]));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.send(rows.map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n"));
}));
adminRouter.get("/leaderboard", asyncHandler(async (req, res) => {
  const rows = await CampRegistration.find({ status: "active" }).populate("studentId", "firstName lastName competitionCode").sort({ totalCampPoints: -1 });
  res.json({ success: true, leaderboard: rows });
}));
adminRouter.post("/attendance", asyncHandler(async (req, res) => {
  const { dayId, studentId, competitionCode, status, recitationPoints = 0, effortPoints = 0, note = "" } = req.body;
  let student = studentId ? await User.findById(studentId) : null;
  if (!student && competitionCode) student = await User.findOne({ competitionCode: String(competitionCode).toUpperCase() });
  if (!student) throw new ApiError("الطالب غير موجود.", 404);
  const [day, config] = await Promise.all([CampDay.findById(dayId), getConfig()]);
  if (!day) throw new ApiError("اليوم غير موجود.", 404);
  const attendancePoints = status === "present" ? Number(config.attendancePoints || 0) + Number(config.punctualityBonus || 0) : status === "late" ? Number(config.attendancePoints || 0) : 0;
  const record = await CampAttendance.findOneAndUpdate(
    { studentId: student._id, dayId },
    { $set: { status, attendancePoints, recitationPoints: Math.min(Number(recitationPoints || 0), config.recitationPointsMax), effortPoints: Math.min(Number(effortPoints || 0), config.effortPointsMax), note, recordedBy: req.user._id, recordedAt: new Date() } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
  await recomputeCampPoints(student._id);
  res.json({ success: true, attendance: record });
}));
adminRouter.get("/rewards", asyncHandler(async (req, res) => res.json({ success: true, rewards: await CampReward.find().sort({ createdAt: -1 }) })));
adminRouter.post("/rewards", asyncHandler(async (req, res) => res.status(201).json({ success: true, reward: await CampReward.create(req.body) })));
adminRouter.put("/rewards/:id", asyncHandler(async (req, res) => res.json({ success: true, reward: await CampReward.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }) })));
adminRouter.delete("/rewards/:id", asyncHandler(async (req, res) => { await CampReward.findByIdAndDelete(req.params.id); res.json({ success: true }); }));
adminRouter.get("/redemptions", asyncHandler(async (req, res) => res.json({ success: true, redemptions: await CampRedemption.find().populate("studentId", "firstName lastName competitionCode").populate("rewardId") })));
adminRouter.put("/redemptions/:id", asyncHandler(async (req, res) => {
  const redemption = await CampRedemption.findById(req.params.id);
  if (!redemption) throw new ApiError("الاستبدال غير موجود.", 404);
  if (req.body.status === "cancelled" && redemption.status !== "cancelled") {
    redemption.status = "cancelled";
    await redemption.save();
    await CampRegistration.updateOne({ studentId: redemption.studentId }, { $inc: { spentCampPoints: -redemption.pointsSpent } });
    const reward = await CampReward.findById(redemption.rewardId);
    if (reward && reward.stock !== null) await CampReward.updateOne({ _id: reward._id }, { $inc: { stock: 1 } });
  } else if (["pending", "approved"].includes(req.body.status)) {
    redemption.status = req.body.status;
    await redemption.save();
  }
  res.json({ success: true, redemption });
}));

const studentRouter = express.Router();
studentRouter.use(authMiddleware, roleMiddleware("Student"));
studentRouter.get("/dashboard", asyncHandler(async (req, res) => {
  const registration = await CampRegistration.findOne({ studentId: req.user._id });
  if (!registration) throw new ApiError("أنت غير مسجل في الكامب.", 404);
  const [days, attendance, quizzes, rewards, redemptions, ranking] = await Promise.all([
    CampDay.find().sort({ dayNumber: 1 }),
    CampAttendance.find({ studentId: req.user._id }),
    CampQuizSubmission.find({ studentId: req.user._id }),
    CampReward.find({ isActive: true }).sort({ pointsCost: 1 }),
    CampRedemption.find({ studentId: req.user._id }).populate("rewardId"),
    CampRegistration.find({ status: "active" }).sort({ totalCampPoints: -1, _id: 1 }),
  ]);
  const publicDays = days.map((day) => {
    const d = day.toObject();
    d.quizQuestions = (d.quizQuestions || []).map(({ correctIndex, ...q }) => q);
    return d;
  });
  const rankIndex = ranking.findIndex((r) => String(r.studentId) === String(req.user._id));
  res.json({
    success: true,
    registration: { status: registration.status, totalCampPoints: registration.totalCampPoints, spentCampPoints: registration.spentCampPoints, availablePoints: registration.totalCampPoints - registration.spentCampPoints },
    rank: rankIndex >= 0 ? rankIndex + 1 : null,
    days: publicDays,
    attendance,
    quizResults: quizzes,
    rewards,
    redemptions,
  });
}));
studentRouter.post("/days/:dayId/quiz", asyncHandler(async (req, res) => {
  const registration = await CampRegistration.findOne({ studentId: req.user._id, status: "active" });
  if (!registration) throw new ApiError("أنت غير مسجل في الكامب.", 403);
  const day = await CampDay.findById(req.params.dayId);
  if (!day) throw new ApiError("اليوم غير موجود.", 404);
  if (!day.isQuizOpen) throw new ApiError("اختبار هذا اليوم مغلق.", 403);
  if (await CampQuizSubmission.exists({ studentId: req.user._id, dayId: day._id })) throw new ApiError("تم تقديم هذا الاختبار مسبقاً.", 409);
  const answers = Array.isArray(req.body.answers) ? req.body.answers : [];
  let score = 0;
  let maxScore = 0;
  const breakdown = day.quizQuestions.map((question, index) => {
    const points = Number(question.points || 0);
    maxScore += points;
    const correct = Number(answers[index]) === question.correctIndex;
    if (correct) score += points;
    return { index, correct, correctIndex: question.correctIndex, awardedPoints: correct ? points : 0 };
  });
  const submission = await CampQuizSubmission.create({ studentId: req.user._id, dayId: day._id, answers, score, maxScore, awardedPoints: score });
  await recomputeCampPoints(req.user._id);
  res.status(201).json({ success: true, submission: { score, maxScore, awardedPoints: score, breakdown } });
}));
studentRouter.post("/rewards/:rewardId/redeem", asyncHandler(async (req, res) => {
  const [registration, reward] = await Promise.all([CampRegistration.findOne({ studentId: req.user._id, status: "active" }), CampReward.findById(req.params.rewardId)]);
  if (!registration) throw new ApiError("أنت غير مسجل في الكامب.", 403);
  if (!reward || !reward.isActive) throw new ApiError("الجائزة غير متاحة.", 404);
  if (reward.stock !== null && reward.stock <= 0) throw new ApiError("نفد مخزون الجائزة.", 409);
  if (registration.totalCampPoints - registration.spentCampPoints < reward.pointsCost) throw new ApiError("الرصيد غير كافٍ.", 409);

  const stockFilter = reward.stock === null ? { _id: reward._id } : { _id: reward._id, stock: { $gt: 0 } };
  const updatedReward = await CampReward.findOneAndUpdate(stockFilter, reward.stock === null ? {} : { $inc: { stock: -1 } }, { new: true });
  if (!updatedReward) throw new ApiError("نفد مخزون الجائزة.", 409);
  await CampRegistration.updateOne({ _id: registration._id }, { $inc: { spentCampPoints: reward.pointsCost } });
  let voucherCode;
  for (let i = 0; i < 20; i += 1) {
    voucherCode = `CAMP-${crypto.randomInt(1000, 10000)}`;
    if (!(await CampRedemption.exists({ voucherCode }))) break;
  }
  try {
    const redemption = await CampRedemption.create({ studentId: req.user._id, rewardId: reward._id, pointsSpent: reward.pointsCost, voucherCode });
    res.status(201).json({ success: true, redemption });
  } catch (error) {
    await CampRegistration.updateOne({ _id: registration._id }, { $inc: { spentCampPoints: -reward.pointsCost } });
    if (reward.stock !== null) await CampReward.updateOne({ _id: reward._id }, { $inc: { stock: 1 } });
    throw error;
  }
}));

module.exports = { publicRouter, adminRouter, studentRouter };
