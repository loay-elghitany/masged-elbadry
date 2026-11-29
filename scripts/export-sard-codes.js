require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const User = require("../src/models/user.model");

async function exportActualCodes() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  await mongoose.connect(mongoUri);

  const students = await User.find({
    role: "Student",
    competitionCode: { $exists: true, $ne: "" },
  })
    .populate("parentId", "firstName lastName phone")
    .sort({ competitionCode: 1 })
    .lean();

  const rows = [
    [
      "كود المتسابق الفعلي",
      "اسم الطالب",
      "السن",
      "اسم ولي الأمر",
      "رقم الدخول (الموبايل)",
      "كلمة المرور",
    ].join(","),
  ];

  for (const s of students) {
    const studentName = `${s.firstName || ""} ${s.lastName || ""}`.trim();
    const parentName = s.parentId
      ? `${s.parentId.firstName || ""} ${s.parentId.lastName || ""}`.trim()
      : "غير محدد";
    const phone = s.parentId?.phone || s.parentPhone || "";

    rows.push(
      [
        s.competitionCode,
        `"${studentName}"`,
        `"${s.ageOrGrade || "غير محدد"}"`,
        `"${parentName}"`,
        `"${phone}"`,
        `"${phone}"`,
      ].join(","),
    );
  }

  const outPath = path.join(__dirname, "sard_actual_codes.csv");
  fs.writeFileSync(outPath, "\uFEFF" + rows.join("\n"), "utf8");

  console.log(
    `✅ تم تصدير ${students.length} طالباً بأكوادهم الفعلية من قاعدة البيانات إلى:\n${outPath}`,
  );
  await mongoose.disconnect();
}

exportActualCodes().catch((err) => {
  console.error(err);
  process.exit(1);
});
