const express = require("express");
const multer = require("multer");
const {
  validateBody,
  validateParams,
} = require("../middlewares/validation.middleware");
const { registerSardStudent } = require("../controllers/sard.controller");
const { sardRegistrationSchema } = require("../validation/schemas/sard.schema");
const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");
const { cloudinaryPdfStorage } = require("../config/cloudinary");
const {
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
} = require("../controllers/sardCompetition.controller");
const {
  competitionConfigSchema,
  questionSchema,
  questionUpdateSchema,
  stageEvaluationSchema,
  adminResultOverrideSchema,
} = require("../validation/schemas/sardCompetition.schema");
const Joi = require("joi");
const {
  getSessions,
  createSession,
  updateSession,
  deleteSession,
  getAttendees,
  updateStudentBooking,
  getAvailableSessions,
  bookSession,
  cancelBooking,
} = require("../controllers/sardBooking.controller");

const router = express.Router();

router.post("/register", validateBody(sardRegistrationSchema), registerSardStudent);

const idParams = Joi.object({
  id: Joi.string().pattern(/^[a-fA-F0-9]{24}$/).required(),
});

const pdfUpload = multer({
  storage: cloudinaryPdfStorage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (file.mimetype !== "application/pdf") {
      return callback(new Error("Invalid PDF file type."));
    }
    return callback(null, true);
  },
});

router.get(
  "/config",
  authMiddleware,
  roleMiddleware("SuperAdmin", "Admin", "Teacher", "Student", "Parent"),
  getConfig,
);
router.put(
  "/config",
  authMiddleware,
  roleMiddleware("SuperAdmin", "Admin"),
  validateBody(competitionConfigSchema),
  updateConfig,
);
router.post(
  "/config/upload-pdf",
  authMiddleware,
  roleMiddleware("SuperAdmin", "Admin"),
  pdfUpload.single("pdf"),
  uploadStudyPdf,
);
router.get(
  "/questions",
  authMiddleware,
  roleMiddleware("SuperAdmin", "Admin"),
  listQuestions,
);
router.post(
  "/questions/bulk",
  authMiddleware,
  roleMiddleware("SuperAdmin", "Admin"),
  importQuestions,
);
router.post(
  "/questions",
  authMiddleware,
  roleMiddleware("SuperAdmin", "Admin"),
  validateBody(questionSchema),
  createQuestion,
);
router.patch(
  "/questions/:id",
  authMiddleware,
  roleMiddleware("SuperAdmin", "Admin"),
  validateParams(idParams),
  validateBody(questionUpdateSchema),
  updateQuestion,
);
router.delete(
  "/questions/:id",
  authMiddleware,
  roleMiddleware("SuperAdmin", "Admin"),
  validateParams(idParams),
  deleteQuestion,
);
router.get(
  "/teacher/student-stage-profile/:code",
  authMiddleware,
  roleMiddleware("Teacher", "SuperAdmin", "Admin"),
  getTeacherStudentStageProfile,
);
router.post(
  "/teacher/stage-evaluation",
  authMiddleware,
  roleMiddleware("Teacher", "SuperAdmin", "Admin"),
  validateBody(stageEvaluationSchema),
  submitStageEvaluation,
);
router.put(
  "/admin/override-result",
  authMiddleware,
  roleMiddleware("SuperAdmin"),
  validateBody(adminResultOverrideSchema),
  overrideStudentResult,
);
router.get("/final-leaderboard", getPublicFinalLeaderboard);
router.get(
  "/admin/live-board",
  authMiddleware,
  roleMiddleware("SuperAdmin", "Admin"),
  getAdminLiveBoard,
);

const studentIdParams = Joi.object({
  studentId: Joi.string().pattern(/^[a-fA-F0-9]{24}$/).required(),
});
const sessionCreateSchema = Joi.object({
  title: Joi.string().trim().min(1).required(),
  date: Joi.date().iso().required(),
  stage: Joi.number().integer().valid(1, 2, 3).default(1),
  maxBoys: Joi.number().integer().min(0).default(150),
  maxGirls: Joi.number().integer().min(0).default(150),
  isOpen: Joi.boolean().default(true),
  notes: Joi.string().allow("").default("يرجى الحضور قبل صلاة العصر بـ 30 دقيقة وإحضار المصحف."),
});
const sessionUpdateSchema = Joi.object({
  title: Joi.string().trim().min(1),
  stage: Joi.number().integer().valid(1, 2, 3),
  maxBoys: Joi.number().integer().min(0),
  maxGirls: Joi.number().integer().min(0),
  isOpen: Joi.boolean(),
  notes: Joi.string().allow(""),
}).min(1);
const bookingSchema = Joi.object({
  studentId: Joi.string().pattern(/^[a-fA-F0-9]{24}$/).required(),
  sessionId: Joi.string().pattern(/^[a-fA-F0-9]{24}$/).required(),
  gender: Joi.string().valid("male", "female").required(),
});
const adminBookingSchema = Joi.object({
  bookedSessionId: Joi.alternatives().try(
    Joi.string().pattern(/^[a-fA-F0-9]{24}$/),
    Joi.valid(null),
  ),
  gender: Joi.string().valid("male", "female", ""),
  checkedIn: Joi.boolean(),
}).min(1);

router.get(
  "/sessions",
  authMiddleware,
  roleMiddleware("SuperAdmin"),
  getSessions,
);
router.post(
  "/sessions",
  authMiddleware,
  roleMiddleware("SuperAdmin"),
  validateBody(sessionCreateSchema),
  createSession,
);
router.patch(
  "/sessions/:id",
  authMiddleware,
  roleMiddleware("SuperAdmin"),
  validateParams(idParams),
  validateBody(sessionUpdateSchema),
  updateSession,
);
router.delete(
  "/sessions/:id",
  authMiddleware,
  roleMiddleware("SuperAdmin"),
  validateParams(idParams),
  deleteSession,
);
router.get(
  "/sessions/:id/attendees",
  authMiddleware,
  roleMiddleware("SuperAdmin"),
  validateParams(idParams),
  getAttendees,
);
router.patch(
  "/students/:studentId/booking",
  authMiddleware,
  roleMiddleware("SuperAdmin"),
  validateParams(studentIdParams),
  validateBody(adminBookingSchema),
  updateStudentBooking,
);
router.get(
  "/available-sessions",
  authMiddleware,
  roleMiddleware("Student", "Parent"),
  getAvailableSessions,
);
router.post(
  "/book-session",
  authMiddleware,
  roleMiddleware("Student", "Parent"),
  validateBody(bookingSchema),
  bookSession,
);
router.delete(
  "/book-session/:studentId",
  authMiddleware,
  roleMiddleware("Student", "Parent"),
  validateParams(studentIdParams),
  cancelBooking,
);

module.exports = router;
