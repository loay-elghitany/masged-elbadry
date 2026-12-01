const Joi = require("joi");

const objectIdSchema = Joi.string()
  .pattern(/^[a-fA-F0-9]{24}$/)
  .required();

const ApiError = require("../utils/apiError");

const validationFieldLabels = {
  email: "البريد الإلكتروني",
  password: "كلمة المرور",
  phone: "رقم الهاتف",
  parentPhone: "هاتف ولي الأمر",
  ageOrGrade: "العمر أو المرحلة",
  gender: "النوع",
  groupId: "المجموعة",
  competitionCode: "كود المسابقة",
};

const getValidationMessage = (details) => {
  const firstDetail = details[0];
  if (!firstDetail) {
    return "البيانات المرسلة غير صحيحة. يرجى التحقق من المعلومات وإعادة المحاولة.";
  }

  const field = firstDetail.path[firstDetail.path.length - 1];
  const fieldLabel = validationFieldLabels[field] || "البيانات المرسلة";
  let reason = "غير صالحة";

  if (firstDetail.type === "string.email") {
    reason = "صيغة البريد الإلكتروني غير صحيحة";
  } else if (firstDetail.type === "string.min" && field === "password") {
    reason = "يجب ألا تقل كلمة المرور عن 8 أحرف";
  } else if (firstDetail.type === "any.only") {
    reason = "القيمة المحددة غير صالحة";
  } else if (firstDetail.type === "any.required") {
    reason = "هذا الحقل مطلوب";
  }

  return `${fieldLabel}: ${reason}.`;
};

const validateBody = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    const details = error.details.map((detail) => detail.message);
    return next(
      new ApiError(
        getValidationMessage(error.details),
        400,
        details,
      ),
    );
  }

  req.body = value;
  next();
};

const validateParams = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.params, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    const details = error.details.map((detail) => detail.message);
    return next(
      new ApiError(
        "البيانات المرسلة غير صحيحة. يرجى التحقق من المعلومات وإعادة المحاولة.",
        400,
        details,
      ),
    );
  }

  req.params = value;
  next();
};

module.exports = {
  validateBody,
  validateParams,
  objectIdSchema,
};
