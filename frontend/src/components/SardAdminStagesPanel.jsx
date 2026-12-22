import React, { useEffect, useState } from "react";
import api from "../api/axios";
import { getApiErrorMessage } from "../utils/apiError";
import { getPdfViewUrl } from "../utils/studyMaterials";

const initialConfig = {
  stage1MaxScore: 560,
  stage1PassScore: 500,
  stage2Enabled: true,
  studyMaterials: [],
  stage2PdfUrl: "",
  stage2PdfTitle: "حقيبة المرحلة الثانية: معاني كلمات جزء عمّ والمتشابهات",
  stage2MeaningsCount: 15,
  stage2PointsPerMeaning: 2,
  stage2MutashabihatCount: 2,
  stage2PointsPerMutashabih: 10,
  stage2PassScore: 40,
  stage3Enabled: true,
  stage3PdfUrl: "",
  stage3PdfTitle: "حقيبة المرحلة الثالثة: التفسير ومعاني آيات جزء عمّ",
  stage3MeaningsCount: 5,
  stage3PointsPerMeaning: 10,
  stage3MutashabihatCount: 2,
  stage3PointsPerMutashabih: 10,
  stage3TafsirCount: 5,
  stage3PointsPerTafsir: 10,
  stage3QuestionsCount: 5,
  stage3PointsPerQuestion: 10,
  stage3PassScore: 0,
  finalRankingMode: "stage3_only",
  honorsTopCount: 30,
  ceremonyNote: "",
};

const categoryLabels = {
  meaning: "معاني الكلمات",
  mutashabih: "المتشابهات",
  tafsir: "التفسير",
};

export default function SardAdminStagesPanel({
  active,
  refreshKey,
  onConfigSaved,
}) {
  const [config, setConfig] = useState(initialConfig);
  const [configStatus, setConfigStatus] = useState("");
  const [questionStage, setQuestionStage] = useState(3);
  const [questionCategory, setQuestionCategory] = useState("tafsir");
  const [settingsTab, setSettingsTab] = useState("settings");
  const [questions, setQuestions] = useState([]);
  const [readiness, setReadiness] = useState({});
  const [ageFilter, setAgeFilter] = useState("all");
  const [editingQuestionId, setEditingQuestionId] = useState("");
  const [questionForm, setQuestionForm] = useState({
    surahName: "",
    ageGroup: "all",
    questionText: "",
    options: "",
    correctAnswer: "",
  });
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkJson, setBulkJson] = useState("");
  const [questionStatus, setQuestionStatus] = useState("");
  const [working, setWorking] = useState(false);
  const [materialDrafts, setMaterialDrafts] = useState({
    1: { title: "", url: "" },
    2: { title: "", url: "" },
    3: { title: "", url: "" },
  });

  const loadQuestions = async (stage, category) => {
    const { data } = await api.get("/sard/questions", {
      params: {
        stage,
        category,
        ...(ageFilter !== "all" ? { ageGroup: ageFilter } : {}),
      },
    });
    setQuestions(data.questions || []);
    setReadiness(data.readiness || {});
  };

  useEffect(() => {
    if (!active) return undefined;
    let mounted = true;
    api
      .get("/sard/config")
      .then((configResponse) => {
        if (!mounted) return;
        setConfig((current) => ({ ...current, ...configResponse.data.config }));
      })
      .catch((error) => {
        if (mounted) {
          setConfigStatus(
            getApiErrorMessage(error, "تعذر تحميل إعدادات المراحل."),
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [active, refreshKey]);

  useEffect(() => {
    if (!active) return undefined;
    let mounted = true;
    api
      .get("/sard/questions", {
        params: {
          stage: questionStage,
          category: questionCategory,
          ...(ageFilter !== "all" ? { ageGroup: ageFilter } : {}),
        },
      })
      .then((response) => {
        if (mounted) {
          setQuestions(response.data.questions || []);
          setReadiness(response.data.readiness || {});
        }
      })
      .catch((error) => {
        if (mounted) {
          setQuestionStatus(
            getApiErrorMessage(error, "تعذر تحميل بنك الأسئلة."),
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [active, questionStage, questionCategory, ageFilter]);

  const saveConfig = async (event) => {
    event.preventDefault();
    setConfigStatus("");
    try {
      const { data } = await api.put("/sard/config", config);
      setConfig((current) => ({ ...current, ...data.config }));
      setConfigStatus("تم حفظ إعدادات المراحل والتكريم.");
      onConfigSaved?.();
    } catch (error) {
      setConfigStatus(
        getApiErrorMessage(error, "تعذر حفظ إعدادات المراحل."),
      );
    }
  };

  const uploadPdf = async (stage, event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const formData = new FormData();
    formData.append("stage", String(stage));
    formData.append("pdf", file);
    setConfigStatus("");
    try {
      const { data } = await api.post("/sard/config/upload-pdf", formData);
      setConfig((current) => ({ ...current, ...data.config }));
      setConfigStatus("تم رفع الملف بنجاح.");
    } catch (error) {
      setConfigStatus(getApiErrorMessage(error, "تعذر رفع ملف PDF."));
    }
  };

  const addMaterialLink = (stage) => {
    const draft = materialDrafts[stage];
    if (!draft.title.trim() || !draft.url.trim()) {
      setConfigStatus("أدخل عنوان الملف ورابطه أولاً.");
      return;
    }
    setConfig((current) => ({
      ...current,
      studyMaterials: [
        ...(current.studyMaterials || []),
        { stage, title: draft.title.trim(), url: draft.url.trim() },
      ],
    }));
    setMaterialDrafts((current) => ({
      ...current,
      [stage]: { title: "", url: "" },
    }));
    setConfigStatus("");
  };

  const updateMaterial = (index, field, value) => {
    setConfig((current) => ({
      ...current,
      studyMaterials: current.studyMaterials.map((material, materialIndex) =>
        materialIndex === index
          ? { ...material, [field]: field === "stage" ? Number(value) : value }
          : material,
      ),
    }));
  };

  const refreshQuestions = async () => {
    await loadQuestions(questionStage, questionCategory);
  };

  const addQuestion = async (event) => {
    event.preventDefault();
    setQuestionStatus("");
    setWorking(true);
    try {
      const payload = {
        stage: questionStage,
        category: questionCategory,
        surahName: questionForm.surahName,
        ageGroup: questionForm.ageGroup,
        questionText: questionForm.questionText,
        options: questionForm.options
          .split("\n")
          .map((option) => option.trim())
          .filter(Boolean),
        correctAnswer: questionForm.correctAnswer,
      };
      if (editingQuestionId) {
        await api.patch(`/sard/questions/${editingQuestionId}`, payload);
      } else {
        await api.post("/sard/questions", payload);
      }
      setEditingQuestionId("");
      setQuestionForm({
        surahName: "",
        ageGroup: "all",
        questionText: "",
        options: "",
        correctAnswer: "",
      });
      await refreshQuestions();
      setQuestionStatus("تمت إضافة السؤال.");
    } catch (error) {
      setQuestionStatus(getApiErrorMessage(error, "تعذرت إضافة السؤال."));
    } finally {
      setWorking(false);
    }
  };

  const importBulkQuestions = async (event) => {
    event.preventDefault();
    let parsed;
    try {
      parsed = JSON.parse(bulkJson);
    } catch {
      setQuestionStatus("صيغة JSON غير صالحة.");
      return;
    }
    const questionsToImport = Array.isArray(parsed)
      ? parsed
      : parsed?.questions;
    if (!Array.isArray(questionsToImport)) {
      setQuestionStatus("يجب أن تحتوي صيغة JSON على قائمة أسئلة.");
      return;
    }
    setWorking(true);
    setQuestionStatus("");
    try {
      const { data } = await api.post("/sard/questions/bulk", {
        questions: questionsToImport,
      });
      setQuestionStatus(data.message);
      setBulkJson("");
      setBulkOpen(false);
      await refreshQuestions();
    } catch (error) {
      setQuestionStatus(
        getApiErrorMessage(error, "تعذر استيراد الأسئلة."),
      );
    } finally {
      setWorking(false);
    }
  };

  const toggleQuestion = async (question) => {
    try {
      await api.patch(`/sard/questions/${question._id}`, {
        isActive: !question.isActive,
      });
      await refreshQuestions();
    } catch (error) {
      setQuestionStatus(
        getApiErrorMessage(error, "تعذر تحديث حالة السؤال."),
      );
    }
  };

  const deleteQuestion = async (question) => {
    try {
      await api.delete(`/sard/questions/${question._id}`);
      await refreshQuestions();
    } catch (error) {
      setQuestionStatus(getApiErrorMessage(error, "تعذر حذف السؤال."));
    }
  };

  const setNumeric = (field, value) =>
    setConfig((current) => ({ ...current, [field]: Number(value) }));

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm";
  const numericFields = [
    ["stage1MaxScore", "الدرجة النهائية للمرحلة الأولى"],
    ["stage1PassScore", "حد اجتياز المرحلة الأولى"],
    ["stage2MeaningsCount", "عدد أسئلة المعاني"],
    ["stage2PointsPerMeaning", "درجة معنى الكلمة"],
    ["stage2MutashabihatCount", "عدد أسئلة المتشابهات"],
    ["stage2PointsPerMutashabih", "درجة السؤال المتشابه"],
    ["stage2PassScore", "حد اجتياز المرحلة الثانية"],
    ["stage3MeaningsCount", "عدد أسئلة المعاني (أ3)"],
    ["stage3PointsPerMeaning", "درجة معنى الكلمة (أ3)"],
    ["stage3MutashabihatCount", "عدد أسئلة المتشابهات (أ3)"],
    ["stage3PointsPerMutashabih", "درجة المتشابه (أ3)"],
    ["stage3TafsirCount", "عدد أسئلة التفسير (أ3)"],
    ["stage3PointsPerTafsir", "درجة سؤال التفسير (أ3)"],
    ["stage3PassScore", "حد اجتياز المرحلة الثالثة"],
    ["honorsTopCount", "عدد المكرّمين"],
  ];

  return (
    <section
      hidden={!active}
      className="space-y-6 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
      dir="rtl"
    >
      <header>
        <h2 className="text-2xl font-black text-slate-900">
          إعدادات المراحل وبنك الأسئلة
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          اضبط الدرجات وحقائب الدراسة والأسئلة النشطة لكل مرحلة.
        </p>
      </header>

      <nav aria-label="أقسام إعدادات المسابقة" className="flex flex-wrap gap-2">
        {[
          ["settings", "إعدادات الدرجات والحدود"],
          ["materials", "ملفات المذاكرة (PDF)"],
          ["questions", "بنك الأسئلة"],
        ].map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setSettingsTab(tab)}
            aria-pressed={settingsTab === tab}
            className={`min-h-10 rounded-xl px-4 py-2 text-sm font-bold ${
              settingsTab === tab
                ? "bg-emerald-700 text-white"
                : "border border-slate-200 text-slate-700"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <form onSubmit={saveConfig} className="space-y-5">
        <div hidden={settingsTab !== "settings"} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {numericFields.map(([field, label]) => (
            <label key={field} className="space-y-1 text-sm font-bold">
              {label}
              <input
                type="number"
                min={field.includes("Count") || field === "honorsTopCount" ? 1 : 0}
                step="any"
                required
                value={config[field] ?? ""}
                onChange={(event) => setNumeric(field, event.target.value)}
                className={inputClass}
              />
            </label>
          ))}
          <label className="space-y-1 text-sm font-bold">
            نمط الترتيب النهائي
            <select
              value={config.finalRankingMode}
              onChange={(event) =>
                setConfig((current) => ({
                  ...current,
                  finalRankingMode: event.target.value,
                }))
              }
              className={inputClass}
            >
              <option value="stage2_plus_stage3">المرحلتان الثانية والثالثة</option>
              <option value="stage3_only">المرحلة الثالثة فقط (الترتيب النهائي)</option>
              <option value="all_stages">مجموع المراحل الثلاث</option>
            </select>
          </label>
          <label className="space-y-1 text-sm font-bold sm:col-span-2">
            ملاحظة حفل التكريم
            <input
              value={config.ceremonyNote || ""}
              onChange={(event) =>
                setConfig((current) => ({
                  ...current,
                  ceremonyNote: event.target.value,
                }))
              }
              className={inputClass}
            />
          </label>
        </div>
        <div hidden={settingsTab !== "settings"} className="flex flex-wrap gap-5">
          {[
            ["stage2Enabled", "تفعيل المرحلة الثانية"],
            ["stage3Enabled", "تفعيل المرحلة الثالثة"],
          ].map(([field, label]) => (
            <label key={field} className="flex items-center gap-2 text-sm font-bold">
              <input
                type="checkbox"
                checked={Boolean(config[field])}
                onChange={(event) =>
                  setConfig((current) => ({
                    ...current,
                    [field]: event.target.checked,
                  }))
                }
              />
              {label}
            </label>
          ))}
        </div>

        <section hidden={settingsTab !== "materials"} className="space-y-4 rounded-2xl border-2 border-emerald-100 bg-emerald-50/40 p-4">
          <div>
            <h3 className="text-xl font-black text-slate-900">
              مكتبة ملفات المذاكرة للمراحل
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              أضف عدداً غير محدود من ملفات PDF لكل مرحلة، برفع الملف أو بإدخال رابطه.
            </p>
          </div>
          {[1, 2, 3].map((stage) => (
            <fieldset
              key={stage}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
            >
              <legend className="px-2 font-extrabold">
                ملفات المرحلة {["الأولى", "الثانية", "الثالثة"][stage - 1]}
              </legend>
              <label className="block space-y-1 text-sm font-bold">
                رفع ملف PDF جديد
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(event) => uploadPdf(stage, event)}
                  className={`${inputClass} file:ml-3 file:rounded-lg file:border-0 file:bg-emerald-100 file:px-3 file:py-2`}
                />
              </label>
              <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                <input
                  aria-label={`عنوان رابط المرحلة ${stage}`}
                  placeholder="عنوان الملف"
                  value={materialDrafts[stage].title}
                  onChange={(event) =>
                    setMaterialDrafts((current) => ({
                      ...current,
                      [stage]: { ...current[stage], title: event.target.value },
                    }))
                  }
                  className={inputClass}
                />
                <input
                  aria-label={`رابط المرحلة ${stage}`}
                  placeholder="رابط PDF"
                  dir="ltr"
                  value={materialDrafts[stage].url}
                  onChange={(event) =>
                    setMaterialDrafts((current) => ({
                      ...current,
                      [stage]: { ...current[stage], url: event.target.value },
                    }))
                  }
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => addMaterialLink(stage)}
                  className="rounded-lg border border-emerald-700 px-3 py-2 text-sm font-bold text-emerald-800"
                >
                  إضافة رابط
                </button>
              </div>
              {(config.studyMaterials || []).map((material, index) =>
                material.stage === stage ? (
                  <div
                    key={`${material.url}-${index}`}
                    className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_2fr_auto]"
                  >
                    <input
                      aria-label={`عنوان الملف ${material.title}`}
                      value={material.title}
                      onChange={(event) =>
                        updateMaterial(index, "title", event.target.value)
                      }
                      className={inputClass}
                    />
                    <input
                      aria-label={`رابط الملف ${material.title}`}
                      dir="ltr"
                      value={material.url}
                      onChange={(event) =>
                        updateMaterial(index, "url", event.target.value)
                      }
                      className={inputClass}
                    />
                    <div className="flex items-center gap-2">
                      <a
                        href={getPdfViewUrl(material.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-sky-700 px-3 py-2 text-sm font-bold text-white"
                      >
                        معاينة
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((current) => ({
                            ...current,
                            studyMaterials: current.studyMaterials.filter(
                              (_, materialIndex) => materialIndex !== index,
                            ),
                          }))
                        }
                        className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-bold text-rose-800"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ) : null,
              )}
            </fieldset>
          ))}
        </section>
        {settingsTab !== "questions" && (
          <button
            type="submit"
            className="min-h-11 rounded-xl bg-emerald-700 px-5 py-2.5 font-bold text-white"
          >
            {settingsTab === "settings" ? "حفظ إعدادات الدرجات" : "حفظ ملفات المذاكرة"}
          </button>
        )}
        {configStatus && (
          <p role="status" className="text-sm font-bold text-emerald-800">
            {configStatus}
          </p>
        )}
      </form>

      <section hidden={settingsTab !== "questions"} className="space-y-4 border-t border-slate-200 pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-xl font-extrabold">بنك الأسئلة</h3>
            <p className="mt-1 text-sm text-slate-600">
              الإجابة النموذجية تظهر للمعلم أثناء التقييم.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setQuestionStage(3);
              setQuestionCategory("tafsir");
            }}
            className="min-h-10 rounded-xl border border-sky-700 px-4 py-2 text-sm font-bold text-sky-800"
          >
            المرحلة الثالثة — التفسير
          </button>
          <button
            type="button"
            onClick={() => setBulkOpen((open) => !open)}
            className="min-h-10 rounded-xl border border-emerald-700 px-4 py-2 text-sm font-bold text-emerald-800"
          >
            {bulkOpen ? "إغلاق استيراد JSON" : "استيراد مجموعة JSON"}
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-bold">
            المرحلة
            <select
              value={questionStage}
              onChange={(event) => {
                const stage = Number(event.target.value);
                setQuestionStage(stage);
                setQuestionCategory(stage === 2 ? "meaning" : "tafsir");
              }}
              className={inputClass}
            >
              <option value={2}>المرحلة الثانية</option>
              <option value={3}>المرحلة الثالثة</option>
            </select>
          </label>
          <label className="space-y-1 text-sm font-bold">
            التصنيف
            <select
              value={questionCategory}
              onChange={(event) => setQuestionCategory(event.target.value)}
              className={inputClass}
            >
              {(questionStage === 2
                ? ["meaning", "mutashabih"]
                : ["meaning", "mutashabih", "tafsir"]
              ).map((category) => (
                <option key={category} value={category}>
                  {categoryLabels[category]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {bulkOpen && (
          <form onSubmit={importBulkQuestions} className="space-y-3 rounded-2xl bg-slate-50 p-4">
            <label className="block space-y-1 text-sm font-bold">
              مصفوفة أسئلة JSON أو كائن يحوي `questions`
              <textarea
                required
                rows="8"
                value={bulkJson}
                onChange={(event) => setBulkJson(event.target.value)}
                placeholder='[{"stage":2,"category":"meaning","questionText":"...","correctAnswer":"..."}]'
                className={`${inputClass} font-mono`}
                dir="ltr"
              />
            </label>
            <button
              type="submit"
              disabled={working}
              className="min-h-10 rounded-xl bg-sky-700 px-4 py-2 font-bold text-white disabled:opacity-50"
            >
              {working ? "جارٍ الاستيراد..." : "استيراد الأسئلة"}
            </button>
          </form>
        )}

        <form onSubmit={addQuestion} className="grid gap-3 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-bold">
            اسم السورة (اختياري)
            <input
              value={questionForm.surahName}
              onChange={(event) =>
                setQuestionForm((current) => ({
                  ...current,
                  surahName: event.target.value,
                }))
              }
              className={inputClass}
            />
          </label>
          <label className="space-y-1 text-sm font-bold">
            الفئة العمرية للمقرر
            <select
              value={questionForm.ageGroup}
              onChange={(event) =>
                setQuestionForm((current) => ({
                  ...current,
                  ageGroup: event.target.value,
                }))
              }
              className={inputClass}
            >
              <option value="all">كل الأعمار</option>
              <option value="under10">البراعم — أقل من 10 سنوات</option>
              <option value="age10to20">الناشئة والشباب — من 10 إلى 20 سنة</option>
              <option value="over20">الكبار — فوق 20 سنة</option>
            </select>
          </label>
          <label className="space-y-1 text-sm font-bold sm:col-span-2">
            نص السؤال
            <textarea
              required
              value={questionForm.questionText}
              onChange={(event) =>
                setQuestionForm((current) => ({
                  ...current,
                  questionText: event.target.value,
                }))
              }
              className={inputClass}
            />
          </label>
          <label className="space-y-1 text-sm font-bold">
            الخيارات (كل خيار في سطر)
            <textarea
              rows="3"
              value={questionForm.options}
              onChange={(event) =>
                setQuestionForm((current) => ({
                  ...current,
                  options: event.target.value,
                }))
              }
              className={inputClass}
            />
          </label>
          <label className="space-y-1 text-sm font-bold">
            الإجابة النموذجية
            <textarea
              required
              value={questionForm.correctAnswer}
              onChange={(event) =>
                setQuestionForm((current) => ({
                  ...current,
                  correctAnswer: event.target.value,
                }))
              }
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            disabled={working}
            className="min-h-11 rounded-xl bg-emerald-700 px-4 py-2 font-bold text-white disabled:opacity-50 sm:col-span-2"
          >
            {editingQuestionId ? "حفظ تعديلات السؤال" : "إضافة سؤال"}
          </button>
          {editingQuestionId && (
            <button
              type="button"
              onClick={() => {
                setEditingQuestionId("");
                setQuestionForm({
                  surahName: "",
                  ageGroup: "all",
                  questionText: "",
                  options: "",
                  correctAnswer: "",
                });
              }}
              className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 font-bold sm:col-span-2"
            >
              إلغاء التعديل
            </button>
          )}
        </form>

        <div className="grid gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:grid-cols-3">
          {[
            ["under10", "البراعم — أقل من 10 سنوات"],
            ["age10to20", "الناشئة والشباب — من 10 إلى 20 سنة"],
            ["over20", "الكبار — فوق 20 سنة"],
          ].map(([track, label]) => (
            <div key={track} className="rounded-xl bg-white p-3">
              <p className="font-extrabold">{label}</p>
              {["meaning", "mutashabih", "tafsir"].map((category) => {
                const item = readiness[track]?.[category];
                return (
                  <p key={category} className="mt-1 text-xs">
                    {categoryLabels[category]}: {item?.active ?? 0} / {item?.required ?? 0}
                    <span className={item?.ready ? "text-emerald-800" : "text-rose-700"}>
                      {item ? (item.ready ? " — مكتمل" : " — يحتاج أسئلة") : ""}
                    </span>
                  </p>
                );
              })}
            </div>
          ))}
        </div>

        <label className="block max-w-sm space-y-1 text-sm font-bold">
          تصفية حسب المسار العمري
          <select
            value={ageFilter}
            onChange={(event) => setAgeFilter(event.target.value)}
            className={inputClass}
          >
            <option value="all">كل المسارات</option>
            <option value="under10">البراعم — أقل من 10 سنوات</option>
            <option value="age10to20">الناشئة والشباب — من 10 إلى 20 سنة</option>
            <option value="over20">الكبار — فوق 20 سنة</option>
          </select>
        </label>

        {questionStatus && (
          <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm font-bold text-sky-900">
            {questionStatus}
          </p>
        )}
        <div className="space-y-3">
          {questions.map((question) => (
            <article
              key={question._id}
              className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-extrabold">{question.questionText}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {question.surahName && `${question.surahName} — `}
                  {categoryLabels[question.category]} — {
                    question.ageGroup === "over10"
                      ? "الناشئة والشباب (سجل قديم)"
                      : question.ageGroup
                  }
                </p>
                <p className="mt-1 text-sm font-bold text-emerald-800">
                  الإجابة: {question.correctAnswer}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingQuestionId(question._id);
                    setQuestionStage(question.stage);
                    setQuestionCategory(question.category);
                    setQuestionForm({
                      surahName: question.surahName || "",
                      ageGroup: question.ageGroup === "over10" ? "age10to20" : question.ageGroup,
                      questionText: question.questionText,
                      options: (question.options || []).join("\n"),
                      correctAnswer: question.correctAnswer,
                    });
                    setSettingsTab("questions");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="rounded-lg border border-emerald-300 px-3 py-2 text-xs font-bold text-emerald-800"
                >
                  تعديل
                </button>
                <button
                  type="button"
                  onClick={() => toggleQuestion(question)}
                  className="rounded-lg border border-sky-300 px-3 py-2 text-xs font-bold text-sky-800"
                >
                  {question.isActive ? "تعطيل" : "تفعيل"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteQuestion(question)}
                  className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-bold text-rose-800"
                >
                  حذف
                </button>
              </div>
            </article>
          ))}
          {!questions.length && (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              لا توجد أسئلة لهذا التصنيف بعد.
            </p>
          )}
        </div>
      </section>
    </section>
  );
}
