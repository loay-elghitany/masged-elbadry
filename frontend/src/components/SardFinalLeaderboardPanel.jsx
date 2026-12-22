import React, { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import { getApiErrorMessage } from "../utils/apiError";
import SardResultManagementModal from "./SardResultManagementModal";

export default function SardFinalLeaderboardPanel({
  active,
  onResultsChanged,
  onPrintStage1Qualified,
}) {
  const [students, setStudents] = useState([]);
  const [contestants, setContestants] = useState([]);
  const [competitionConfig, setCompetitionConfig] = useState({});
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selectedAgeTrack, setSelectedAgeTrack] = useState("all");
  const [activeView, setActiveView] = useState("stage1");
  const [selectedHonoree, setSelectedHonoree] = useState(null);
  const [selectedResultStudent, setSelectedResultStudent] = useState(null);
  const [status, setStatus] = useState("");
  const [working, setWorking] = useState(false);

  const loadLeaderboard = async () => {
    const [finalResponse, contestantsResponse] = await Promise.all([
      api.get("/sard/final-leaderboard"),
      api.get("/admin/sard/leaderboard"),
    ]);
    setStudents(finalResponse.data.students || []);
    setContestants(contestantsResponse.data.students || []);
    setCompetitionConfig(finalResponse.data.config || {});
  };

  useEffect(() => {
    if (!active) return undefined;
    let mounted = true;
    Promise.all([
      api.get("/sard/final-leaderboard"),
      api.get("/admin/sard/leaderboard"),
    ])
      .then(([finalResponse, contestantsResponse]) => {
        if (!mounted) return;
        setStudents(finalResponse.data.students || []);
        setContestants(contestantsResponse.data.students || []);
        setCompetitionConfig(finalResponse.data.config || {});
      })
      .catch((error) => {
        if (mounted) {
          setStatus(
            getApiErrorMessage(error, "تعذر تحميل الترتيب النهائي."),
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [active]);

  const leaderboardEntries = useMemo(() => {
    if (!contestants.length) return students;
    const rankedById = new Map(
      students.map((student) => [String(student._id), student]),
    );
    return contestants.map((contestant) => ({
      ...contestant,
      ...rankedById.get(String(contestant._id)),
      stageProgress: contestant.stageProgress || {},
    }));
  }, [contestants, students]);

  const getManualQualifications = (student) =>
    student.manualQualifications || [];
  const getAgeTrackLabel = (track) =>
    ({
      under10: "أقل من 10 سنوات",
      age10to20: "من 10 إلى 20 سنة",
      over20: "فوق 20 سنة",
    })[track] || "—";
  const isManualQualificationActive = (student, stage) =>
    getManualQualifications(student).some(
      (qualification) => qualification.qualifiedStage === stage,
    );
  const getStageEvaluation = (student, stage) =>
    stage === 1
      ? student.stage1 || student.latestEvaluation
      : student[`stage${stage}`];
  const isStageEvaluated = (student, stage) =>
    Boolean(getStageEvaluation(student, stage));
  const isStageQualified = (student, stage) => {
    if (stage === 1) {
      return Boolean(
        student.stage1?.passed ||
          student.stageProgress?.stage1?.passed ||
          isManualQualificationActive(student, 2),
      );
    }
    if (stage === 2) {
      return Boolean(
        student.stage2?.passed ||
          student.stageProgress?.stage2?.passed ||
          isManualQualificationActive(student, 3),
      );
    }
    return Boolean(
      student.stage3?.passed ||
        student.stageProgress?.stage3?.passed ||
        isManualQualificationActive(student, 3),
    );
  };
  const getStageStatus = (student, stage) => {
    const evaluation = getStageEvaluation(student, stage);
    if (stage === 1) {
      if (evaluation?.completionStatus === "incomplete") {
        return "مشاركة تشجيعية";
      }
      if (!evaluation) return "لم يختبر بعد";
      return isStageQualified(student, 1)
        ? "مؤهل للمرحلة 2"
        : "غير مؤهل";
    }
    if (!evaluation) return "لم يختبر بعد";
    if (stage === 2) {
      return isStageQualified(student, 2)
        ? "مؤهل للمرحلة 3"
        : "لم يتأهل";
    }
    return "مكتمل";
  };
  const hasStageException = (student, stage) => {
    if (stage === 1) return isManualQualificationActive(student, 2);
    if (stage === 2) {
      return (
        isManualQualificationActive(student, 2) ||
        isManualQualificationActive(student, 3)
      );
    }
    return isManualQualificationActive(student, 3);
  };
  const getScoreLabel = (student, stage) => {
    const evaluation = getStageEvaluation(student, stage);
    let maximum = evaluation?.maxScore;
    if (stage === 1) {
      maximum = maximum ?? competitionConfig.stage1MaxScore;
    } else if (stage === 2) {
      maximum =
        maximum ??
        (competitionConfig.stage2MeaningsCount *
          competitionConfig.stage2PointsPerMeaning +
          competitionConfig.stage2MutashabihatCount *
            competitionConfig.stage2PointsPerMutashabih);
    } else {
      const configuredStage3Maximum =
        (competitionConfig.stage3MeaningsCount || 0) *
          (competitionConfig.stage3PointsPerMeaning || 0) +
        (competitionConfig.stage3MutashabihatCount || 0) *
          (competitionConfig.stage3PointsPerMutashabih || 0) +
        (competitionConfig.stage3TafsirCount || 0) *
          (competitionConfig.stage3PointsPerTafsir || 0);
      maximum =
        maximum ??
        (configuredStage3Maximum ||
          competitionConfig.stage3QuestionsCount *
            competitionConfig.stage3PointsPerQuestion);
    }
    const score =
      stage === 1
        ? evaluation?.scoreOverride ?? evaluation?.finalScore
        : evaluation?.finalScore;
    return score === null || score === undefined
      ? "—"
      : `${score} / ${maximum ?? "—"}`;
  };
  const getCombinedScore = (student) => {
    if (Number.isFinite(student.totalScore)) return student.totalScore;
    const stage1 =
      student.stageProgress?.stage1?.normalizedScore ||
      student.stage1?.normalizedScore ||
      0;
    const stage2 = student.stage2?.finalScore || 0;
    const stage3 = student.stage3?.finalScore || 0;
    if (competitionConfig.finalRankingMode === "stage3_only") return stage3;
    return competitionConfig.finalRankingMode === "all_stages"
      ? stage1 + stage2 + stage3
      : stage2 + stage3;
  };

  const stageRows = useMemo(() => {
    if (activeView === "final") {
      return leaderboardEntries.filter((student) =>
        Number.isFinite(student.rank),
      );
    }
    if (activeView === "stage1") return leaderboardEntries;
    if (activeView === "stage2") {
      return leaderboardEntries.filter(
        (student) =>
          isStageEvaluated(student, 2) ||
          student.eligibleNextStage === 2 ||
          isManualQualificationActive(student, 2),
      );
    }
    return leaderboardEntries.filter(
      (student) =>
        isStageEvaluated(student, 3) ||
        student.eligibleNextStage === 3 ||
        student.stageProgress?.stage3Qualified,
    );
  }, [activeView, leaderboardEntries]);

  const searchedStageRows = stageRows.filter(
    (student) =>
      (activeView !== "final" ||
        selectedAgeTrack === "all" ||
        student.ageTrack === selectedAgeTrack) &&
      `${student.competitionCode} ${student.firstName} ${student.lastName}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const filtersForView =
    activeView === "final"
      ? [
          ["all", "الكل"],
          ["qualified", "المتأهلون للمرحلة 3"],
          ["tested", "المختبرون في المرحلة 3"],
          ["untested", "لم يختبروا بعد"],
          ["honored", "المكرمون"],
        ]
      : [
          ["all", "الكل"],
          ["qualified", "مؤهل"],
          ["unqualified", "غير مؤهل"],
          ["untested", "لم يختبر بعد"],
          ["exception", "تأهل استثنائي"],
        ];
  const filteredStudents = searchedStageRows.filter((student) => {
    if (filter === "all") return true;
    if (activeView === "final") {
      return (
        (filter === "qualified" && student.stageProgress?.stage3Qualified) ||
        (filter === "tested" && student.stageProgress?.stage3?.evaluated) ||
        (filter === "untested" &&
          student.stageProgress?.stage3Qualified &&
          !student.stageProgress?.stage3?.evaluated) ||
        (filter === "honored" && student.isHonored)
      );
    }
    const stage = Number(activeView.slice(-1));
    if (filter === "qualified") return isStageQualified(student, stage);
    if (filter === "unqualified") {
      return (
        isStageEvaluated(student, stage) &&
        !isStageQualified(student, stage) &&
        getStageStatus(student, stage) !== "مشاركة تشجيعية"
      );
    }
    if (filter === "untested") return !isStageEvaluated(student, stage);
    return hasStageException(student, stage);
  });

  const stage3QualifiedStudents = leaderboardEntries.filter(
    (student) =>
      student.stageProgress?.stage3Qualified ||
      student.eligibleNextStage === 3 ||
      isManualQualificationActive(student, 3),
  );
  const honoredStudents = students
    .filter(
      (student) =>
        student.isHonored &&
        (selectedAgeTrack === "all" || student.ageTrack === selectedAgeTrack),
    )
    .sort((first, second) => first.rank - second.rank);

  const exportRowsToCsv = (filename, headers, rows) => {
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const printReport = (title, headers, rows) => {
    const escapeHtml = (value) =>
      String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    const popup = window.open("", "_blank");
    if (!popup) {
      setStatus("تعذر فتح نافذة التقرير. يرجى السماح بالنوافذ المنبثقة ثم المحاولة مجدداً.");
      return;
    }
    popup.document.open();
    popup.document.write(`<!doctype html>
      <html lang="ar" dir="rtl">
        <head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
          <style>
            body{font-family:Tahoma,Arial,sans-serif;margin:24px;color:#0f172a}
            h1{text-align:center;color:#065f46;font-size:22px}
            table{border-collapse:collapse;width:100%;font-size:14px}
            th,td{border:1px solid #94a3b8;padding:9px;text-align:right}
            th{background:#ecfdf5}
            @media print{.actions{display:none}}
          </style>
        </head>
        <body><h1>${escapeHtml(title)}</h1>
          <table><thead><tr>${headers.map((value) => `<th>${escapeHtml(value)}</th>`).join("")}</tr></thead>
            <tbody>${rows.map((row) => `<tr>${row.map((value) => `<td>${escapeHtml(value)}</td>`).join("")}</tr>`).join("")}</tbody>
          </table>
          <div class="actions"><button onclick="window.print()">طباعة / حفظ PDF</button></div>
        </body>
      </html>`);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  const qualifiedRows = stage3QualifiedStudents.map((student) => [
    student.competitionCode,
    `${student.firstName} ${student.lastName}`,
    isStageEvaluated(student, 3) ? "اختُبر" : "لم يُختبر",
  ]);
  const activeStageNumber =
    activeView === "final" ? null : Number(activeView.slice(-1));
  const stageSummary = {
    total: searchedStageRows.length,
    evaluated: searchedStageRows.filter(
      (student) =>
        activeView === "final" ||
        isStageEvaluated(student, activeStageNumber),
    ).length,
    qualified:
      activeView === "final"
        ? searchedStageRows.filter((student) => student.isHonored).length
        : searchedStageRows.filter((student) =>
            isStageQualified(student, activeStageNumber),
          ).length,
    remaining:
      activeView === "final"
        ? searchedStageRows.filter((student) => !student.isHonored).length
        : searchedStageRows.filter(
            (student) =>
              !isStageQualified(student, activeStageNumber) ||
              !isStageEvaluated(student, activeStageNumber),
          ).length,
  };
  const reportHeaders =
    activeView === "stage1"
      ? ["الكود", "اسم الطالب", "هاتف ولي الأمر", "النتيجة", "الحالة", "الاستثناء"]
      : activeView === "stage2"
        ? ["الكود", "اسم الطالب", "النتيجة", "الحالة", "الاستثناء"]
        : activeView === "stage3"
          ? ["الكود", "اسم الطالب", "النتيجة", "المجموع", "الحالة", "الاستثناء"]
          : ["الترتيب", "الكود", "اسم الطالب", "المرحلة الأولى", "المرحلة الثانية", "المرحلة الثالثة", "المجموع", "التكريم", "الاستثناء"];
  const getManualExceptionText = (student) =>
    getManualQualifications(student)
      .map((qualification) =>
        qualification.qualifiedStage === 2
          ? "تأهل استثنائي للمرحلة الثانية"
          : "تأهل استثنائي للمرحلة الثالثة",
      )
      .join("، ") || "—";
  const getCurrentRowData = (student) => {
    if (activeView === "stage1") {
      return [
        student.competitionCode,
        `${student.firstName} ${student.lastName}`,
        student.parentPhone || student.parentId?.phone || "—",
        getScoreLabel(student, 1),
        getStageStatus(student, 1),
        getManualExceptionText(student),
      ];
    }
    if (activeView === "stage2") {
      return [
        student.competitionCode,
        `${student.firstName} ${student.lastName}`,
        getScoreLabel(student, 2),
        getStageStatus(student, 2),
        getManualExceptionText(student),
      ];
    }
    if (activeView === "stage3") {
      return [
        student.competitionCode,
        `${student.firstName} ${student.lastName}`,
        getScoreLabel(student, 3),
        getCombinedScore(student),
        getStageStatus(student, 3),
        getManualExceptionText(student),
      ];
    }
    return [
      student.rank,
      `${student.competitionCode} — ${student.firstName} ${student.lastName}`,
      getScoreLabel(student, 1),
      getScoreLabel(student, 2),
      getScoreLabel(student, 3),
      student.totalScore,
      student.isHonored ? "مُكرّم" : "",
      getManualExceptionText(student),
    ];
  };
  const getCurrentReportData = (student) =>
    activeView === "final"
      ? [
          student.rank,
          student.competitionCode,
          `${student.firstName} ${student.lastName}`,
          getScoreLabel(student, 1),
          getScoreLabel(student, 2),
          getScoreLabel(student, 3),
          student.totalScore,
          student.isHonored ? "مُكرّم" : "",
          getManualExceptionText(student),
        ]
      : getCurrentRowData(student);
  const exportCurrentView = () =>
    exportRowsToCsv(
      `sard-${activeView}-filtered.csv`,
      reportHeaders,
      filteredStudents.map(getCurrentReportData),
    );
  const printCurrentView = () =>
    printReport(
      `نتائج مسابقة السرد — ${activeView}`,
      reportHeaders,
      filteredStudents.map(getCurrentReportData),
    );

  const printCertificate = () => {
    document.body.classList.add("sard-certificate-printing");
    const cleanup = () => {
      document.body.classList.remove("sard-certificate-printing");
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    window.setTimeout(cleanup, 1000);
  };

  const refresh = async () => {
    setWorking(true);
    setStatus("");
    try {
      await loadLeaderboard();
      setStatus("تم تحديث الترتيب النهائي.");
    } catch (error) {
      setStatus(
        getApiErrorMessage(error, "تعذر تحديث الترتيب النهائي."),
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <section
      hidden={!active}
      className="space-y-5 rounded-3xl border border-amber-200 bg-white p-5 shadow-sm sm:p-7"
      dir="rtl"
    >
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h3 className="text-2xl font-black text-slate-900">
            متابعة نتائج المراحل الثلاث
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            عرض موحّد لنتائج المتسابقين وتأهيلاتهم واستثناءاتهم الإدارية.
          </p>
        </div>
        <div className="flex w-fit flex-wrap gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={working}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold disabled:opacity-50"
          >
            {working ? "جارٍ التحديث..." : "تحديث النتائج"}
          </button>
          <button
            type="button"
            onClick={() => window.open("/admin/live-board", "_blank", "noopener,noreferrer")}
            className="rounded-xl border border-amber-300 bg-gradient-to-l from-emerald-800 to-emerald-600 px-5 py-2.5 text-sm font-black text-white shadow-lg"
          >
            شاشة العرض المباشر
          </button>
        </div>
      </header>
      {status && (
        <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm font-bold text-sky-900">
          {status}
        </p>
      )}
      <nav
        aria-label="عرض نتائج مراحل مسابقة السرد"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-4"
      >
        {[
          ["stage1", "المرحلة الأولى (السرد)"],
          ["stage2", "المرحلة الثانية (المعاني والمتشابهات)"],
          ["stage3", "المرحلة الثالثة (الاختبار الشامل)"],
          ["final", "الترتيب النهائي والتكريم"],
        ].map(([view, label]) => (
          <button
            key={view}
            type="button"
            aria-pressed={activeView === view}
            onClick={() => {
              setActiveView(view);
              setFilter("all");
            }}
            className={`min-h-10 rounded-xl px-4 py-2 text-sm font-bold ${
              activeView === view
                ? "bg-emerald-700 text-white"
                : "border border-slate-200 text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["إجمالي", stageSummary.total],
          ["تم تقييمهم", stageSummary.evaluated],
          [activeView === "final" ? "المكرّمون" : "مؤهلون", stageSummary.qualified],
          ["غير مؤهلين / متبقون", stageSummary.remaining],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-black text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {activeView === "final" && (
          <div
            role="group"
            aria-label="تصفية الترتيب حسب المسار العمري"
            className="flex flex-wrap gap-2"
          >
            {[
              ["all", "الكل"],
              ["under10", "أقل من 10 سنوات"],
              ["age10to20", "من 10 إلى 20 سنة"],
              ["over20", "فوق 20 سنة"],
            ].map(([track, label]) => (
              <button
                key={track}
                type="button"
                aria-pressed={selectedAgeTrack === track}
                onClick={() => setSelectedAgeTrack(track)}
                className={`rounded-full px-4 py-2 text-sm font-extrabold ${
                  selectedAgeTrack === track
                    ? "bg-amber-700 text-white"
                    : "bg-amber-50 text-amber-950"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="تصفية النتائج">
          {filtersForView.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`rounded-full px-3 py-2 text-xs font-extrabold ${
                filter === value
                  ? "bg-emerald-700 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ابحث بالكود أو الاسم"
            className="min-h-10 min-w-48 flex-1 rounded-xl border border-slate-300 px-4 py-2 text-sm"
          />
          <button
            type="button"
            onClick={exportCurrentView}
            className="rounded-xl border border-emerald-700 px-4 py-2 text-sm font-bold text-emerald-800"
          >
            تصدير القائمة الحالية CSV
          </button>
          <button
            type="button"
            onClick={printCurrentView}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold"
          >
            طباعة القائمة الحالية
          </button>
          {activeView === "stage1" && onPrintStage1Qualified && (
            <button
              type="button"
              onClick={onPrintStage1Qualified}
              className="rounded-xl border border-sky-700 px-3 py-2 text-xs font-bold text-sky-900"
            >
              طباعة / تصدير المتأهلين للمرحلة التالية
            </button>
          )}
          {activeView === "stage3" && (
            <>
              <button
                type="button"
                onClick={() =>
                  printReport(
                    "المتأهلون للمرحلة الثالثة — لجنة الاستقبال",
                    ["الكود", "اسم الطالب", "حالة المرحلة الثالثة"],
                    qualifiedRows,
                  )
                }
                className="rounded-xl border border-sky-700 px-3 py-2 text-xs font-bold text-sky-900"
              >
                طباعة قائمة متأهلي المرحلة 3
              </button>
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    "sard-stage-3-qualified.csv",
                    ["الكود", "اسم الطالب", "حالة المرحلة الثالثة"],
                    qualifiedRows,
                  )
                }
                className="rounded-xl border border-sky-300 px-3 py-2 text-xs font-bold text-sky-900"
              >
                تصدير متأهلي المرحلة 3
              </button>
            </>
          )}
          {activeView === "final" && (
            <>
              <button
                type="button"
                onClick={() =>
                  printReport(
                    "الفائزون المكرّمون — مسابقة السرد",
                    ["الترتيب داخل المسار", "اسم الطالب", "الكود", "المسار العمري", "درجة المرحلة الثالثة"],
                    honoredStudents.map((student) => [
                      student.rank,
                      `${student.firstName} ${student.lastName}`,
                      student.competitionCode,
                      getAgeTrackLabel(student.ageTrack),
                      student.stage3Score,
                    ]),
                  )
                }
                className="rounded-xl border border-amber-700 px-3 py-2 text-xs font-bold text-amber-900"
              >
                طباعة قائمة المكرّمين
              </button>
              <button
                type="button"
                onClick={() =>
                  exportRowsToCsv(
                    "sard-final-honored-winners.csv",
                    ["الترتيب داخل المسار", "اسم الطالب", "الكود", "المسار العمري", "درجة المرحلة الثالثة"],
                    honoredStudents.map((student) => [
                      student.rank,
                      `${student.firstName} ${student.lastName}`,
                      student.competitionCode,
                      getAgeTrackLabel(student.ageTrack),
                      student.stage3Score,
                    ]),
                  )
                }
                className="rounded-xl border border-amber-300 px-3 py-2 text-xs font-bold text-amber-900"
              >
                تصدير المكرّمين
              </button>
            </>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[760px] table-fixed text-right text-xs sm:text-sm">
          <thead className="bg-amber-50 text-slate-700">
            <tr>
              {(activeView === "stage1"
                ? ["الكود", "اسم الطالب", "هاتف ولي الأمر", "نتيجة أ1", "الحالة", "الاستثناء", "الإجراء"]
                : activeView === "stage2"
                  ? ["الكود", "اسم الطالب", "نتيجة أ2", "الحالة", "الاستثناء", "الإجراء"]
                  : activeView === "stage3"
                    ? ["الكود", "اسم الطالب", "نتيجة أ3", "المجموع", "الحالة", "الاستثناء", "الإجراء"]
                    : ["#", "المتسابق", "أ1", "أ2", "أ3", "المجموع", "الحالة", "الاستثناء", "الإجراء"]
              ).map((heading) => (
                <th key={heading} className="px-3 py-3 font-extrabold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredStudents.map((student) => (
              <tr key={student._id}>
                {getCurrentRowData(student).map((value, index) => {
                  const statusColumn =
                    (activeView === "stage1" && index === 4) ||
                    (activeView === "stage2" && index === 3) ||
                    (activeView === "stage3" && index === 4) ||
                    (activeView === "final" && index === 6);
                  const exceptionColumn =
                    (activeView === "stage1" && index === 5) ||
                    (activeView === "stage2" && index === 4) ||
                    (activeView === "stage3" && index === 5) ||
                    (activeView === "final" && index === 7);
                  const honoredStatus = activeView === "final" && index === 6 && student.isHonored;
                  return (
                    <td key={`${student._id}-${index}`} className="px-2 py-3">
                      {statusColumn ? (
                        <div>
                          <span className={`inline-flex rounded-full px-2 py-1 text-xs font-bold ${
                            honoredStatus || value === "مكتمل" || value.startsWith("مؤهل")
                              ? "bg-emerald-100 text-emerald-900"
                              : value === "مشاركة تشجيعية"
                                ? "bg-amber-100 text-amber-950"
                                : "bg-slate-100 text-slate-700"
                          }`}>
                            {value}
                          </span>
                          {activeView === "stage1" &&
                            value === "مشاركة تشجيعية" &&
                            getStageEvaluation(student, 1)?.encouragementGrade && (
                              <p className="mt-1 text-xs font-bold text-amber-900">
                                تقدير تشجيعي: {getStageEvaluation(student, 1).encouragementGrade}
                              </p>
                            )}
                        </div>
                      ) : exceptionColumn && value !== "—" ? (
                        <span className="inline-flex rounded-full bg-amber-100 px-2 py-1 text-xs font-extrabold text-amber-950">
                          {value}
                        </span>
                      ) : activeView === "stage1" && index === 0 ? (
                        <span className="font-extrabold text-emerald-800">{value}</span>
                      ) : activeView === "final" && index === 1 ? (
                        <span>
                          <b className="text-emerald-800">{student.competitionCode}</b>
                          <span className="block truncate">{student.firstName} {student.lastName}</span>
                        </span>
                      ) : (
                        value ?? "—"
                      )}
                    </td>
                  );
                })}
                <td className="px-2 py-3">
                  <button
                    type="button"
                    onClick={() => setSelectedResultStudent(student)}
                    className="rounded-lg bg-amber-100 px-2 py-2 text-xs font-extrabold text-amber-950"
                  >
                    إدارة النتيجة والتأهل
                  </button>
                  {activeView === "final" && student.isHonored && (
                    <button
                      type="button"
                      onClick={() => setSelectedHonoree(student)}
                      className="mr-1 rounded-lg border border-amber-400 px-2 py-2 text-xs font-bold text-amber-900"
                    >
                      شهادة
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!filteredStudents.length && (
              <tr>
                <td colSpan={activeView === "stage1" ? 7 : activeView === "stage2" ? 6 : activeView === "stage3" ? 7 : 9} className="px-4 py-8 text-center text-slate-500">
                  لا توجد نتائج مطابقة لهذا المرشح.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedHonoree && (
        <div className="sard-noprint fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-3xl rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex justify-between gap-3">
              <h3 className="text-lg font-extrabold">شهادة تقدير</h3>
              <button
                type="button"
                onClick={() => setSelectedHonoree(null)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
              >
                إغلاق
              </button>
            </div>
            <div className="sard-certificate-sheet mx-auto border-[10px] border-double border-amber-500 bg-gradient-to-br from-amber-50 to-white p-10 text-center text-slate-900">
              <p className="text-sm font-extrabold tracking-widest text-emerald-900">
                مسجد البدري
              </p>
              <h2 className="mt-5 text-4xl font-black text-amber-900">
                شهادة تقدير
              </h2>
              <p className="mt-4 text-lg">تُمنح هذه الشهادة إلى</p>
              <p className="mt-3 text-3xl font-black">
                {selectedHonoree.firstName} {selectedHonoree.lastName}
              </p>
              <p className="mt-3 text-lg">
                تقديراً لتميزه في مسابقة سرد جزء عمّ
              </p>
              <div className="mt-6 grid gap-2 text-lg font-bold sm:grid-cols-3">
                <p>الكود: {selectedHonoree.competitionCode}</p>
                <p>الترتيب: {selectedHonoree.rank}</p>
                <p>المجموع: {selectedHonoree.totalScore}</p>
              </div>
              <p className="mt-8 text-sm text-slate-600">
                مسجد البدري — الحفل الختامي لمسابقة سرد جزء عمّ
              </p>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={printCertificate}
                className="rounded-xl bg-amber-600 px-5 py-3 font-extrabold text-white"
              >
                طباعة الشهادة
              </button>
            </div>
          </div>
        </div>
      )}
      {selectedResultStudent && (
        <SardResultManagementModal
          student={selectedResultStudent}
          onClose={() => setSelectedResultStudent(null)}
          onSaved={async () => {
            await loadLeaderboard();
            await onResultsChanged?.();
          }}
        />
      )}
    </section>
  );
}
