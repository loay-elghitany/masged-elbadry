import React from "react";
import { downloadPdfFile, getPdfViewUrl } from "../utils/studyMaterials";

const stages = [
  ["stage1", "المرحلة 1", "السرد"],
  ["stage2", "المرحلة 2", "المعاني والمتشابهات"],
  ["stage3", "المرحلة 3", "التفسير"],
];

const getStageStatus = (stage) => {
  if (stage?.manuallyQualified) return "مؤهل استثنائياً";
  if (!stage?.evaluated) return "قيد الانتظار";
  return stage.passed ? "مؤهل" : "لم يتأهل";
};

export default function SardStageProgress({ student }) {
  if (!student?.competitionCode) return null;

  const progress = student.stageProgress || {};
  const config = student.competitionConfig || {};
  const studyMaterials = config.studyMaterials || [];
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
                  status === "مؤهل" || status === "مؤهل استثنائياً"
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

      {studyMaterials.some((material) => [2, 3].includes(material.stage)) && (
        <section
          className="mt-5 rounded-2xl border-2 border-amber-200 bg-gradient-to-br from-amber-50 via-white to-emerald-50 p-5"
          aria-label="حقيبة المذاكرة للمراحل المتقدمة (ملفات PDF)"
        >
          <h3 className="text-xl font-black text-slate-900">
            حقيبة المذاكرة للمراحل المتقدمة (ملفات PDF)
          </h3>
          {[2, 3].map((stage) => {
            const materials = studyMaterials.filter(
              (material) => material.stage === stage,
            );
            if (!materials.length) return null;

            return (
              <div key={stage} className="mt-4">
                <h4 className="font-extrabold text-emerald-900">
                  ملفات المرحلة {stage === 2 ? "الثانية" : "الثالثة"}
                </h4>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  {materials.map((material, index) => (
                    <article
                      key={`${material.url}-${index}`}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <p className="font-bold text-slate-900">
                        {material.title}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href={getPdfViewUrl(material.url)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-10 items-center rounded-lg bg-sky-700 px-3 py-2 text-sm font-bold text-white"
                        >
                          فتح وقراءة
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            downloadPdfFile(material.url, material.title)
                          }
                          className="inline-flex min-h-10 items-center rounded-lg bg-emerald-700 px-3 py-2 text-sm font-bold text-white"
                        >
                          تحميل PDF
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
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
