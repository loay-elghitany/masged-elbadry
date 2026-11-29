const express = require("express");
const {
  validateBody,
  validateParams,
} = require("../middlewares/validation.middleware");
const { registerSardStudent } = require("../controllers/sard.controller");
const { sardRegistrationSchema } = require("../validation/schemas/sard.schema");
const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");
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
const studentIdParams = Joi.object({
  studentId: Joi.string().pattern(/^[a-fA-F0-9]{24}$/).required(),
});
const sessionCreateSchema = Joi.object({
  title: Joi.string().trim().min(1).required(),
  date: Joi.date().iso().required(),
  maxBoys: Joi.number().integer().min(0).default(150),
  maxGirls: Joi.number().integer().min(0).default(150),
  isOpen: Joi.boolean().default(true),
  notes: Joi.string().allow("").default("يرجى الحضور قبل صلاة العصر بـ 30 دقيقة وإحضار المصحف."),
});
const sessionUpdateSchema = Joi.object({
  title: Joi.string().trim().min(1),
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
