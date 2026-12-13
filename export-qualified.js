require("dotenv").config();
const fs = require("fs");
const mongoose = require("mongoose");
const User = require("./src/models/user.model");
const SardEvaluation = require("./src/models/sardEvaluation.model");
const SardCompetitionConfig = require("./src/models/sardCompetitionConfig.model");

// يقرأ الرابط من .env أياً كان اسمه، أو ضع رابط MongoDB Atlas هنا بين علامتي التنصيص لو غير موجود في .env
const DB_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  process.env.DATABASE_URL ||
  "";

async function run() {
  if (!DB_URI) {
    console.error(
      "❌ لم يتم العثور على رابط قاعدة البيانات في ملف .env. افتح export-qualified.js وضع رابط MongoDB في متغير DB_URI."
    );
    process.exit(1);
  }

  await mongoose.connect(DB_URI);

  const config = (await SardCompetitionConfig.findOne().lean()) || {};
  const passScore = Number(config.stage1PassScore ?? 500);

  const manualList = (config.manualQualifications || []).filter(
    (q) => q.qualifiedStage === 2 && q.active !== false
  );
  const manualMap = new Map(manualList.map((q) => [String(q.studentId), q]));

  const students = await User.find({
    role: "Student",
    competitionCode: { $exists: true, $ne: "" },
  })
    .select("firstName lastName competitionCode age ageOrGrade parentPhone")
    .lean();

  const evaluations = await SardEvaluation.find()
    .sort({ createdAt: -1 })
    .lean();

  const latestEvalMap = new Map();
  for (const ev of evaluations) {
    const sid = String(ev.studentId);
    if (!latestEvalMap.has(sid)) latestEvalMap.set(sid, ev);
  }

  const rows = [];

  for (const st of students) {
    const sid = String(st._id);
    const ev = latestEvalMap.get(sid);
    const manual = manualMap.get(sid);

    const score = ev?.scoreOverride ?? ev?.finalScore ?? null;
    const passedByScore = typeof score === "number" && score >= passScore;
    const passedByException = Boolean(manual);

    if (!passedByScore && !passedByException) continue;

    let statusLabel = "متأهل بالدرجة";
    let badgeClass = "badge-pass";
    let note = "";

    if (!passedByScore && passedByException) {
      statusLabel = "تأهيل استثنائي";
      badgeClass = "badge-exc";
      note = manual.reason || "تأهيل استثنائي من الإدارة";
    } else if (passedByScore && ev?.adminOverrides?.length) {
      const lastOverride = ev.adminOverrides[ev.adminOverrides.length - 1];
      statusLabel = "متأهل (بعد التعديل)";
      badgeClass = "badge-pass";
      note = lastOverride?.reason || "تم تعديل النتيجة";
    } else if (passedByScore && passedByException) {
      statusLabel = "متأهل بالدرجة + استثناء";
      badgeClass = "badge-exc";
      note = manual.reason || "";
    }

    const scoreDisplay =
      typeof score === "number"
        ? `${score} / ${ev?.maxScore || 560}`
        : ev?.encouragementGrade
          ? `تشجيعي: ${ev.encouragementGrade}`
          : "بدون درجة";

    rows.push({
      code: st.competitionCode || "",
      name: `${st.firstName || ""} ${st.lastName || ""}`.trim(),
      age: st.age || st.ageOrGrade || "",
      phone: st.parentPhone || "",
      score: scoreDisplay,
      status: statusLabel,
      badgeClass,
      note,
    });
  }

  // ترتيب: المتأهلون بالدرجة أولاً ثم التأهيل الاستثنائي
  rows.sort((a, b) => a.status.localeCompare(b.status, "ar"));

  // 1) حفظ ملف CSV
  const header = [
    "م",
    "الكود",
    "اسم المتسابق",
    "السن/الصف",
    "هاتف ولي الأمر",
    "النتيجة",
    "حالة التأهل",
    "ملاحظات / سبب الاستثناء",
  ];
  const csvLines = [
    header.join(","),
    ...rows.map((r, i) =>
      [i + 1, r.code, r.name, r.age, r.phone, r.score, r.status, r.note]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",")
    ),
  ];
  fs.writeFileSync("qualified_stage2_list.csv", "\uFEFF" + csvLines.join("\n"), "utf8");

  // 2) حفظ ملف HTML منسق للطباعة الفورية كـ PDF
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const excCount = rows.filter((r) => r.status.includes("استثنائي")).length;
  const scoreCount = rows.length - excCount;

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8" />
<title>كشف المتأهلين للمرحلة الثانية - مسابقة السرد</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; }
  .header { text-align: center; border-bottom: 2px solid #047857; padding-bottom: 10px; margin-bottom: 14px; }
  .header h1 { margin: 0 0 4px; font-size: 20px; color: #064e3b; }
  .header p { margin: 0; font-size: 13px; color: #475569; }
  .summary { display: flex; justify-content: center; gap: 20px; margin-bottom: 14px; font-size: 13px; font-weight: bold; }
  .summary span { background: #f1f5f9; padding: 5px 12px; border-radius: 6px; border: 1px solid #cbd5e1; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th, td { border: 1px solid #cbd5e1; padding: 7px 8px; text-align: right; }
  th { background: #065f46; color: #ffffff; font-weight: bold; }
  tr:nth-child(even) { background: #f8fafc; }
  .badge-pass { background: #dcfce7; color: #166534; padding: 2px 7px; border-radius: 4px; font-weight: bold; display: inline-block; }
  .badge-exc { background: #fef3c7; color: #92400e; padding: 2px 7px; border-radius: 4px; font-weight: bold; display: inline-block; }
  @media print { .no-print { display: none; } body { padding: 0; } }
</style>
</head>
<body>
  <div class="no-print" style="text-align:left; margin-bottom:10px;">
    <button onclick="window.print()" style="background:#047857;color:#fff;border:none;padding:8px 16px;border-radius:6px;font-weight:bold;cursor:pointer;">🖨️ طباعة / حفظ كـ PDF</button>
  </div>
  <div class="header">
    <h1>مسجد البدري — كشف المتأهلين للمرحلة الثانية (مسابقة السرد)</h1>
    <p>تاريخ الطباعة: ${new Date().toLocaleDateString("ar-EG")} | حد الاجتياز: ${passScore} درجة</p>
  </div>
  <div class="summary">
    <span>إجمالي المتأهلين: ${rows.length}</span>
    <span>متأهل بالدرجة: ${scoreCount}</span>
    <span>تأهيل استثنائي: ${excCount}</span>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:32px;">م</th>
        <th style="width:75px;">الكود</th>
        <th>اسم المتسابق</th>
        <th style="width:70px;">السن/الصف</th>
        <th style="width:105px;">هاتف ولي الأمر</th>
        <th style="width:95px;">النتيجة</th>
        <th style="width:115px;">حالة التأهل</th>
        <th>ملاحظات / سبب الاستثناء</th>
      </tr>
    </thead>
    <tbody>
      ${rows
        .map(
          (r, i) => `<tr>
        <td>${i + 1}</td>
        <td><strong>${esc(r.code)}</strong></td>
        <td><strong>${esc(r.name)}</strong></td>
        <td>${esc(r.age)}</td>
        <td dir="ltr">${esc(r.phone)}</td>
        <td>${esc(r.score)}</td>
        <td><span class="${r.badgeClass}">${esc(r.status)}</span></td>
        <td>${esc(r.note)}</td>
      </tr>`
        )
        .join("")}
    </tbody>
  </table>
</body>
</html>`;

  fs.writeFileSync("qualified_stage2_list.html", html, "utf8");

  console.log(`✅ تم استخراج ${rows.length} متأهل بنجاح!`);
  console.log(`📄 للطباعة كـ PDF افتح الملف: qualified_stage2_list.html`);
  console.log(`📊 ملف إكسل: qualified_stage2_list.csv`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});