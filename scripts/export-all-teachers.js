require("dotenv").config();
const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const User = require("../src/models/user.model");

async function exportTeachers() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error("❌ لم يتم العثور على MONGO_URI في ملف .env");
    process.exit(1);
  }

  await mongoose.connect(mongoUri);
  console.log("✅ تم الاتصال بقاعدة البيانات... جاري سحب جميع حسابات المعلمين");

  const teachers = await User.find({ role: "Teacher" })
    .sort({ createdAt: 1 })
    .lean();

  const csvRows = [
    [
      "م",
      "اسم المعلم",
      "البريد الإلكتروني (للدخول)",
      "رقم الموبايل (إن وجد)",
      "ملاحظة كلمة المرور",
    ].join(","),
  ];

  teachers.forEach((t, idx) => {
    const fullName = `${t.firstName || ""} ${t.lastName || ""}`.trim();
    const email = t.email || "";
    const phone = t.phone || t.parentPhone || "";
    const isBatchImported = /^teacher\d+@albadri\.local$/i.test(email);
    const passwordNote = isBatchImported
      ? "12345678"
      : "تم إدخاله يدوياً (حسب كلمة المرور المسجلة وقت الإنشاء)";

    csvRows.push(
      [
        idx + 1,
        `"${fullName}"`,
        `"${email}"`,
        `"${phone}"`,
        `"${passwordNote}"`,
      ].join(","),
    );
  });

  const outPath = path.join(__dirname, "all_teachers_from_db.csv");
  fs.writeFileSync(outPath, "\uFEFF" + csvRows.join("\n"), "utf8");

  console.log("\n==========================================");
  console.log(
    `👨‍🏫 إجمالي المعلمين المسحوبين من قاعدة البيانات: ${teachers.length}`,
  );
  console.log(`📄 ملف المعلمين الكامل:\n   ${outPath}`);
  console.log("==========================================\n");

  await mongoose.disconnect();
}

exportTeachers().catch((err) => {
  console.error("❌ حدث خطأ أثناء السحب:", err);
  process.exit(1);
});
