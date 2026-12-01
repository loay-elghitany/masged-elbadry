const mongoose = require("mongoose");
const User = require("../models/user.model");
const SardSession = require("../models/sardSession.model");
const {
  getCompetitionConfig,
  getStudentStageState,
} = require("../utils/sardCompetition");
const {
  getFamilyCompetitionProgress,
} = require("./sardCompetition.controller");

const DEFAULT_SESSION_NOTES =
  "يرجى الحضور قبل صلاة العصر بـ 30 دقيقة وإحضار المصحف.";

const sendError = (res, status, message) =>
  res.status(status).json({ success: false, message });

const safeStudent = (student) =>
  student && {
    _id: student._id,
    firstName: student.firstName,
    lastName: student.lastName,
    competitionCode: student.competitionCode,
    gender: student.gender,
    bookedSessionId: student.bookedSessionId,
    bookedAt: student.bookedAt,
    checkedIn: student.checkedIn,
    sardEvaluated: student.sardEvaluated,
    ageOrGrade: student.ageOrGrade,
  };

const sessionCounts = async (sessionIds) => {
  if (!sessionIds.length) return new Map();
  const grouped = await User.aggregate([
    {
      $match: {
        role: "Student",
        bookedSessionId: { $in: sessionIds },
      },
    },
    {
      $group: {
        _id: "$bookedSessionId",
        bookedBoysCount: {
          $sum: { $cond: [{ $eq: ["$gender", "male"] }, 1, 0] },
        },
        bookedGirlsCount: {
          $sum: { $cond: [{ $eq: ["$gender", "female"] }, 1, 0] },
        },
        totalBookedCount: { $sum: 1 },
        checkedInCount: {
          $sum: { $cond: [{ $eq: ["$checkedIn", true] }, 1, 0] },
        },
      },
    },
  ]);
  return new Map(grouped.map((item) => [String(item._id), item]));
};

const getSessions = async (req, res, next) => {
  try {
    const sessions = await SardSession.find().sort({ date: 1 });
    const counts = await sessionCounts(sessions.map((session) => session._id));
    res.json({
      sessions: sessions.map((session) => ({
        ...session.toObject(),
        ...(counts.get(String(session._id)) || {
          bookedBoysCount: 0,
          bookedGirlsCount: 0,
          totalBookedCount: 0,
          checkedInCount: 0,
        }),
      })),
    });
  } catch (error) {
    next(error);
  }
};

const createSession = async (req, res, next) => {
  try {
    const session = await SardSession.create({
      ...req.body,
      notes: req.body.notes ?? DEFAULT_SESSION_NOTES,
    });
    res.status(201).json({ session });
  } catch (error) {
    next(error);
  }
};

const updateSession = async (req, res, next) => {
  try {
    const session = await SardSession.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true },
    );
    if (!session) return sendError(res, 404, "موعد الجمعة غير موجود.");
    res.json({ session });
  } catch (error) {
    next(error);
  }
};

const deleteSession = async (req, res, next) => {
  try {
    const session = await SardSession.findByIdAndUpdate(
      req.params.id,
      { $set: { isOpen: false } },
      { new: true },
    );
    if (!session) return sendError(res, 404, "موعد الجمعة غير موجود.");
    await User.updateMany(
      { role: "Student", bookedSessionId: session._id },
      {
        $set: {
          bookedSessionId: null,
          bookedAt: null,
          checkedIn: false,
        },
      },
    );
    await session.deleteOne();
    res.json({ message: "تم حذف الموعد وإلغاء الحجوزات المرتبطة به." });
  } catch (error) {
    next(error);
  }
};

const getAttendees = async (req, res, next) => {
  try {
    const session = await SardSession.findById(req.params.id);
    if (!session) return sendError(res, 404, "موعد الجمعة غير موجود.");
    const attendees = await User.find({
      role: "Student",
      bookedSessionId: session._id,
    })
      .select(
        "competitionCode firstName lastName gender ageOrGrade parentPhone checkedIn sardEvaluated bookedAt parentId",
      )
      .populate("parentId", "firstName lastName")
      .sort({ gender: 1, firstName: 1, lastName: 1 });
    res.json({
      attendees: attendees.map((student) => ({
        ...student.toObject(),
        parentName: student.parentId
          ? `${student.parentId.firstName || ""} ${student.parentId.lastName || ""}`.trim()
          : "",
      })),
    });
  } catch (error) {
    next(error);
  }
};

const studentBookingUpdate = async (
  studentId,
  sessionId,
  gender,
  allowClosedSession = false,
) => {
  const student = await User.findOne({ _id: studentId, role: "Student" });
  if (!student) return { error: [404, "الطالب غير موجود."] };
  const expectedBooking = {
    _id: student._id,
    role: "Student",
    bookedSessionId: student.bookedSessionId || null,
  };
  if (student.gender) expectedBooking.gender = student.gender;
  else {
    expectedBooking.$or = [
      { gender: "" },
      { gender: null },
      { gender: { $exists: false } },
    ];
  }
  if (!sessionId) {
    const updated = await User.findOneAndUpdate(
      expectedBooking,
      {
        $set: {
          bookedSessionId: null,
          bookedAt: null,
          checkedIn: false,
        },
      },
      { new: true },
    );
    if (!updated) return { error: [409, "تم تحديث الحجز بواسطة مستخدم آخر. حاول مجدداً."] };
    await releaseSlot(student.bookedSessionId, student.gender);
    return { student: updated };
  }

  if (!mongoose.isValidObjectId(sessionId)) {
    return { error: [400, "موعد الجمعة المحدد غير صالح."] };
  }
  if (!["male", "female"].includes(gender)) {
    return { error: [400, "يرجى تحديد جنس الطالب قبل حجز الموعد."] };
  }

  const session = await SardSession.findById(sessionId);
  if (!session) return { error: [404, "موعد الجمعة غير موجود."] };
  const config = await getCompetitionConfig();
  const stageState = await getStudentStageState(student._id, config);
  if (
    typeof stageState.eligibleNextStage !== "number" ||
    (session.stage || 1) !== stageState.eligibleNextStage
  ) {
    return {
      error: [
        409,
        "موعد الجمعة لا يطابق المرحلة المؤهل لها المتسابق.",
      ],
    };
  }
  if (!session.isOpen && !allowClosedSession) {
    return { error: [409, "الحجز لهذا الموعد مغلق حالياً."] };
  }

  const previousSessionId = student.bookedSessionId;
  const sameSlot =
    previousSessionId?.toString() === session._id.toString() &&
    student.gender === gender;
  if (!sameSlot) {
    const countField = gender === "male" ? "bookedBoysCount" : "bookedGirlsCount";
    const capacityField = gender === "male" ? "maxBoys" : "maxGirls";
    const reserved = await SardSession.findOneAndUpdate(
      {
        _id: session._id,
        ...(allowClosedSession ? {} : { isOpen: true }),
        [countField]: { $lt: session[capacityField] },
      },
      { $inc: { [countField]: 1 } },
      { new: true },
    );
    if (!reserved) {
      return {
        error: [
          409,
          gender === "male"
            ? "اكتمل عدد المقاعد المتاحة للبنين في هذا الموعد."
            : "اكتمل عدد المقاعد المتاحة للبنات في هذا الموعد.",
        ],
      };
    }
  }

  const updated = await User.findOneAndUpdate(
    expectedBooking,
    {
      $set: {
        gender,
        bookedSessionId: session._id,
        bookedAt: new Date(),
        checkedIn: false,
      },
    },
    { new: true },
  );
  if (!updated) {
    if (!sameSlot) await releaseSlot(session._id, gender);
    return { error: [409, "تم تحديث الحجز بواسطة مستخدم آخر. حاول مجدداً."] };
  }
  if (!sameSlot) await releaseSlot(previousSessionId, student.gender);
  return { student: updated };
};

const releaseSlot = async (sessionId, gender) => {
  if (!sessionId || !["male", "female"].includes(gender)) return;
  const countField = gender === "male" ? "bookedBoysCount" : "bookedGirlsCount";
  await SardSession.updateOne(
    { _id: sessionId, [countField]: { $gt: 0 } },
    { $inc: { [countField]: -1 } },
  );
};

const updateStudentBooking = async (req, res, next) => {
  try {
    const { studentId } = req.params;
    const { bookedSessionId, gender, checkedIn } = req.body;
    if (checkedIn !== undefined) {
      const student = await User.findOne({ _id: studentId, role: "Student" });
      if (!student) return sendError(res, 404, "الطالب غير موجود.");
      if (checkedIn && !student.bookedSessionId) {
        return sendError(res, 409, "لا يمكن تأكيد الحضور دون وجود حجز.");
      }
      const update = { checkedIn };
      if (bookedSessionId !== undefined) {
        const result = await studentBookingUpdate(
          studentId,
          bookedSessionId,
          gender ?? student.gender,
          true,
        );
        if (result.error) return sendError(res, ...result.error);
      } else if (gender !== undefined) {
        const result = await studentBookingUpdate(
          studentId,
          student.bookedSessionId,
          gender,
          true,
        );
        if (result.error) return sendError(res, ...result.error);
      }
      const updated = await User.findOneAndUpdate(
        {
          _id: studentId,
          role: "Student",
          bookedSessionId: student.bookedSessionId || null,
        },
        { $set: update },
        { new: true, runValidators: true },
      );
      if (!updated) {
        return sendError(res, 409, "تم تحديث الحجز بواسطة مستخدم آخر. حاول مجدداً.");
      }
      return res.json({ student: safeStudent(updated) });
    }

    const result = await studentBookingUpdate(
      studentId,
      bookedSessionId,
      gender,
      true,
    );
    if (result.error) return sendError(res, ...result.error);
    res.json({ student: safeStudent(result.student) });
  } catch (error) {
    next(error);
  }
};

const getAvailableSessions = async (req, res, next) => {
  try {
    const sessions = await SardSession.find({ isOpen: true }).sort({ date: 1 });
    const counts = await sessionCounts(sessions.map((session) => session._id));
    const students =
      req.user.role === "Parent"
        ? await User.find({
            _id: { $in: req.user.childrenIds || [] },
            role: "Student",
          })
            .select(
              "firstName lastName competitionCode gender bookedSessionId bookedAt checkedIn sardEvaluated ageOrGrade",
            )
        : await User.find({ _id: req.user._id, role: "Student" }).select(
            "firstName lastName competitionCode gender bookedSessionId bookedAt checkedIn sardEvaluated ageOrGrade",
          );
    const populatedStudents = await User.populate(students, {
      path: "bookedSessionId",
      select: "title date notes maxBoys maxGirls isOpen stage",
    });
    const config = await getCompetitionConfig();
    const progressedStudents = await getFamilyCompetitionProgress(
      populatedStudents,
      config,
    );
    const sessionsWithCounts = sessions.map((session) => {
      const count = counts.get(String(session._id)) || {};
      const boys = count.bookedBoysCount || 0;
      const girls = count.bookedGirlsCount || 0;
      return {
        ...session.toObject(),
        stage: session.stage || 1,
        bookedBoysCount: boys,
        bookedGirlsCount: girls,
        remainingBoys: Math.max(0, session.maxBoys - boys),
        remainingGirls: Math.max(0, session.maxGirls - girls),
      };
    });
    for (const student of progressedStudents) {
      student.availableSessions = sessionsWithCounts.filter(
        (session) => session.stage === student.eligibleNextStage,
      );
    }
    const availableSessionMap = new Map();
    for (const student of progressedStudents) {
      for (const session of student.availableSessions) {
        availableSessionMap.set(String(session._id), session);
      }
    }
    const availableSessions = req.user.role === "Student"
      ? progressedStudents[0]?.availableSessions || []
      : [...availableSessionMap.values()].sort(
          (first, second) => new Date(first.date) - new Date(second.date),
        );
    res.json({
      config,
      sessions: availableSessions,
      students: progressedStudents,
      student:
        req.user.role === "Student"
          ? progressedStudents[0] || null
          : null,
    });
  } catch (error) {
    next(error);
  }
};

const bookSession = async (req, res, next) => {
  try {
    const { studentId, sessionId, gender } = req.body;
    if (
      req.user.role === "Student" &&
      studentId !== req.user._id.toString()
    ) {
      return sendError(res, 403, "لا يمكنك حجز موعد لطالب آخر.");
    }
    if (
      req.user.role === "Parent" &&
      !(req.user.childrenIds || []).some((id) => id.toString() === studentId)
    ) {
      return sendError(res, 403, "هذا الطالب غير مرتبط بحساب ولي الأمر.");
    }
    const result = await studentBookingUpdate(studentId, sessionId, gender);
    if (result.error) return sendError(res, ...result.error);
    res.json({
      message: "تم تأكيد حجز موعد الجمعة بنجاح.",
      student: safeStudent(result.student),
    });
  } catch (error) {
    next(error);
  }
};

const cancelBooking = async (req, res, next) => {
  try {
    const { studentId } = req.params;
    if (
      req.user.role === "Student" &&
      studentId !== req.user._id.toString()
    ) {
      return sendError(res, 403, "لا يمكنك إلغاء حجز طالب آخر.");
    }
    if (
      req.user.role === "Parent" &&
      !(req.user.childrenIds || []).some((id) => id.toString() === studentId)
    ) {
      return sendError(res, 403, "هذا الطالب غير مرتبط بحساب ولي الأمر.");
    }
    const student = await User.findOne({ _id: studentId, role: "Student" });
    if (!student) return sendError(res, 404, "الطالب غير موجود.");
    const result = await studentBookingUpdate(studentId, null);
    if (result.error) return sendError(res, ...result.error);
    res.json({
      message: "تم إلغاء الحجز بنجاح.",
      student: safeStudent(result.student),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getSessions,
  createSession,
  updateSession,
  deleteSession,
  getAttendees,
  updateStudentBooking,
  getAvailableSessions,
  bookSession,
  cancelBooking,
};
