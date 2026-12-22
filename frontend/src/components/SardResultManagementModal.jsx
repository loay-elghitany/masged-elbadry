import React, { useEffect, useState } from "react";
import api from "../api/axios";
import { getApiErrorMessage } from "../utils/apiError";

const stages = [
  ["1", "المرحلة الأولى"],
  ["2", "المرحلة الثانية"],
  ["3", "المرحلة الثالثة"],
];

export default function SardResultManagementModal({ student, onClose, onSaved }) {
  const [profile, setProfile] = useState(null);
  const [scores, setScores] = useState({});
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadProfile = async () => {
    const { data } = await api.get(
      `/sard/teacher/student-stage-profile/${encodeURIComponent(student.competitionCode)}`,
    );
    setProfile(data);
    setScores({
      1: data.stageProgress.stage1.finalScore,
      2: data.stageProgress.stage2.finalScore,
      3: data.stageProgress.stage3.finalScore,
    });
  };

  useEffect(() => {
    let active = true;
    api
      .get(
        `/sard/teacher/student-stage-profile/${encodeURIComponent(student.competitionCode)}`,
      )
      .then(({ data }) => {
        if (!active) return;
        setProfile(data);
        setScores({
          1: data.stageProgress.stage1.finalScore,
          2: data.stageProgress.stage2.finalScore,
          3: data.stageProgress.stage3.finalScore,
        });
      })
      .catch((error) => {
        if (active) {
          setStatus(
            getApiErrorMessage(error, "تعذر تحميل نتائج المتسابق."),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [student.competitionCode]);

  const activeQualification = (stage) =>
    Boolean(
      profile?.manualQualifications?.some(
        (qualification) => qualification.qualifiedStage === stage,
      ),
    );

  const stageMaximum = (stage, result) => {
    if (Number.isFinite(result.maxScore)) return result.maxScore;
    if (stage === "1") return profile?.config?.stage1MaxScore;
    if (stage === "2") {
      return (
        profile?.config?.stage2MeaningsCount *
          profile?.config?.stage2PointsPerMeaning +
        profile?.config?.stage2MutashabihatCount *
          profile?.config?.stage2PointsPerMutashabih
      );
    }
    return (
      (profile?.config?.stage3MeaningsCount || 0) *
        (profile?.config?.stage3PointsPerMeaning || 0) +
      (profile?.config?.stage3MutashabihatCount || 0) *
        (profile?.config?.stage3PointsPerMutashabih || 0) +
      (profile?.config?.stage3TafsirCount ??
        profile?.config?.stage3QuestionsCount) *
        (profile?.config?.stage3PointsPerTafsir ??
          profile?.config?.stage3PointsPerQuestion)
    );
  };

  const hasScoreAboveMaximum = stages.some(([stage]) => {
    const result = profile?.stageProgress[`stage${stage}`];
    const maximum = result && stageMaximum(stage, result);
    return (
      scores[stage] !== "" &&
      scores[stage] !== null &&
      scores[stage] !== undefined &&
      Number.isFinite(Number(scores[stage])) &&
      Number.isFinite(maximum) &&
      Number(scores[stage]) > maximum
    );
  });

  const saveScores = async () => {
    if (!profile) return;
    const changedScores = {};
    stages.forEach(([stage]) => {
      const progress = profile.stageProgress[`stage${stage}`];
      const value = scores[stage];
      if (
        progress.evaluated &&
        value !== null &&
        value !== undefined &&
        value !== "" &&
        Number(value) !== progress.finalScore
      ) {
        changedScores[stage] = Number(value);
      }
    });
    if (!Object.keys(changedScores).length) {
      setStatus("لم يتم تغيير أي نتيجة.");
      return;
    }
    setSaving(true);
    setStatus("");
    try {
      await api.put("/sard/admin/override-result", {
        studentId: student._id,
        scores: changedScores,
        reason,
      });
      await loadProfile();
      await onSaved?.();
      setStatus("تم حفظ النتائج المعدّلة مع تسجيل التغيير في سجل المراجعة.");
    } catch (error) {
      setStatus(
        getApiErrorMessage(error, "تعذر حفظ تعديل النتيجة."),
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleQualification = async (qualifiedStage) => {
    const willEnable = !activeQualification(qualifiedStage);
    setSaving(true);
    setStatus("");
    try {
      await api.put("/sard/admin/override-result", {
        studentId: student._id,
        manualQualification: {
          qualifiedStage,
          enabled: willEnable,
          reason,
        },
        reason,
      });
      await loadProfile();
      await onSaved?.();
      setStatus(
        willEnable
          ? "تم تفعيل التأهيل الاستثنائي."
          : "تم إلغاء التأهيل الاستثنائي.",
      );
    } catch (error) {
      setStatus(
        getApiErrorMessage(error, "تعذر تحديث التأهيل الاستثنائي."),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4" role="presentation">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="sard-result-modal-title"
        className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-7"
        dir="rtl"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <h2 id="sard-result-modal-title" className="text-xl font-black text-slate-950">
              إدارة النتيجة والتأهيل
            </h2>
            <p className="mt-1 text-sm font-bold text-emerald-800">
              {student.competitionCode} — {student.firstName} {student.lastName}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">
            إغلاق
          </button>
        </header>

        {loading ? (
          <p role="status">جارٍ تحميل النتائج...</p>
        ) : profile ? (
          <>
            {profile.manualQualifications?.some(
              (qualification) => qualification.qualifiedStage === 2,
            ) && (
              <span className="inline-flex rounded-full bg-amber-100 px-3 py-1.5 text-sm font-extrabold text-amber-950">
                مؤهل يدوياً للمرحلة الثانية
              </span>
            )}
            {profile.manualQualifications?.some(
              (qualification) => qualification.qualifiedStage === 3,
            ) && (
              <span className="mr-2 inline-flex rounded-full bg-amber-100 px-3 py-1.5 text-sm font-extrabold text-amber-950">
                مؤهل يدوياً للمرحلة الثالثة
              </span>
            )}
            <div className="grid gap-3 sm:grid-cols-3">
              {stages.map(([stage, label]) => {
                const result = profile.stageProgress[`stage${stage}`];
                const incompleteStage1 =
                  stage === "1" &&
                  profile.stage1?.completionStatus === "incomplete";
                return (
                  <label key={stage} className="space-y-2 rounded-xl border border-slate-200 p-3 text-sm font-bold">
                    {label}
                    <p className="text-xs font-normal text-slate-600">
                      {incompleteStage1
                        ? `تقدير تشجيعي: ${profile.stage1.encouragementGrade || "غير مكتمل"}`
                        : result.evaluated
                        ? `${result.manuallyQualified ? "مؤهل استثنائياً" : result.passed ? "مؤهل" : "غير مؤهل"} — الحد الأقصى ${result.maxScore}`
                        : "لم تُسجل نتيجة"}
                    </p>
                    {result.manuallyQualified && (
                      <span className="inline-flex rounded-full bg-amber-100 px-2 py-1 text-xs font-extrabold text-amber-950">
                        تأهيل استثنائي نشط
                      </span>
                    )}
                    <input
                      aria-label={`نتيجة ${label}`}
                      type="number"
                      min="0"
                      max={
                        result.maxScore ??
                        (stage === "1" ? profile.config.stage1MaxScore : undefined)
                      }
                      step="any"
                      disabled={!result.evaluated}
                      value={scores[stage] ?? ""}
                      placeholder={
                        incompleteStage1 ? "أدخل نتيجة بعد إعادة التسميع" : ""
                      }
                      onChange={(event) =>
                        setScores((current) => ({
                          ...current,
                          [stage]: event.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                    />
                    {scores[stage] !== "" &&
                      scores[stage] !== null &&
                      scores[stage] !== undefined &&
                      Number.isFinite(Number(scores[stage])) &&
                      Number(scores[stage]) > stageMaximum(stage, result) && (
                        <p role="alert" className="text-xs font-extrabold text-rose-700">
                          النتيجة تتجاوز الحد الأقصى للمرحلة ({stageMaximum(stage, result)}).
                        </p>
                      )}
                  </label>
                );
              })}
            </div>

            <label className="block space-y-2 text-sm font-bold">
              سبب تعديل النتيجة / التأهيل
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="مثال: إعادة تسميع أمام اللجنة"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-normal"
              />
            </label>

            <div className="grid gap-2 sm:grid-cols-2">
              {[2, 3].map((stage) => (
                <button
                  key={stage}
                  type="button"
                  disabled={saving}
                  onClick={() => toggleQualification(stage)}
                  aria-pressed={activeQualification(stage)}
                  className={`min-h-12 rounded-xl px-3 py-2 text-sm font-extrabold ${
                    activeQualification(stage)
                      ? "bg-emerald-700 text-white"
                      : "border border-emerald-700 text-emerald-900"
                  } disabled:opacity-50`}
                >
                  {activeQualification(stage) ? "إلغاء" : "تأهيل استثنائي"} للمرحلة {stage === 2 ? "الثانية" : "الثالثة"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={saveScores}
              disabled={saving || hasScoreAboveMaximum}
              className="min-h-12 w-full rounded-xl bg-sky-800 px-4 py-3 font-extrabold text-white disabled:opacity-50"
            >
              {saving ? "جارٍ الحفظ..." : "حفظ تعديلات النتائج"}
            </button>
          </>
        ) : null}
        {status && (
          <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm font-bold text-sky-900">
            {status}
          </p>
        )}
      </section>
    </div>
  );
}
