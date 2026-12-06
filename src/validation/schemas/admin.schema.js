const Joi = require("joi");
const { objectIdSchema } = require("../../middlewares/validation.middleware");

const idParamsSchema = Joi.object({
  id: objectIdSchema,
});

const groupIdParamsSchema = Joi.object({
  groupId: objectIdSchema,
});

const userCreateSchema = Joi.object({
  teacherId: objectIdSchema.optional(),
  childrenIds: Joi.array().items(objectIdSchema).optional(),
}).unknown(true);

const groupMembersSchema = Joi.object({
  teacherId: objectIdSchema.optional(),
  studentIds: Joi.array().items(objectIdSchema).optional(),
}).unknown(true);

const studentUpdateSchema = Joi.object({
  firstName: Joi.string().allow("").optional(),
  lastName: Joi.string().allow("").optional(),
  email: Joi.string()
    .email({ tlds: { allow: false } })
    .allow("", null)
    .optional(),
  phone: Joi.string().allow("", null).optional(),
  parentPhone: Joi.string().allow("", null).optional(),
  ageOrGrade: Joi.string().allow("", null).optional(),
  gender: Joi.string().valid("male", "female", "").allow(null).optional(),
  competitionCode: Joi.string().allow("", null).optional(),
  password: Joi.string().min(8).allow("", null).optional(),
  teacherId: objectIdSchema.optional(),
  groupId: objectIdSchema.optional().allow("", null),
  parentId: objectIdSchema.optional().allow("", null),
});

const teacherUpdateSchema = Joi.object({
  firstName: Joi.string().allow("").optional(),
  lastName: Joi.string().allow("").optional(),
  email: Joi.string()
    .email({ tlds: { allow: false } })
    .allow("")
    .optional(),
  phone: Joi.string().allow("").optional(),
  password: Joi.string().min(8).allow("").optional(),
});

const parentUpdateSchema = Joi.object({
  firstName: Joi.string().allow("").optional(),
  lastName: Joi.string().allow("").optional(),
  email: Joi.string()
    .email({ tlds: { allow: false } })
    .allow("")
    .optional(),
  phone: Joi.string().allow("").optional(),
  password: Joi.string().min(8).allow("").optional(),
  childrenIds: Joi.array().items(objectIdSchema).optional(),
});

module.exports = {
  idParamsSchema,
  groupIdParamsSchema,
  userCreateSchema,
  groupMembersSchema,
  studentUpdateSchema,
  teacherUpdateSchema,
  parentUpdateSchema,
};
