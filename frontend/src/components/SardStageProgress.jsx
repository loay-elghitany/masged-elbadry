import React from "react";

const stages = [
  ["stage1", "المرحلة 1", "السرد"],
  ["stage2", "المرحلة 2", "المعاني والمتشابهات"],
  ["stage3", "المرحلة 3", "التفسير"],
];

const getStageStatus = (stage) => {
  if (!stage?.evaluated) return "قيد الانتظار";
  return stage.passed ? "مؤهل" : "لم يتأهل";
};

export default function SardStageProgress({ student }) {
  if (!student?.competitionCode) return null;

  const progress = student.stageProgress || {};
  const config = student.competitionConfig || {};
  const stage1Score =
    progress.stage1?.normalizedScore ?? progress.stage1?.finalScore;

  return (
    <section
      className="mt-5 rounded-2xl border border-emerald-100 bg-white p-5"
      dir="rtl"
      aria-label="مسار مراحل مسابقة سرد جزء عمّ"
    >
      <h3 className="text-lg font-extrabold text-slate-900">
        رحلة المراحل والتأهل
      </h3>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {stages.map(([key, title, subtitle]) => {
          const result = progress[key];
          const status = getStageStatus(result);
          const score =
            key === "stage1"
              ? stage1Score
              : result?.finalScore;
          const maxScore =
            key === "stage1"
              ? config.stage1MaxScore || result?.maxScore
              : result?.maxScore;
          return (
            <article
              key={key}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <p className="font-extrabold text-slate-900">{title}</p>
              <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
              <span
                className={`mt-3 inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                  status === "مؤهل"
                    ? "bg-emerald-100 text-emerald-900"
                    : status === "لم يتأهل"
                      ? "bg-rose-100 text-rose-900"
                      : "bg-amber-100 text-amber-900"
                }`}
              >
                {status}
              </span>
              {score !== null && score !== undefined && (
                <p className="mt-2 text-sm font-bold text-slate-700">
                  الدرجة: {Number(score.toFixed?.(2) ?? score)}
                  {maxScore ? ` / ${maxScore}` : ""}
                </p>
              )}
            </article>
          );
        })}
      </div>

      {progress.stage1?.passed && config.stage2Enabled && config.stage2PdfUrl && (
        <a
          href={config.stage2PdfUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 py-2 font-bold text-white"
        >
          تحميل {config.stage2PdfTitle || "حقيبة المرحلة الثانية"}
        </a>
      )}
      {progress.stage2?.passed && config.stage3Enabled && config.stage3PdfUrl && (
        <a
          href={config.stage3PdfUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-sky-700 px-4 py-2 font-bold text-white"
        >
          تحميل {config.stage3PdfTitle || "حقيبة المرحلة الثالثة"}
        </a>
      )}
      {student.isHonored && (
        <div className="mt-5 rounded-2xl border-2 border-amber-300 bg-gradient-to-l from-amber-100 via-yellow-50 to-white p-5 text-amber-950">
          <p className="text-xl font-black">🏅 مُكرّم في الحفل الختامي</p>
          <p className="mt-2 font-bold">
            الترتيب النهائي: {student.finalRank} — المجموع: {student.finalScore}
          </p>
          <p className="mt-2 text-sm leading-7">
            {student.ceremonyNote || config.ceremonyNote}
          </p>
        </div>
      )}
    </section>
  );
}
