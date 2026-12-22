import React, { useEffect, useRef, useState } from "react";
import api from "../api/axios";
import { getApiErrorMessage } from "../utils/apiError";
import Navbar from "../components/Navbar";
import AnnouncementsBanner from "../components/AnnouncementsBanner";
import juzAmmaSurahs from "../data/juzAmmaSurahs";
import { getSardMistakePresentation } from "../utils/sardMistakes";

const parseLocalizedFloat = (value) => {
  if (!value) return "";
  return value
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632)
    .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 1776);
};

const attendanceOptions = ["حاضر", "غائب بعذر", "غائب بدون عذر"];
const gradeOptions = ["10", "9", "8", "7", "6", "5", "4", "3", "2", "1"];

const ticketTypeOptions = [
  { value: "Complaint", label: "شكوى" },
  { value: "Suggestion", label: "اقتراح" },
  { value: "Technical_Issue", label: "مشكلة تقنية" },
  { value: "Other", label: "أخرى" },
];

const ticketStatusMap = {
  Pending: {
    label: "قيد الانتظار",
    style: "bg-amber-100 text-amber-900",
    emoji: "🟡",
  },
  In_Progress: {
    label: "قيد التنفيذ",
    style: "bg-sky-100 text-sky-900",
    emoji: "🔵",
  },
  Resolved: {
    label: "تم الحل",
    style: "bg-emerald-100 text-emerald-900",
    emoji: "🟢",
  },
  Closed: {
    label: "مغلقة",
    style: "bg-slate-100 text-slate-900",
    emoji: "🛟",
  },
  "In Progress": {
    label: "قيد التنفيذ",
    style: "bg-sky-100 text-sky-900",
    emoji: "🔵",
  },
};

const defaultEvaluation = {
  attendanceStatus: "حاضر",
  memorizationFrom: "",
  memorizationTo: "",
  revisionFrom: "",
  revisionTo: "",
  mistakes: 0,
  videoQuestionsCorrect: 0,
  grade: "10",
  notes: "",
  memorizationPagesCount: 0,
  revisionPagesCount: 0,
};

const getVideoStatusBadge = (progress) => {
  const percentage = Number(progress?.watchPercentage || 0);
  const hasWatched = Boolean(progress?.hasWatched) || percentage >= 75;

  if (hasWatched) {
    return {
      label: `🎬 تم مشاهدة الدرس: ${Math.round(percentage)}%`,
      className: "border-emerald-200 bg-emerald-100 text-emerald-800 shadow-sm",
    };
  }

  if (percentage > 0) {
    return {
      label: `🎬 تم مشاهدة ${Math.round(percentage)}%`,
      className: "border-amber-200 bg-amber-100 text-amber-800 shadow-sm",
    };
  }

  return {
    label: "⚠️ لم يتم مشاهدة الفيديو بعد",
    className: "border-amber-200 bg-amber-50 text-amber-800 shadow-sm",
  };
};

const getStage2MutashabihatCount = (profile) =>
  profile?.ageTrack === "under10"
    ? 0
    : profile?.config?.stage2MutashabihatCount || 0;
const getStage3SectionCount = (profile, category) =>
  category === "meaning"
    ? profile?.config?.stage3MeaningsCount ?? 0
    : category === "mutashabih"
      ? profile?.config?.stage3MutashabihatCount ?? 0
      : profile?.config?.stage3TafsirCount ??
        profile?.config?.stage3QuestionsCount ??
        0;
const ageTrackLabels = {
  under10: "البراعم (أقل من 10 سنوات)",
  age10to20: "الناشئة والشباب (من 10 إلى 20 سنة)",
  over20: "الكبار (فوق 20 سنة)",
};

function StageQuestionsSection({
  title,
  category,
  questions,
  results,
  score,
  maxScore,
  onSelect,
  onRedraw,
  redrawingQuestion,
}) {
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-xl font-black text-emerald-950">{title}</h3>
        <p className="text-sm font-extrabold text-emerald-800" aria-live="polite">
          درجة القسم: {score} / {maxScore}
        </p>
      </div>
      {questions.map((question, index) => (
        <article
          key={question._id}
          className="rounded-2xl border border-slate-200 p-4"
        >
          <p className="text-lg font-bold">
            {index + 1}.{" "}
            {question.surah || question.surahName
              ? `${question.surah || question.surahName} — `
              : ""}
            {question.questionText}
          </p>
          <p className="mt-3 rounded-xl bg-emerald-50 p-3 font-extrabold text-emerald-900">
            الإجابة النموذجية: {question.correctAnswer}
          </p>
          {question.options?.length > 0 && (
            <p className="mt-2 text-sm text-slate-600">
              الخيارات: {question.options.join(" — ")}
            </p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {[
              ["full", "كامل"],
              ["half", "نصف الدرجة"],
              ["zero", "صفر"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={results[index] === value}
                onClick={() => onSelect(index, value)}
                className={`min-h-14 rounded-xl text-base font-extrabold ${
                  results[index] === value
                    ? value === "full"
                      ? "bg-emerald-700 text-white"
                      : value === "half"
                        ? "bg-amber-500 text-white"
                        : "bg-rose-700 text-white"
                    : "border border-slate-300 bg-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={Boolean(redrawingQuestion)}
            onClick={() => onRedraw(category, index)}
            className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold disabled:opacity-50"
          >
            {redrawingQuestion === `${category}-${index}`
              ? "جارٍ التغيير..."
              : "إعادة سحب هذا السؤال"}
          </button>
        </article>
      ))}
    </section>
  );
}
const SARD_STAGE_DRAFT_PREFIX = "sard-stage-evaluation-draft:";

const getSardStageDraftKey = (studentCode, stage) =>
  `${SARD_STAGE_DRAFT_PREFIX}${studentCode}:${stage}`;

const restoreSardStageDraft = (profile, studentCode) => {
  const stage = Number(profile.eligibleNextStage);
  if (![2, 3].includes(stage)) return null;
  const rawDraft = localStorage.getItem(getSardStageDraftKey(studentCode, stage));
  if (!rawDraft) return null;

  const draft = JSON.parse(rawDraft);
  if (
    draft.studentCode !== studentCode ||
    draft.stage !== stage ||
    !draft.stageProfile?.randomQuestions ||
    !Array.isArray(draft.meaningResults) ||
    !Array.isArray(draft.mutashabihatResults) ||
    !Array.isArray(draft.tafsirResults) ||
    typeof draft.stageTeacherNote !== "string"
  ) {
    return null;
  }
  return draft;
};

export default function TeacherDashboard() {
  const [user, setUser] = useState(null);
  const [students, setStudents] = useState([]);
  const [studentSearchQuery, setStudentSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [evaluation, setEvaluation] = useState(defaultEvaluation);
  const [statusMessage, setStatusMessage] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [complaintsModalOpen, setComplaintsModalOpen] = useState(false);
  const [userTickets, setUserTickets] = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [ticketsError, setTicketsError] = useState("");
  const [activeTicketTab, setActiveTicketTab] = useState(0);
  const [ticketType, setTicketType] = useState("Complaint");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketDescription, setTicketDescription] = useState("");
  const [ticketAnonymous, setTicketAnonymous] = useState(false);
  const [ticketSubmitLoading, setTicketSubmitLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState(null);
  const [recordingError, setRecordingError] = useState("");
  const [audioFile, setAudioFile] = useState(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyStudent, setHistoryStudent] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [studentLessonProgress, setStudentLessonProgress] = useState({});
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [badges, setBadges] = useState([]);
  const [badgeModalOpen, setBadgeModalOpen] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState("");
  const [selectedBadgeStudent, setSelectedBadgeStudent] = useState(null);
  const [awardMessage, setAwardMessage] = useState("");
  const [sardMode, setSardMode] = useState(false);
  const [sardSettings, setSardSettings] = useState({
    maxScore: 100,
    hesitationPenalty: 0,
    alertPenalty: 3,
    correctionPenalty: 6,
  });
  const [sardStudents, setSardStudents] = useState([]);
  const [sardSearch, setSardSearch] = useState("");
  const [sardStudentId, setSardStudentId] = useState("");
  const [sardCode, setSardCode] = useState("");
  const [stageProfile, setStageProfile] = useState(null);
  const [stageProfileLoading, setStageProfileLoading] = useState(false);
  const [meaningResults, setMeaningResults] = useState([]);
  const [mutashabihatResults, setMutashabihatResults] = useState([]);
  const [tafsirResults, setTafsirResults] = useState([]);
  const [redrawingQuestion, setRedrawingQuestion] = useState("");
  const [stageTeacherNote, setStageTeacherNote] = useState("");
  const [restoredStageDraft, setRestoredStageDraft] = useState(false);
  const [showStage3Confirmation, setShowStage3Confirmation] = useState(false);
  const [sardLoading, setSardLoading] = useState(false);
  const [sardSaving, setSardSaving] = useState(false);
  const [sardError, setSardError] = useState("");
  const [sardMessage, setSardMessage] = useState("");
  const [sardCompletionStatus, setSardCompletionStatus] = useState("completed");
  const [encouragementGrade, setEncouragementGrade] = useState("");
  const [stoppedAtSurah, setStoppedAtSurah] = useState("");
  const [sardCounts, setSardCounts] = useState({
    hesitationCount: 0,
    alertCount: 0,
    correctionCount: 0,
  });
  const [sardMistakes, setSardMistakes] = useState([]);
  const [lastActionType, setLastActionType] = useState("alert");
  const [selectedSurah, setSelectedSurah] = useState("");
  const [sardNotes, setSardNotes] = useState("");

  const getStageProfile = async (params = {}) => {
    const { data } = await api.get(
      `/sard/teacher/student-stage-profile/${encodeURIComponent(
        stageProfile?.student?.competitionCode || sardCode.trim().toUpperCase(),
      )}`,
      { params },
    );
    return data;
  };

  const refreshStageQuestions = async (ageTrack = stageProfile?.ageTrack) => {
    if (!stageProfile?.student?.competitionCode) return;
    setSardError("");
    try {
      localStorage.removeItem(
        getSardStageDraftKey(
          stageProfile.student.competitionCode,
          stageProfile.eligibleNextStage,
        ),
      );
    } catch {
      setSardError("تعذر تحديث مسودة التقييم المحفوظة.");
      return;
    }
    setRestoredStageDraft(false);
    try {
      const data = await getStageProfile(ageTrack ? { ageTrack } : {});
      setStageProfile(data);
      setMeaningResults(
        Array(
          data.eligibleNextStage === 3
            ? data.config.stage3MeaningsCount
            : data.config.stage2MeaningsCount,
        ).fill(null),
      );
      setMutashabihatResults(
        Array(
          data.eligibleNextStage === 3
            ? data.config.stage3MutashabihatCount
            : getStage2MutashabihatCount(data),
        ).fill(null),
      );
      setTafsirResults(Array(getStage3SectionCount(data, "tafsir")).fill(null));
    } catch (error) {
      setSardError(getApiErrorMessage(error, "تعذر تغيير الأسئلة العشوائية."));
    }
  };

  const redrawStageQuestion = async (category, index) => {
    const questions = stageProfile?.randomQuestions?.[category] || [];
    const currentQuestion = questions[index];
    if (!currentQuestion) return;
    setRedrawingQuestion(`${category}-${index}`);
    setSardError("");
    try {
      const data = await getStageProfile({
        ageTrack: stageProfile.ageTrack,
        redrawCategory: category,
        excludeIds: questions
          .filter((_, questionIndex) => questionIndex !== index)
          .map((question) => question._id)
          .join(","),
      });
      const replacement = data.randomQuestions?.[category]?.[0];
      if (!replacement) {
        setSardError("لا يوجد سؤال بديل متاح في هذا التصنيف.");
        return;
      }
      setStageProfile((current) => ({
        ...current,
        randomQuestions: {
          ...current.randomQuestions,
          [category]: current.randomQuestions[category].map((question, itemIndex) =>
            itemIndex === index ? replacement : question,
          ),
        },
      }));
      if (category === "meaning") {
        setMeaningResults((current) =>
          current.map((result, itemIndex) => (itemIndex === index ? null : result)),
        );
      } else if (category === "mutashabih") {
        setMutashabihatResults((current) =>
          current.map((result, itemIndex) => (itemIndex === index ? null : result)),
        );
      } else {
        setTafsirResults((current) =>
          current.map((result, itemIndex) => (itemIndex === index ? null : result)),
        );
      }
    } catch (error) {
      setSardError(getApiErrorMessage(error, "تعذر تغيير السؤال."));
    } finally {
      setRedrawingQuestion("");
    }
  };

  const submitStageEvaluation = async (confirmed = false) => {
    if (!stageProfile || ![2, 3].includes(stageProfile.eligibleNextStage)) {
      return;
    }
    if (stageProfile.eligibleNextStage === 3 && !confirmed) {
      setShowStage3Confirmation(true);
      return;
    }
    setSardError("");
    setSardMessage("");
    setSardSaving(true);
    const stage = stageProfile.eligibleNextStage;
    try {
      const payload = {
        studentId: stageProfile.student._id,
        stage,
        teacherNote: stageTeacherNote,
        ...(stage === 2
          ? {
              ageTrack: stageProfile.ageTrack,
              meaningResults: meaningResults.slice(
                0,
                stage2Questions.meaning?.length || 0,
              ),
              mutashabihatResults: mutashabihatResults.slice(
                0,
                stage2Questions.mutashabih?.length || 0,
              ),
            }
          : {
              ageTrack: stageProfile.ageTrack,
              meaningResults,
              mutashabihatResults,
              tafsirResults,
            }),
      };
      const response = await api.post("/sard/teacher/stage-evaluation", payload);
      if ([200, 201].includes(response?.status)) {
        try {
          localStorage.removeItem(
            getSardStageDraftKey(
              stageProfile.student.competitionCode,
              stage,
            ),
          );
        } catch {
          setSardError("تم اعتماد النتيجة، لكن تعذر مسح المسودة المحفوظة.");
        }
        setRestoredStageDraft(false);
        setMeaningResults(
          Array(
            stage === 3
              ? stageProfile.config.stage3MeaningsCount
              : stageProfile.config.stage2MeaningsCount,
          ).fill(null),
        );
        setMutashabihatResults(
          Array(
            stage === 3
              ? stageProfile.config.stage3MutashabihatCount
              : getStage2MutashabihatCount(stageProfile),
          ).fill(null),
        );
        setTafsirResults(
          Array(getStage3SectionCount(stageProfile, "tafsir")).fill(null),
        );
        setStageTeacherNote("");
      }
      setShowStage3Confirmation(false);
      const data = await getStageProfile({ ageTrack: stageProfile.ageTrack });
      setStageProfile(data);
      setMeaningResults(
        Array(
          data.eligibleNextStage === 3
            ? data.config.stage3MeaningsCount
            : data.config.stage2MeaningsCount,
        ).fill(null),
      );
      setMutashabihatResults(
        Array(
          data.eligibleNextStage === 3
            ? data.config.stage3MutashabihatCount
            : getStage2MutashabihatCount(data),
        ).fill(null),
      );
      setTafsirResults(Array(getStage3SectionCount(data, "tafsir")).fill(null));
      setStageTeacherNote("");
      setSardMessage(
        stage === 2
          ? "تم اعتماد نتيجة المرحلة الثانية."
          : "تم اعتماد نتيجة المرحلة الثالثة.",
      );
    } catch (error) {
      setSardError(getApiErrorMessage(error, "تعذر اعتماد نتيجة المرحلة."));
    } finally {
      setSardSaving(false);
    }
  };

  const isAttendanceLocked = ["غائب بعذر", "غائب بدون عذر"].includes(
    evaluation.attendanceStatus,
  );
  const evaluationFieldClass = `mt-2 w-full rounded-3xl border px-4 py-3 text-sm ${
    isAttendanceLocked
      ? "border-slate-200 bg-slate-100 text-slate-500"
      : "border-slate-300 bg-white text-slate-900"
  }`;
  const evaluationButtonClass = isAttendanceLocked
    ? "rounded-3xl bg-slate-200 px-4 py-3 text-sm font-semibold text-slate-500 cursor-not-allowed"
    : "rounded-3xl bg-quran-600 px-4 py-3 text-sm font-semibold text-white hover:bg-quran-700";
  const secondaryButtonClass = isAttendanceLocked
    ? "rounded-3xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-500 cursor-not-allowed"
    : "rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100";

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      setUser(JSON.parse(userData));
    }
  }, []);

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const response = await api.get("/teacher/students-with-evaluations");
        setStudents(response.data.students || []);
      } catch (error) {
        console.error("فشل تحميل بيانات اللوحة:", error);
        setToastMessage(getApiErrorMessage(error, "فشل تحميل قائمة الطلاب."));
      } finally {
        setLoading(false);
      }
    };

    fetchStudents();
  }, []);

  useEffect(() => {
    if (!sardMode) return undefined;
    let active = true;
    setSardLoading(true);
    setSardError("");
    Promise.all([
      api.get("/teacher/sard/settings"),
      api.get("/teacher/sard/students"),
    ])
      .then(([settingsResponse, studentsResponse]) => {
        if (!active) return;
        setSardSettings(settingsResponse.data.settings || sardSettings);
        setSardStudents(studentsResponse.data.students || []);
      })
      .catch((error) => {
        if (active) {
          setSardError(
            getApiErrorMessage(error, "تعذر تحميل بيانات تقييم السرد."),
          );
        }
      })
      .finally(() => {
        if (active) setSardLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sardMode]);

  useEffect(() => {
    if (!sardMode || sardCode.trim()) return;
    const drafts = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key?.startsWith(SARD_STAGE_DRAFT_PREFIX)) continue;
      try {
        const draft = JSON.parse(localStorage.getItem(key));
        if (draft?.studentCode && [2, 3].includes(draft.stage)) {
          drafts.push(draft);
        }
      } catch {
        setSardError("تعذر قراءة إحدى مسودات التقييم المحفوظة.");
      }
    }
    drafts.sort((first, second) => (second.savedAt || 0) - (first.savedAt || 0));
    if (drafts[0]) setSardCode(drafts[0].studentCode);
  }, [sardMode, sardCode]);

  useEffect(() => {
    if (!sardMode || !/^BDR-\d+$/i.test(sardCode.trim())) {
      setStageProfile(null);
      setStageProfileLoading(false);
      return undefined;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      setStageProfileLoading(true);
      setSardError("");
      try {
        const { data } = await api.get(
          `/sard/teacher/student-stage-profile/${encodeURIComponent(
            sardCode.trim().toUpperCase(),
          )}`,
        );
        if (!active) return;
        const normalizedCode = sardCode.trim().toUpperCase();
        let draft;
        try {
          draft = restoreSardStageDraft(data, normalizedCode);
        } catch {
          setSardError("تعذر استعادة مسودة التقييم المحفوظة.");
        }
        const restoredProfile = draft
          ? {
              ...data,
              ...draft.stageProfile,
              student: data.student,
              config: data.config,
              stageProgress: data.stageProgress,
              eligibleNextStage: data.eligibleNextStage,
              ageTrack: draft.ageTrack || draft.stageProfile.ageTrack,
              isUnder10:
                (draft.ageTrack || draft.stageProfile.ageTrack) === "under10",
            }
          : data;
        const stage = Number(data.eligibleNextStage);
        setStageProfile(restoredProfile);
        setSardStudentId(data.student._id);
        setMeaningResults(
          draft
            ? draft.meaningResults
            : Array(
                stage === 3
                  ? data.config.stage3MeaningsCount
                  : data.config.stage2MeaningsCount,
              ).fill(null),
        );
        setMutashabihatResults(
          draft
            ? draft.mutashabihatResults
            : Array(
                stage === 3
                  ? data.config.stage3MutashabihatCount
                  : getStage2MutashabihatCount(data),
              ).fill(null),
        );
        setTafsirResults(
          draft?.stage === 3
            ? draft.tafsirResults
            : Array(getStage3SectionCount(data, "tafsir")).fill(null),
        );
        setStageTeacherNote(draft?.stageTeacherNote || "");
        setRestoredStageDraft(Boolean(draft));
      } catch (error) {
        if (active) {
          setStageProfile(null);
          setSardError(
            getApiErrorMessage(error, "تعذر العثور على المتسابق بهذا الكود."),
          );
        }
      } finally {
        if (active) setStageProfileLoading(false);
      }
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [sardMode, sardCode]);

  const fetchStudentLessonProgress = async (studentId) => {
    if (!studentId) return null;

    try {
      const response = await api.get(
        `/teacher/students/${studentId}/lesson-progress`,
      );
      const progress = response.data || {};
      setStudentLessonProgress((prev) => ({
        ...prev,
        [studentId]: progress,
      }));
      return progress;
    } catch (error) {
      console.error("فشل تحميل تقدم فيديو الطالب:", error);
      return null;
    }
  };

  const openEvaluationModal = async (student) => {
    cleanupRecording();
    setSelectedStudent(student);
    setEvaluation(defaultEvaluation);
    setModalOpen(true);
    setStatusMessage("");

    if (student?._id) {
      await fetchStudentLessonProgress(student._id);
    }
  };

  const closeModal = () => {
    cleanupRecording();
    setModalOpen(false);
    setSelectedStudent(null);
  };

  const cleanupRecording = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (recordedAudioUrl) {
      URL.revokeObjectURL(recordedAudioUrl);
      setRecordedAudioUrl(null);
    }
    recordedChunksRef.current = [];
    setIsRecording(false);
    setRecordingError("");
  };

  useEffect(() => {
    return () => {
      cleanupRecording();
    };
  }, []);

  useEffect(() => {
    if (modalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }

    return () => {
      document.body.style.overflow = "auto";
    };
  }, [modalOpen]);

  useEffect(() => {
    if (!complaintsModalOpen) return;

    const fetchMyTickets = async () => {
      setTicketsError("");
      setTicketsLoading(true);
      try {
        const response = await api.get("/tickets/my-tickets");
        setUserTickets(response.data.tickets || []);
      } catch (error) {
        console.error("فشل تحميل طلبات الشكاوى:", error);
        setTicketsError(getApiErrorMessage(error, "حدث خطأ أثناء جلب تذاكرك."));
      } finally {
        setTicketsLoading(false);
      }
    };

    fetchMyTickets();
  }, [complaintsModalOpen]);

  const handleStartRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setRecordingError("هذا المتصفح لا يدعم التسجيل الصوتي.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      recordedChunksRef.current = [];
      setRecordingError("");

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        if (recordedAudioUrl) {
          URL.revokeObjectURL(recordedAudioUrl);
        }
        const audioBlob = new Blob(recordedChunksRef.current, {
          type: recordedChunksRef.current[0]?.type || "audio/webm",
        });
        setRecordedAudioUrl(URL.createObjectURL(audioBlob));
      };

      recorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error("Failed to start recording:", error);
      setRecordingError("تعذر بدء التسجيل. يرجى التحقق من أذونات الميكروفون.");
    }
  };

  const handleStopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
  };

  const handleEvaluationChange = (field, value) => {
    setEvaluation((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmitTicket = async (event) => {
    event.preventDefault();
    setTicketsError("");

    if (!ticketSubject.trim() || !ticketDescription.trim()) {
      setTicketsError("يرجى ملء الموضوع والوصف قبل الإرسال.");
      return;
    }

    setTicketSubmitLoading(true);
    try {
      await api.post("/tickets", {
        type: ticketType,
        subject: ticketSubject,
        description: ticketDescription,
        isAnonymous: ticketAnonymous,
        priority: "Low",
      });
      setTicketSubject("");
      setTicketDescription("");
      setTicketType("Complaint");
      setTicketAnonymous(false);
      setActiveTicketTab(1);
      const response = await api.get("/tickets/my-tickets");
      setUserTickets(response.data.tickets || []);
      window.alert(
        "تم إرسال الطلب بنجاح. يمكنك متابعة حالة التذكرة في طلباتي السابقة.",
      );
    } catch (error) {
      console.error("فشل إرسال الطلب:", error);
      setTicketsError(getApiErrorMessage(error, "حدث خطأ أثناء إرسال الطلب."));
    } finally {
      setTicketSubmitLoading(false);
    }
  };

  const closeComplaintsModal = () => {
    setComplaintsModalOpen(false);
    setActiveTicketTab(0);
    setTicketsError("");
  };

  const formatDate = (isoDate) => {
    return new Intl.DateTimeFormat("ar-EG", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate));
  };

  const openHistoryModal = async (student) => {
    setHistoryOpen(true);
    setHistoryStudent(student);
    setHistoryItems([]);
    setHistoryError("");
    setHistoryLoading(true);

    try {
      let evaluations = [];

      if (student?.evaluations && student.evaluations.length > 0) {
        evaluations = student.evaluations || [];
      } else {
        const response = await api.get(`/teacher/evaluations/${student._id}`);
        evaluations = response.data?.evaluations || [];
      }

      const progress = await fetchStudentLessonProgress(student._id);
      if (progress) {
        evaluations = evaluations.map((item) => ({
          ...item,
          videoCompletion: {
            hasWatched: progress.hasWatched,
            watchPercentage: progress.watchPercentage,
            lessonTitle: progress.lessonTitle,
            message: progress.message,
          },
        }));
      }

      setHistoryItems(evaluations);
    } catch (error) {
      console.error("فشل تحميل سجل التقييم:", error);
      setHistoryError(
        getApiErrorMessage(error, "حدث خطأ أثناء تحميل سجل التقييمات."),
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDeleteEvaluation = async (evaluationId) => {
    if (!evaluationId) return;
    const confirmed = window.confirm(
      "هل أنت متأكد من حذف هذا التقييم نهائياً وإعادة رصيد نقاط الطالب الحقيقي؟",
    );
    if (!confirmed) return;

    try {
      await api.delete(`/teacher/evaluations/${evaluationId}`);
      setHistoryItems((prev) => prev.filter((it) => it._id !== evaluationId));
      setToastMessage("تم حذف التقييم وتحديث رصيد نقاط الطالب بنجاح.");

      // Refresh student points and evaluation history.
      try {
        const response = await api.get("/teacher/students-with-evaluations");
        setStudents(response.data.students || []);
      } catch (error) {
        console.error("Failed to save evaluation:", error);
        const msg = getApiErrorMessage(
          error,
          "حدث خطأ أثناء حفظ التقييم. حاول مرة أخرى لاحقاً.",
        );
        setToastMessage(msg);
      }

      setTimeout(() => setToastMessage(""), 4000);
    } catch (error) {
      console.error("Failed to delete evaluation:", error);
      setToastMessage(getApiErrorMessage(error, "حدث خطأ أثناء حذف التقييم."));
      setTimeout(() => setToastMessage(""), 4000);
    }
  };

  const loadBadges = async () => {
    try {
      const response = await api.get("/teacher/badges");
      setBadges(response.data.badges || []);
    } catch (error) {
      console.error("فشل تحميل الأوسمة:", error);
    }
  };

  useEffect(() => {
    loadBadges();
  }, []);

  const openBadgeModal = (student) => {
    setSelectedBadgeStudent(student);
    setSelectedBadge("");
    setBadgeModalOpen(true);
    setAwardMessage("");
  };

  const closeBadgeModal = () => {
    setBadgeModalOpen(false);
    setSelectedBadgeStudent(null);
    setSelectedBadge("");
  };

  const handleAwardBadge = async () => {
    if (!selectedBadge || !selectedBadgeStudent) {
      setAwardMessage("يرجى اختيار وسام أولًا.");
      return;
    }

    try {
      await api.post(
        `/teacher/students/${selectedBadgeStudent._id}/award-badge`,
        { badgeId: selectedBadge },
      );
      setAwardMessage("تم منح الوسام بنجاح.");
      loadBadges();
      setTimeout(() => setAwardMessage(""), 4000);
      closeBadgeModal();
      const response = await api.get("/teacher/students-with-evaluations");
      setStudents(response.data.students || []);
    } catch (error) {
      console.error("فشل منح الوسام:", error);
      setAwardMessage(getApiErrorMessage(error, "حدث خطأ أثناء منح الوسام."));
    }
  };

  const closeHistoryModal = () => {
    setHistoryOpen(false);
    setHistoryStudent(null);
    setHistoryItems([]);
    setHistoryError("");
  };

  const handleEvaluationSubmit = async (e) => {
    e.preventDefault();

    if (isSubmitting) {
      return;
    }

    if (!selectedStudent) {
      setToastMessage("يرجى اختيار طالب قبل حفظ التقييم.");
      return;
    }

    setIsSubmitting(true);
    try {
      const memoPages = Number(String(evaluation.memorizationPagesCount || 0));
      const revPages = Number(String(evaluation.revisionPagesCount || 0));
      const evaluationPayload = {
        studentId: selectedStudent._id,
        attendanceStatus: evaluation.attendanceStatus,
        memorizationFrom: evaluation.memorizationFrom,
        memorizationTo: evaluation.memorizationTo,
        revisionFrom: evaluation.revisionFrom,
        revisionTo: evaluation.revisionTo,
        memorizationPagesCount: memoPages,
        revisionPagesCount: revPages,
        mistakes: Number(String(evaluation.mistakes || 0)),
        videoQuestionsCorrect: Number(evaluation.videoQuestionsCorrect || 0),
        grade: evaluation.grade,
        notes: evaluation.notes,
      };
      if (selectedStudent.groupId) {
        evaluationPayload.groupId = selectedStudent.groupId;
      }

      const hasAudio = Boolean(
        audioFile ||
        (recordedChunksRef.current && recordedChunksRef.current.length > 0),
      );
      let requestBody = evaluationPayload;
      let requestConfig;

      if (hasAudio) {
        const formData = new FormData();
        Object.entries(evaluationPayload).forEach(([key, value]) => {
          formData.append(key, value);
        });

        if (audioFile) {
          formData.append("audioNote", audioFile);
        } else {
          const audioBlob = new Blob(recordedChunksRef.current, {
            type: recordedChunksRef.current[0]?.type || "audio/webm",
          });
          formData.append(
            "audioNote",
            new File([audioBlob], "evaluation-audio.webm", {
              type: audioBlob.type,
            }),
          );
        }

        requestBody = formData;
        requestConfig = {
          headers: { "Content-Type": "multipart/form-data" },
        };
      }

      await api.post("/teacher/evaluations", requestBody, requestConfig);

      setToastMessage("تم حفظ التقييم اليومي بنجاح.");
      setEvaluation(defaultEvaluation);
      cleanupRecording();
      closeModal();
      api
        .get("/teacher/students-with-evaluations")
        .then((studentsResponse) => {
          setStudents(studentsResponse.data.students || []);
        })
        .catch((error) => {
          console.error("Failed to refresh student evaluations:", error);
        });
      setTimeout(() => setToastMessage(""), 4000);
    } catch (error) {
      console.error("Failed to save evaluation:", error);
      setToastMessage("حدث خطأ أثناء حفظ التقييم. حاول مرة أخرى لاحقاً.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredStudents = students.filter((student) => {
    const searchValue = studentSearchQuery.trim().toLowerCase();
    if (!searchValue) return true;
    return `${student.firstName} ${student.lastName} ${student.email || ""}`
      .toLowerCase()
      .includes(searchValue);
  });

  const filteredSardStudents = sardStudents.filter((student) =>
    `${student.competitionCode} ${student.firstName} ${student.lastName}`
      .toLowerCase()
      .includes(sardSearch.trim().toLowerCase()),
  );
  const sardScore = Math.max(
    0,
    sardSettings.maxScore -
      sardCounts.hesitationCount * sardSettings.hesitationPenalty -
      sardCounts.alertCount * sardSettings.alertPenalty -
      sardCounts.correctionCount * sardSettings.correctionPenalty,
  );
  const selectedSardStudent = sardStudents.find(
    (student) => student._id === sardStudentId,
  );
  const stage2Questions = stageProfile?.randomQuestions || {};
  const stage2MutashabihatCount =
    getStage2MutashabihatCount(stageProfile);
  const stage2ConfiguredMaxScore =
    (stageProfile?.config?.stage2MeaningsCount || 0) *
      (stageProfile?.config?.stage2PointsPerMeaning || 0) +
    (stageProfile?.config?.stage2MutashabihatCount || 0) *
      (stageProfile?.config?.stage2PointsPerMutashabih || 0);
  const stage2MaxScore =
    (stageProfile?.config?.stage2MeaningsCount || 0) *
      (stageProfile?.config?.stage2PointsPerMeaning || 0) +
    stage2MutashabihatCount *
      (stageProfile?.config?.stage2PointsPerMutashabih || 0);
  const stage2PassScore =
    stage2ConfiguredMaxScore > 0
      ? ((stageProfile?.config?.stage2PassScore || 0) * stage2MaxScore) /
        stage2ConfiguredMaxScore
      : stageProfile?.config?.stage2PassScore || 0;
  const stage2LiveScore =
    meaningResults.reduce(
      (total, result) =>
        total +
        (result === "full"
          ? stageProfile?.config?.stage2PointsPerMeaning || 0
          : result === "half"
            ? (stageProfile?.config?.stage2PointsPerMeaning || 0) / 2
            : 0),
      0,
    ) +
    mutashabihatResults.reduce(
      (total, result) =>
        total +
        (result === "full"
          ? stageProfile?.config?.stage2PointsPerMutashabih || 0
          : result === "half"
            ? (stageProfile?.config?.stage2PointsPerMutashabih || 0) / 2
            : 0),
      0,
    );
  const stage3MaxScore =
    getStage3SectionCount(stageProfile, "meaning") *
      (stageProfile?.config?.stage3PointsPerMeaning ?? 0) +
    getStage3SectionCount(stageProfile, "mutashabih") *
      (stageProfile?.config?.stage3PointsPerMutashabih ?? 0) +
    getStage3SectionCount(stageProfile, "tafsir") *
      (stageProfile?.config?.stage3PointsPerTafsir ??
        stageProfile?.config?.stage3PointsPerQuestion ??
        0);
  const stage3ConfiguredQuestionCount =
    getStage3SectionCount(stageProfile, "meaning") +
    getStage3SectionCount(stageProfile, "mutashabih") +
    getStage3SectionCount(stageProfile, "tafsir");
  const scoreResults = (results, points) =>
    results.reduce(
      (total, result) =>
        total +
        (result === "full"
          ? points
          : result === "half"
            ? points / 2
            : 0),
      0,
    );
  const stage3LiveScore =
    scoreResults(meaningResults, stageProfile?.config?.stage3PointsPerMeaning ?? 0) +
    scoreResults(
      mutashabihatResults,
      stageProfile?.config?.stage3PointsPerMutashabih ?? 0,
    ) +
    scoreResults(
      tafsirResults,
      stageProfile?.config?.stage3PointsPerTafsir ??
        stageProfile?.config?.stage3PointsPerQuestion ??
        0,
    );
  const stage3PassScore = stageProfile?.config?.stage3PassScore || 0;
  const stage3EvaluatedQuestionCount = [
    ...meaningResults,
    ...mutashabihatResults,
    ...tafsirResults,
  ].filter((result) => result !== null && result !== undefined).length;
  const hasScoredStageAnswers =
    stageProfile?.eligibleNextStage === 2
      ? [...meaningResults, ...mutashabihatResults].some(
          (result) => result !== null && result !== undefined,
        )
      : stageProfile?.eligibleNextStage === 3
        ? [...meaningResults, ...mutashabihatResults, ...tafsirResults].some(
            (result) => result !== null && result !== undefined,
          )
        : false;
  const hasUnsavedStageDraft =
    hasScoredStageAnswers || Boolean(stageTeacherNote.trim());
  const hasSardCode = /^BDR-\d+$/i.test(sardCode.trim());
  const showStage1Form =
    !hasSardCode ||
    (!stageProfileLoading && stageProfile?.eligibleNextStage === 1);

  useEffect(() => {
    const stage = Number(stageProfile?.eligibleNextStage);
    const studentCode = stageProfile?.student?.competitionCode;
    if (
      !sardMode ||
      !studentCode ||
      studentCode !== sardCode.trim().toUpperCase() ||
      ![2, 3].includes(stage)
    ) {
      return;
    }

    const draft = {
      studentCode,
      stage,
      stageProfile: {
        randomQuestions: stageProfile.randomQuestions,
      },
      meaningResults,
      mutashabihatResults,
      tafsirResults,
      stageTeacherNote,
      ageTrack: stageProfile.ageTrack,
      savedAt: Date.now(),
    };
    if (hasScoredStageAnswers || stageTeacherNote.trim() || restoredStageDraft) {
      try {
        localStorage.setItem(
          getSardStageDraftKey(studentCode, stage),
          JSON.stringify(draft),
        );
      } catch {
        setSardError("تعذر حفظ مسودة التقييم في هذا المتصفح.");
      }
    }
  }, [
    sardMode,
    sardCode,
    stageProfile,
    meaningResults,
    mutashabihatResults,
    tafsirResults,
    stageTeacherNote,
    hasScoredStageAnswers,
    restoredStageDraft,
  ]);

  useEffect(() => {
    if (!hasUnsavedStageDraft) return undefined;
    const warnBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [hasUnsavedStageDraft]);

  const clearStageEvaluationDraft = () => {
    const stage = Number(stageProfile?.eligibleNextStage);
    const studentCode = stageProfile?.student?.competitionCode;
    if (!studentCode || ![2, 3].includes(stage)) return;
    try {
      localStorage.removeItem(getSardStageDraftKey(studentCode, stage));
    } catch {
      setSardError("تعذر مسح مسودة التقييم المحفوظة.");
      return;
    }
    setMeaningResults(
      Array(
        stage === 3
          ? stageProfile.config.stage3MeaningsCount
          : stageProfile.config.stage2MeaningsCount,
      ).fill(null),
    );
    setMutashabihatResults(
      Array(
        stage === 3
          ? stageProfile.config.stage3MutashabihatCount
          : getStage2MutashabihatCount(stageProfile),
      ).fill(null),
    );
    setTafsirResults(Array(getStage3SectionCount(stageProfile, "tafsir")).fill(null));
    setStageTeacherNote("");
    setRestoredStageDraft(false);
  };

  const updateSardCount = (field, amount) => {
    const typeByCount = {
      hesitationCount: "hesitation",
      alertCount: "alert",
      correctionCount: "correction",
    };
    setLastActionType(typeByCount[field]);
    setSardCounts((current) => ({
      ...current,
      [field]: Math.max(0, current[field] + amount),
    }));
  };

  const addSardMistake = (surahName, ayahNumber) => {
    setSardMistakes((current) => {
      if (
        current.some(
          (mistake) =>
            mistake.surahName === surahName &&
            mistake.ayahNumber === ayahNumber &&
            mistake.type === lastActionType,
        )
      ) {
        return current;
      }
      return [...current, { surahName, ayahNumber, type: lastActionType }];
    });
  };

  const resetSardEvaluationDraft = () => {
    setSardCounts({
      hesitationCount: 0,
      alertCount: 0,
      correctionCount: 0,
    });
    setSardMistakes([]);
    setSelectedSurah("");
    setSardNotes("");
    setEncouragementGrade("");
    setStoppedAtSurah("");
    setLastActionType("alert");
    setSardError("");
    setSardMessage("");
  };

  const clearSardContestant = () => {
    setSardStudentId("");
    setSardSearch("");
    setSardCode("");
    setStageProfile(null);
    resetSardEvaluationDraft();
  };

  const submitSardEvaluation = async (event) => {
    event.preventDefault();
    if (!sardStudentId) {
      setSardError("اختر متسابقاً قبل حفظ التقييم.");
      return;
    }
    setSardError("");
    setSardMessage("");
    setSardSaving(true);
    try {
      await api.post("/teacher/sard-evaluations", {
        studentId: sardStudentId,
        completionStatus: sardCompletionStatus,
        ...(sardCompletionStatus === "incomplete"
          ? {
              encouragementGrade,
              stoppedAtSurah: stoppedAtSurah || undefined,
              teacherNote: sardNotes,
            }
          : {
              ...sardCounts,
              mistakes: sardMistakes,
              notes: sardNotes,
            }),
      });
      setSardMessage(
        sardCompletionStatus === "incomplete"
          ? "تم حفظ المشاركة التشجيعية بنجاح."
          : "تم حفظ نتيجة المتسابق بنجاح.",
      );
      if (sardCode.trim()) {
        try {
          const { data } = await api.get(
            `/sard/teacher/student-stage-profile/${encodeURIComponent(
              sardCode.trim().toUpperCase(),
            )}`,
          );
          setStageProfile(data);
          setMeaningResults(
            Array(
              data.eligibleNextStage === 3
                ? data.config.stage3MeaningsCount
                : data.config.stage2MeaningsCount,
            ).fill(null),
          );
          setMutashabihatResults(
            Array(
              data.eligibleNextStage === 3
                ? data.config.stage3MutashabihatCount
                : getStage2MutashabihatCount(data),
            ).fill(null),
          );
          setTafsirResults(
            Array(getStage3SectionCount(data, "tafsir")).fill(null),
          );
        } catch (refreshError) {
          setSardError(
            getApiErrorMessage(
              refreshError,
              "تم الحفظ، لكن تعذر تحديث حالة تأهل المتسابق.",
            ),
          );
        }
      }
      setSardCounts({
        hesitationCount: 0,
        alertCount: 0,
        correctionCount: 0,
      });
      setSardMistakes([]);
      setSelectedSurah("");
      setSardNotes("");
      setEncouragementGrade("");
      setStoppedAtSurah("");
      setLastActionType("alert");
    } catch (error) {
      setSardError(
        getApiErrorMessage(error, "تعذر حفظ تقييم السرد. حاول مرة أخرى."),
      );
    } finally {
      setSardSaving(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full min-w-0 bg-slate-50 text-slate-900 font-cairo"
      dir="rtl"
    >
      <Navbar role={user?.role} />
      <div className="w-full max-w-full mx-auto px-4 py-6">
        <header className="mb-8 rounded-3xl bg-white p-6 md:p-8 shadow-sm border border-slate-200 overflow-hidden">
          {!sardMode && <AnnouncementsBanner />}
          <div className="mt-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h1 className="text-3xl font-semibold text-slate-900">
                  {sardMode ? "تقييم السرد القرآني" : "لوحة تحكم المعلم"}
                </h1>
                <p className="mt-2 text-slate-600">
                  {sardMode
                    ? "تقييم مباشر وخالٍ من المشتتات لمتسابقي جزء عمّ."
                    : "تحكم في مهام الطلاب وسجل تقييماتهم وراقب تقدمهم بسهولة."}
                </p>
              </div>
              {user && (
                <div className="rounded-3xl bg-quran-100 px-5 py-4 text-right text-sm text-quran-900">
                  <p className="font-semibold">المعلم الحالي</p>
                  <p>{`${user.firstName} ${user.lastName}`}</p>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSardMode((current) => !current)}
                className="rounded-2xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-800"
              >
                {sardMode ? "العودة إلى لوحة المعلم" : "تقييم السرد القرآني"}
              </button>
            </div>
            {!sardMode && <div className="mt-6 rounded-3xl bg-white p-6 shadow-sm border border-slate-200">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-slate-500">الشكاوى والاقتراحات</p>
                  <h3 className="mt-2 text-2xl font-semibold text-slate-900">
                    إدارة طلبات الشكاوى والاقتراحات
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">
                    افتح نافذة لتقديم طلب جديد أو عرض تذاكرك السابقة.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setComplaintsModalOpen(true)}
                  className="inline-flex items-center justify-center rounded-3xl bg-quran-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-quran-800"
                >
                  الشكاوى والاقتراحات
                </button>
              </div>
            </div>}
          </div>
        </header>

        {sardMode ? (
          <form onSubmit={submitSardEvaluation} className="mx-auto max-w-6xl space-y-6">
            {sardError && <p role="alert" className="rounded-2xl bg-rose-50 p-4 font-semibold text-rose-800">{sardError}</p>}
            {sardMessage && <p role="status" className="rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-800">{sardMessage}</p>}
            {hasUnsavedStageDraft && (
              <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-950">
                توجد تغييرات غير معتمدة؛ تُحفظ المسودة تلقائياً على هذا الجهاز.
              </p>
            )}
            {restoredStageDraft && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950">
                <span>تم استعادة مسودة التقييم غير المعتمدة</span>
                <button
                  type="button"
                  onClick={clearStageEvaluationDraft}
                  className="rounded-lg border border-amber-700 bg-white px-3 py-2 text-xs font-extrabold text-amber-900"
                >
                  مسح المسودة
                </button>
              </div>
            )}

            <section
              hidden={!showStage1Form}
              className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-7"
            >
              <p className="mb-3 text-sm font-bold text-slate-600">نوع التقييم</p>
              <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="نوع تقييم السرد">
                {[
                  ["completed", "أتمّ سرد الجزء كاملاً"],
                  ["incomplete", "مشاركة تشجيعية (لم يُتمّ الجزء)"],
                ].map(([status, label]) => (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={sardCompletionStatus === status}
                    onClick={() => {
                      setSardCompletionStatus(status);
                      setSardError("");
                    }}
                    className={`rounded-2xl border px-4 py-4 text-sm font-extrabold transition ${
                      sardCompletionStatus === status
                        ? "border-emerald-700 bg-emerald-700 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="grid gap-4 md:grid-cols-3">
                <label className="space-y-2 text-sm font-bold text-slate-700">
                  كود المسابقة
                  <input
                    type="search"
                    value={sardCode}
                    onChange={(event) => setSardCode(event.target.value)}
                    placeholder="BDR-413"
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-normal"
                    dir="ltr"
                  />
                </label>
                <label className="space-y-2 text-sm font-bold text-slate-700">
                  البحث بكود المسابقة أو اسم الطالب
                  <input
                    type="search"
                    value={sardSearch}
                    onChange={(event) => setSardSearch(event.target.value)}
                    placeholder="مثال: BDR-105 أو اسم المتسابق"
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 text-base font-normal"
                  />
                </label>
                <label className="space-y-2 text-sm font-bold text-slate-700">
                  المتسابق المسجل في المسابقة
                  <select
                    required
                    value={sardStudentId}
                    onChange={(event) => {
                      if (event.target.value !== sardStudentId) {
                        resetSardEvaluationDraft();
                      }
                      setSardStudentId(event.target.value);
                      setSardCode(
                        sardStudents.find(
                          (student) => student._id === event.target.value,
                        )?.competitionCode || "",
                      );
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base"
                  >
                    <option value="">اختر المتسابق</option>
                    {filteredSardStudents.map((student) => (
                      <option key={student._id} value={student._id}>
                        {student.competitionCode} — {student.firstName} {student.lastName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {selectedSardStudent && (
                <div className="mt-5 flex flex-col gap-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-bold text-emerald-900">
                      المتسابق قيد التقييم حالياً:
                    </p>
                    <p className="mt-1 text-lg font-extrabold text-slate-950">
                      <span className="ml-2 text-emerald-800">
                        {selectedSardStudent.competitionCode}
                      </span>
                      {selectedSardStudent.firstName} {selectedSardStudent.lastName}
                    </p>
                    {selectedSardStudent.assignedCommittee && (
                      <p className="mt-1 text-sm text-slate-600">
                        اللجنة: {selectedSardStudent.assignedCommittee}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={clearSardContestant}
                    className="shrink-0 rounded-xl border border-emerald-800 bg-white px-4 py-3 text-sm font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    تغيير المتسابق / مسح
                  </button>
                </div>
              )}
              {sardLoading && <p className="mt-3 text-sm text-slate-500">جارٍ تحميل بيانات المسابقة...</p>}
              {stageProfileLoading && (
                <p role="status" className="mt-3 text-sm font-bold text-sky-800">
                  جارٍ تحميل مرحلة المتسابق...
                </p>
              )}
              {!sardLoading && sardStudents.length === 0 && (
                <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">لا يوجد متسابقون مسجلون في المسابقة حتى الآن.</p>
              )}
            </section>

            {stageProfile && (
              <section className="rounded-3xl border-2 border-emerald-200 bg-emerald-50 p-5 shadow-sm sm:p-7">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-bold text-emerald-800">حالة مراحل المتسابق</p>
                    <h2 className="mt-1 text-xl font-black text-slate-950">
                      {stageProfile.student.competitionCode} —{" "}
                      {stageProfile.student.firstName} {stageProfile.student.lastName}
                    </h2>
                  </div>
                  <span className="rounded-full bg-white px-4 py-2 text-sm font-extrabold text-emerald-900">
                    {stageProfile.eligibleNextStage === "completed"
                      ? "اكتملت المراحل"
                      : stageProfile.eligibleNextStage === "eliminated"
                        ? "لم يتأهل للمرحلة التالية"
                        : `التقييم التالي: المرحلة ${stageProfile.eligibleNextStage}`}
                  </span>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  {[
                    ["المرحلة الأولى - السرد", stageProfile.stageProgress.stage1],
                    ["المرحلة الثانية - المعاني", stageProfile.stageProgress.stage2],
                    ["المرحلة الثالثة - التفسير", stageProfile.stageProgress.stage3],
                  ].map(([label, result]) => (
                    <div key={label} className="rounded-xl bg-white p-3 text-sm">
                      <p className="font-bold">{label}</p>
                      <p className="mt-1 text-slate-600">
                        {!result.evaluated
                          ? "قيد الانتظار"
                          : result.passed
                            ? "مؤهل"
                            : "لم يتأهل"}
                        {result.finalScore !== null &&
                          result.finalScore !== undefined &&
                          ` — ${result.finalScore} / ${result.maxScore}`}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {stageProfile?.eligibleNextStage === "eliminated" && (
              <p role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 font-bold text-amber-950">
                لم يحقق المتسابق حد التأهل ({stageProfile.stage1?.passed
                  ? stageProfile.config.stage2PassScore
                  : stageProfile.config.stage1PassScore}) لدخول المرحلة التالية.
              </p>
            )}
            {stageProfile?.eligibleNextStage === "completed" && (
              <p role="status" className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 font-bold text-emerald-950">
                أتمّ المتسابق جميع المراحل المفعّلة في المسابقة.
              </p>
            )}

            {stageProfile?.eligibleNextStage === 2 && (
              <section className="space-y-5 rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4">
                  <div>
                    <p className="text-sm font-extrabold text-emerald-950">
                      {stageProfile.isUnder10
                        ? "براعم - النبأ والنازعات"
                        : "ناشئة - جزء عمّ كامل"}
                    </p>
                    <p className="mt-1 text-xs text-emerald-800">
                      {stageProfile.syllabusLabel}
                      {stageProfile.age !== null && ` — العمر: ${stageProfile.age}`}
                    </p>
                  </div>
                  <label className="min-w-60 text-sm font-bold text-emerald-950">
                    تغيير المسار العمري
                    <select
                      aria-label="المسار العمري للمرحلة الثانية"
                      value={stageProfile.ageTrack}
                      onChange={(event) =>
                        refreshStageQuestions(event.target.value)
                      }
                      className="mt-1 w-full rounded-xl border border-emerald-300 bg-white px-3 py-2"
                    >
                      {Object.entries(ageTrackLabels).map(([track, label]) => (
                        <option key={track} value={track}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-black text-slate-900">
                      {stageProfile.isUnder10
                        ? "المرحلة الثانية: معاني الكلمات"
                        : "المرحلة الثانية: معاني الكلمات والمتشابهات"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      أظهر الإجابة للمعلم فقط، ثم سجّل نتيجة الأداء الشفهي.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => refreshStageQuestions()}
                    className="min-h-11 rounded-xl border border-emerald-700 px-4 py-2 font-bold text-emerald-900"
                  >
                    تغيير الأسئلة العشوائية
                  </button>
                </div>
                {stage2Questions.meaning?.length !==
                  stageProfile.config.stage2MeaningsCount ||
                stage2Questions.mutashabih?.length !==
                  stage2MutashabihatCount ? (
                  <p role="alert" className="rounded-xl bg-amber-50 p-4 font-bold text-amber-900">
                    بنك الأسئلة لا يحتوي على العدد المطلوب لهذه المرحلة؛ يرجى إبلاغ الإدارة.
                  </p>
                ) : (
                  <>
                    <div className="space-y-3">
                      <h3 className="text-lg font-extrabold">معاني الكلمات</h3>
                      {stage2Questions.meaning.map((question, index) => (
                        <article key={question._id} className="rounded-2xl border border-slate-200 p-4">
                          <p className="text-lg font-bold">{index + 1}. {question.surah || question.surahName ? `${question.surah || question.surahName} — ` : ""}{question.questionText}</p>
                          <p className="mt-3 rounded-xl bg-emerald-50 p-3 font-extrabold text-emerald-900">
                            الإجابة النموذجية: {question.correctAnswer}
                          </p>
                          {question.options?.length > 0 && (
                            <p className="mt-2 text-sm text-slate-600">
                              الخيارات: {question.options.join(" — ")}
                            </p>
                          )}
                          <div className="mt-3 grid gap-2 sm:grid-cols-3">
                            {[
                              ["full", "✓ صحيح (Full Score)", "emerald"],
                              ["half", "½ نصف (Half Score)", "amber"],
                              ["zero", "✗ خطأ (Zero)", "rose"],
                            ].map(([value, label]) => (
                              <button
                                key={value}
                                type="button"
                                aria-pressed={meaningResults[index] === value}
                                onClick={() =>
                                  setMeaningResults((current) =>
                                    current.map((result, itemIndex) =>
                                      itemIndex === index ? value : result,
                                    ),
                                  )
                                }
                                className={`min-h-14 rounded-xl text-lg font-black ${
                                  meaningResults[index] === value
                                    ? value === "full"
                                      ? "bg-emerald-700 text-white"
                                      : value === "half"
                                        ? "bg-amber-500 text-white"
                                        : "bg-rose-700 text-white"
                                    : "border border-slate-300 bg-white"
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            disabled={Boolean(redrawingQuestion)}
                            onClick={() => redrawStageQuestion("meaning", index)}
                            className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold disabled:opacity-50"
                          >
                            {redrawingQuestion === `meaning-${index}` ? "جارٍ التغيير..." : "إعادة سحب هذا السؤال"}
                          </button>
                        </article>
                      ))}
                    </div>
                    <div className="space-y-3">
                      {stage2MutashabihatCount > 0 && (
                        <h3 className="text-lg font-extrabold">المتشابهات</h3>
                      )}
                      {stage2Questions.mutashabih.map((question, index) => (
                        <article key={question._id} className="rounded-2xl border border-slate-200 p-4">
                          <p className="text-lg font-bold">{index + 1}. {question.questionText}</p>
                          <p className="mt-3 rounded-xl bg-emerald-50 p-3 font-extrabold text-emerald-900">
                            الإجابة / الإكمال: {question.correctAnswer}
                          </p>
                          <div className="mt-3 grid gap-2 sm:grid-cols-3">
                            {[
                              ["full", "✓ صحيح (Full Score)", "emerald"],
                              ["half", "½ نصف (Half Score)", "amber"],
                              ["zero", "✗ خطأ (Zero)", "rose"],
                            ].map(([value, label]) => (
                              <button
                                key={value}
                                type="button"
                                aria-pressed={mutashabihatResults[index] === value}
                                onClick={() =>
                                  setMutashabihatResults((current) =>
                                    current.map((result, itemIndex) =>
                                      itemIndex === index ? value : result,
                                    ),
                                  )
                                }
                                className={`min-h-14 rounded-xl px-2 text-sm font-extrabold ${
                                  mutashabihatResults[index] === value
                                    ? value === "full"
                                      ? "bg-emerald-700 text-white"
                                      : value === "half"
                                        ? "bg-amber-500 text-white"
                                        : "bg-rose-700 text-white"
                                    : "border border-slate-300 bg-white"
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            disabled={Boolean(redrawingQuestion)}
                            onClick={() => redrawStageQuestion("mutashabih", index)}
                            className="mt-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold disabled:opacity-50"
                          >
                            {redrawingQuestion === `mutashabih-${index}` ? "جارٍ التغيير..." : "إعادة سحب هذا السؤال"}
                          </button>
                        </article>
                      ))}
                    </div>
                    <p className="rounded-2xl bg-slate-900 p-4 text-center text-2xl font-black text-white" aria-live="polite">
                      الدرجة المحسوبة تلقائياً: {stage2LiveScore} / {stage2MaxScore}
                    </p>
                    <p
                      role="status"
                      className={`rounded-xl p-3 text-center font-extrabold ${
                        stage2LiveScore >= stage2PassScore
                          ? "bg-emerald-50 text-emerald-900"
                          : "bg-rose-50 text-rose-900"
                      }`}
                    >
                      {stage2LiveScore >= stage2PassScore
                        ? `مؤهل مبدئياً — حد النجاح ${stage2PassScore}`
                        : `غير مؤهل حالياً — حد النجاح ${stage2PassScore}`}
                    </p>
                    <label className="block space-y-2 text-sm font-bold">
                      ملاحظة المعلم (اختياري)
                      <textarea
                        rows="3"
                        value={stageTeacherNote}
                        onChange={(event) => setStageTeacherNote(event.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-4 py-3 font-normal"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={
                        sardSaving ||
                        meaningResults.some((result) => result === null) ||
                        mutashabihatResults.some((result) => result === null) ||
                        stage2Questions.meaning?.length !==
                          stageProfile.config.stage2MeaningsCount ||
                        stage2Questions.mutashabih?.length !==
                          stage2MutashabihatCount
                      }
                      onClick={() => submitStageEvaluation()}
                      className="min-h-14 w-full rounded-2xl bg-emerald-800 px-5 py-4 text-lg font-black text-white disabled:opacity-50"
                    >
                      {sardSaving ? "جارٍ اعتماد النتيجة..." : "اعتماد نتيجة المرحلة الثانية"}
                    </button>
                  </>
                )}
              </section>
            )}

            {stageProfile?.eligibleNextStage === 3 && (
              <section className="space-y-5 rounded-3xl border border-sky-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="text-2xl font-black text-slate-900">
                    المرحلة الثالثة: الاختبار الشامل
                  </h2>
                  <label className="min-w-64 space-y-1 text-sm font-bold">
                    المسار العمري — {stageProfile.age ?? "العمر غير محدد"}
                    <select
                      aria-label="المسار العمري للمرحلة الثالثة"
                      value={stageProfile.ageTrack}
                      onChange={(event) => {
                        if (
                          hasScoredStageAnswers &&
                          !window.confirm(
                            "سيؤدي تغيير المسار إلى سحب أسئلة جديدة ومسح التقييم الحالي. هل تريد المتابعة؟",
                          )
                        ) {
                          return;
                        }
                        refreshStageQuestions(event.target.value);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5"
                    >
                      {Object.entries(ageTrackLabels).map(([track, label]) => (
                        <option key={track} value={track}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={() => refreshStageQuestions()}
                    className="min-h-11 rounded-xl border border-sky-700 px-4 py-2 font-bold text-sky-900"
                  >
                    تغيير الأسئلة العشوائية
                  </button>
                </div>
                {[
                  ["meaning", "stage3MeaningsCount"],
                  ["mutashabih", "stage3MutashabihatCount"],
                  ["tafsir", "stage3TafsirCount"],
                ].some(
                  ([category]) =>
                    (stageProfile.randomQuestions[category] || []).length !==
                    getStage3SectionCount(stageProfile, category),
                ) ? (
                  <p role="alert" className="rounded-xl bg-amber-50 p-4 font-bold text-amber-900">
                    بنك الأسئلة لا يحتوي على العدد المطلوب للمسار العمري المحدد. يرجى إبلاغ الإدارة.
                  </p>
                ) : (
                  <>
                    <StageQuestionsSection
                      title="معاني الكلمات"
                      category="meaning"
                      questions={stageProfile.randomQuestions.meaning || []}
                      results={meaningResults}
                      score={scoreResults(
                        meaningResults,
                        stageProfile.config.stage3PointsPerMeaning,
                      )}
                      maxScore={
                        stageProfile.config.stage3MeaningsCount *
                        stageProfile.config.stage3PointsPerMeaning
                      }
                      onSelect={(index, value) =>
                        setMeaningResults((current) =>
                          current.map((result, itemIndex) =>
                            itemIndex === index ? value : result,
                          ),
                        )
                      }
                      onRedraw={redrawStageQuestion}
                      redrawingQuestion={redrawingQuestion}
                    />
                    <StageQuestionsSection
                      title="المتشابهات"
                      category="mutashabih"
                      questions={stageProfile.randomQuestions.mutashabih || []}
                      results={mutashabihatResults}
                      score={scoreResults(
                        mutashabihatResults,
                        stageProfile.config.stage3PointsPerMutashabih,
                      )}
                      maxScore={
                        stageProfile.config.stage3MutashabihatCount *
                        stageProfile.config.stage3PointsPerMutashabih
                      }
                      onSelect={(index, value) =>
                        setMutashabihatResults((current) =>
                          current.map((result, itemIndex) =>
                            itemIndex === index ? value : result,
                          ),
                        )
                      }
                      onRedraw={redrawStageQuestion}
                      redrawingQuestion={redrawingQuestion}
                    />
                    <StageQuestionsSection
                      title="التفسير"
                      category="tafsir"
                      questions={stageProfile.randomQuestions.tafsir || []}
                      results={tafsirResults}
                      score={scoreResults(
                        tafsirResults,
                        stageProfile.config.stage3PointsPerTafsir ??
                          stageProfile.config.stage3PointsPerQuestion ??
                          0,
                      )}
                      maxScore={
                        stageProfile.config.stage3TafsirCount *
                        (stageProfile.config.stage3PointsPerTafsir ??
                          stageProfile.config.stage3PointsPerQuestion ??
                          0)
                      }
                      onSelect={(index, value) =>
                        setTafsirResults((current) =>
                          current.map((result, itemIndex) =>
                            itemIndex === index ? value : result,
                          ),
                        )
                      }
                      onRedraw={redrawStageQuestion}
                      redrawingQuestion={redrawingQuestion}
                    />
                    <p className="rounded-2xl bg-slate-900 p-4 text-center text-2xl font-black text-white" aria-live="polite">
                        مجموع الدرجة الحية: {stage3LiveScore} / {stage3MaxScore}
                    </p>
                      <p
                        role="status"
                        className={`rounded-xl p-3 text-center font-extrabold ${
                          stage3LiveScore >= stage3PassScore
                            ? "bg-emerald-50 text-emerald-900"
                            : "bg-rose-50 text-rose-900"
                        }`}
                      >
                        {stage3LiveScore >= stage3PassScore
                          ? `مؤهل مبدئياً — حد النجاح ${stage3PassScore}`
                          : `غير مؤهل حالياً — حد النجاح ${stage3PassScore}`}
                      </p>
                    <label className="block space-y-2 text-sm font-bold">
                      ملاحظة المعلم (اختياري)
                      <textarea
                        rows="3"
                        value={stageTeacherNote}
                        onChange={(event) => setStageTeacherNote(event.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-4 py-3 font-normal"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={
                        sardSaving ||
                        meaningResults.some((result) => result === null) ||
                        mutashabihatResults.some((result) => result === null) ||
                        tafsirResults.some((result) => result === null) ||
                        ["meaning", "mutashabih", "tafsir"].some(
                          (category) =>
                            (stageProfile.randomQuestions[category] || []).length !==
                            getStage3SectionCount(stageProfile, category),
                        )
                      }
                      onClick={() => submitStageEvaluation()}
                      className="min-h-14 w-full rounded-2xl bg-sky-800 px-5 py-4 text-lg font-black text-white disabled:opacity-50"
                    >
                      {sardSaving ? "جارٍ اعتماد النتيجة..." : "اعتماد نتيجة المرحلة الثالثة"}
                    </button>
                  </>
                )}
              </section>
            )}

            {showStage3Confirmation && stageProfile?.eligibleNextStage === 3 && (
              <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 p-4">
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="stage3-confirmation-title"
                  className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
                  dir="rtl"
                >
                  <h2 id="stage3-confirmation-title" className="text-xl font-black">
                    تأكيد اعتماد نتيجة المرحلة الثالثة
                  </h2>
                  <p className="text-sm text-slate-700">
                    الأسئلة المقيّمة: {stage3EvaluatedQuestionCount} / {stage3ConfiguredQuestionCount}
                  </p>
                  <p className="text-lg font-extrabold">
                    الدرجة: {stage3LiveScore} / {stage3MaxScore}
                  </p>
                  <p className={`rounded-lg p-3 font-bold ${stage3LiveScore >= stage3PassScore ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"}`}>
                    {stage3LiveScore >= stage3PassScore ? "حالة التأهل: ناجح" : "حالة التأهل: غير ناجح"}
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowStage3Confirmation(false)}
                      className="rounded-lg border border-slate-300 px-4 py-2 font-bold"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      disabled={sardSaving}
                      onClick={() => submitStageEvaluation(true)}
                      className="rounded-lg bg-sky-800 px-4 py-2 font-bold text-white disabled:opacity-50"
                    >
                      تأكيد الاعتماد
                    </button>
                  </div>
                </section>
              </div>
            )}

            {stageProfile?.eligibleNextStage === 1 && (
              <p role="status" className="rounded-xl bg-sky-50 p-4 text-sm font-bold text-sky-900">
                المتسابق مؤهل لتقييم المرحلة الأولى. نموذج السرد الأصلي أدناه.
              </p>
            )}

            {sardCompletionStatus === "incomplete" && showStage1Form && (
              <section className="space-y-5 rounded-3xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm sm:p-7">
                <div>
                  <h2 className="text-xl font-extrabold text-amber-950">تقدير المشاركة</h2>
                  <p className="mt-1 text-sm text-amber-900">كل محاولة مباركة، والاستمرار طريق الإتقان.</p>
                </div>
                <label className="block space-y-2 text-sm font-bold text-slate-700">
                  التقدير التشجيعي
                  <select
                    required
                    value={encouragementGrade}
                    onChange={(event) => setEncouragementGrade(event.target.value)}
                    className="w-full rounded-xl border border-amber-200 bg-white px-4 py-3 text-base"
                  >
                    <option value="">اختر التقدير</option>
                    {["ممتاز", "جيد جداً", "جيد", "مقبول"].map((grade) => (
                      <option key={grade} value={grade}>{grade}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-2 text-sm font-bold text-slate-700">
                  السورة التي توقف عندها (اختياري)
                  <select
                    value={stoppedAtSurah}
                    onChange={(event) => setStoppedAtSurah(event.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base"
                  >
                    <option value="">لم تُحدد</option>
                    {juzAmmaSurahs.map((surah) => (
                      <option key={surah.surahName} value={surah.surahName}>{surah.surahName}</option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-2 text-sm font-bold text-slate-700">
                  رسالة تشجيعية (اختياري)
                  <textarea
                    value={sardNotes}
                    onChange={(event) => setSardNotes(event.target.value)}
                    rows="3"
                    maxLength="2000"
                    className="w-full rounded-xl border border-slate-300 px-4 py-3 font-normal"
                  />
                </label>
                <button type="submit" disabled={sardSaving || !sardStudentId} className="w-full rounded-2xl bg-amber-700 px-6 py-4 text-lg font-extrabold text-white shadow-sm hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50">
                  {sardSaving ? "جارٍ الحفظ..." : "حفظ المشاركة التشجيعية"}
                </button>
              </section>
            )}

            {sardCompletionStatus === "completed" && showStage1Form && (
              <>
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-5 text-center">
                <p className="text-sm font-bold text-slate-500">الدرجة الحية</p>
                <p className="mt-1 text-5xl font-black text-emerald-800" aria-live="polite">
                  {sardScore} <span className="text-2xl text-slate-400">/ {sardSettings.maxScore}</span>
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  {
                    field: "hesitationCount",
                    label: "تردد ذاتي",
                    penalty: sardSettings.hesitationPenalty,
                    color: "border-amber-300 bg-amber-50 text-amber-950",
                  },
                  {
                    field: "alertCount",
                    label: "تنبيه المعلم",
                    penalty: sardSettings.alertPenalty,
                    color: "border-orange-300 bg-orange-50 text-orange-950",
                  },
                  {
                    field: "correctionCount",
                    label: "فتح / تصحيح المعلم",
                    penalty: sardSettings.correctionPenalty,
                    color: "border-rose-300 bg-rose-50 text-rose-950",
                  },
                ].map((counter) => (
                  <article key={counter.field} className={`rounded-2xl border p-5 text-center ${counter.color}`}>
                    <h2 className="font-extrabold">{counter.label}</h2>
                    <p className="mt-1 text-sm font-bold">-{counter.penalty} درجة</p>
                    <p className="my-4 text-4xl font-black">{sardCounts[counter.field]}</p>
                    <div className="flex justify-center gap-3">
                      <button type="button" onClick={() => updateSardCount(counter.field, -1)} aria-label={`تراجع عن ${counter.label}`} className="h-12 w-14 rounded-xl border border-current bg-white text-2xl font-black">−1</button>
                      <button type="button" onClick={() => updateSardCount(counter.field, 1)} aria-label={`إضافة ${counter.label}`} className="h-12 w-14 rounded-xl bg-white text-2xl font-black shadow-sm">+1</button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <h2 className="text-xl font-extrabold text-slate-900">تحديد مواضع المراجعة — جزء عمّ</h2>
              <p className="mt-1 text-sm text-slate-500">اختر السورة ثم الآية، أو أضف السورة كاملة.</p>
              <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="نوع موضع التقييم">
                <span className="ml-1 text-sm font-bold text-slate-600">التصنيف النشط:</span>
                {[
                  {
                    type: "hesitation",
                    label: "🟡 تردد ذاتي",
                    activeClass: "border-amber-500 bg-amber-100 text-amber-950",
                  },
                  {
                    type: "alert",
                    label: "🟠 تنبيه المعلم",
                    activeClass: "border-orange-500 bg-orange-100 text-orange-950",
                  },
                  {
                    type: "correction",
                    label: "🔴 فتح المعلم",
                    activeClass: "border-rose-500 bg-rose-100 text-rose-950",
                  },
                ].map((category) => (
                  <button
                    key={category.type}
                    type="button"
                    aria-pressed={lastActionType === category.type}
                    onClick={() => setLastActionType(category.type)}
                    className={`rounded-full border px-3 py-2 text-sm font-bold ${
                      lastActionType === category.type
                        ? category.activeClass
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {category.label}
                  </button>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {juzAmmaSurahs.map((surah) => (
                  <button
                    key={surah.surahName}
                    type="button"
                    aria-expanded={selectedSurah === surah.surahName}
                    onClick={() => setSelectedSurah((current) => current === surah.surahName ? "" : surah.surahName)}
                    className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
                      selectedSurah === surah.surahName
                        ? "border-emerald-800 bg-emerald-800 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-400"
                    }`}
                  >
                    {surah.surahName}
                  </button>
                ))}
              </div>
              {selectedSurah && (
                <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-bold">سورة {selectedSurah} — اختر الآيات</h3>
                    <button
                      type="button"
                      onClick={() => addSardMistake(selectedSurah, null)}
                      className="rounded-xl border border-emerald-700 bg-white px-4 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50"
                    >
                      السورة كاملة
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 md:grid-cols-10">
                    {Array.from(
                      { length: juzAmmaSurahs.find((surah) => surah.surahName === selectedSurah).ayahCount },
                      (_, index) => index + 1,
                    ).map((ayahNumber) => (
                      <button
                        key={ayahNumber}
                        type="button"
                        onClick={() => addSardMistake(selectedSurah, ayahNumber)}
                        className="min-h-11 rounded-xl border border-slate-200 bg-white font-bold text-slate-800 hover:border-emerald-500 hover:bg-emerald-50"
                      >
                        {ayahNumber}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-5 flex flex-wrap gap-2" aria-live="polite">
                {sardMistakes.map((mistake, index) => (
                  <span
                    key={`${mistake.surahName}-${mistake.ayahNumber}-${mistake.type}-${index}`}
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-bold ${getSardMistakePresentation(mistake).className}`}
                  >
                    {getSardMistakePresentation(mistake).text}
                    <button type="button" onClick={() => setSardMistakes((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label="حذف موضع المراجعة" className="text-lg leading-none">×</button>
                  </span>
                ))}
                {!sardMistakes.length && <span className="text-sm text-slate-500">لم تتم إضافة مواضع مراجعة.</span>}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <label className="block space-y-2 text-sm font-bold text-slate-700">
                ملاحظات (اختياري)
                <textarea value={sardNotes} onChange={(event) => setSardNotes(event.target.value)} rows="3" maxLength="2000" className="w-full rounded-xl border border-slate-300 px-4 py-3 font-normal" />
              </label>
              <button type="submit" disabled={sardSaving || !sardStudentId} className="mt-5 w-full rounded-2xl bg-emerald-800 px-6 py-4 text-lg font-extrabold text-white shadow-sm hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50">
                {sardSaving ? "جارٍ الحفظ..." : "حفظ نتيجة التقييم"}
              </button>
            </section>
              </>
            )}
          </form>
        ) : loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-14 w-14 border-4 border-quran-600 border-t-transparent"></div>
          </div>
        ) : (
          <>
            {toastMessage && (
              <div className="fixed left-1/2 top-6 z-50 w-full max-w-md -translate-x-1/2 rounded-3xl bg-emerald-600 px-5 py-4 text-sm font-semibold text-white shadow-xl">
                {toastMessage}
              </div>
            )}
            <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">
                    قائمة طلاب الأكاديمية
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {filteredStudents.length} من {students.length} طالب
                  </p>
                </div>
                <input
                  type="search"
                  value={studentSearchQuery}
                  onChange={(event) =>
                    setStudentSearchQuery(event.target.value)
                  }
                  placeholder="ابحث عن طالب بالاسم أو البريد..."
                  className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm sm:max-w-sm"
                />
              </div>
              {filteredStudents.length === 0 ? (
                <p className="rounded-2xl bg-slate-50 p-8 text-center text-sm text-slate-500">
                  {students.length
                    ? "لا يوجد طلاب مطابقون للبحث."
                    : "لا يوجد طلاب مسجلون في الأكاديمية."}
                </p>
              ) : (
                <ul className="space-y-3">
                  {filteredStudents.map((student) => (
                    <li
                      key={student._id}
                      className="flex flex-col gap-4 rounded-2xl border border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">
                          {student.firstName} {student.lastName}
                        </p>
                        <p className="text-sm text-slate-500">
                          {student.email || "لا يوجد بريد إلكتروني"}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                          <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800">
                            النقاط: {student.points || 0}
                          </span>
                          <span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-800">
                            السلسلة: {student.evaluationStreak?.count || 0}
                          </span>
                          <span className="rounded-full bg-sky-50 px-3 py-1.5 text-sky-800">
                            الأوسمة: {student.badges?.length || 0}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openEvaluationModal(student)}
                          className="rounded-xl bg-quran-600 px-4 py-2 text-sm font-semibold text-white hover:bg-quran-700"
                        >
                          إضافة تقييم يومي
                        </button>
                        <button
                          type="button"
                          onClick={() => openHistoryModal(student)}
                          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          سجل التقييمات
                        </button>
                        <button
                          type="button"
                          onClick={() => openBadgeModal(student)}
                          className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
                        >
                          منح وسام
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}

        {statusMessage && (
          <div className="mt-6 rounded-3xl bg-emerald-100 px-6 py-4 text-slate-800 shadow-sm">
            {statusMessage}
          </div>
        )}
      </div>

      {modalOpen && selectedStudent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 bg-quran-600 px-6 py-5 text-white">
              <div>
                <p className="text-sm">إضافة تقييم يومي</p>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-semibold">
                    {selectedStudent.firstName} {selectedStudent.lastName}
                  </h3>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold ${
                      getVideoStatusBadge(
                        studentLessonProgress[selectedStudent._id] || {},
                      ).className
                    }`}
                  >
                    {
                      getVideoStatusBadge(
                        studentLessonProgress[selectedStudent._id] || {},
                      ).label
                    }
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-full bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20"
              >
                إغلاق
              </button>
            </div>
            <form className="space-y-6 p-6" onSubmit={handleEvaluationSubmit}>
              <div className="grid gap-4 lg:grid-cols-2">
                <label className="block text-sm text-slate-700">
                  حالة الحضور
                  <select
                    value={evaluation.attendanceStatus}
                    onChange={(e) =>
                      handleEvaluationChange("attendanceStatus", e.target.value)
                    }
                    className="mt-2 w-full sm:w-auto rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm"
                  >
                    {attendanceOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-sm text-red-600">
                    * ملاحظة: تسجيل الطالب قد يستغرق حتى 20 دقيقة من تحديثه.
                  </p>
                </label>
              </div>

              {isAttendanceLocked && (
                <div className="rounded-3xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  تم قفل باقي حقول التقييم لأن الطالب في حالة غياب. يمكنك حفظ
                  الحالة أو العودة إلى "حاضر" لتعديل التقييم.
                </div>
              )}

              <fieldset disabled={isAttendanceLocked} className="space-y-6">
                <div className="grid gap-4 lg:grid-cols-2">
                  <label className="block text-sm text-slate-700">
                    التقييم العام
                    <select
                      value={evaluation.grade}
                      onChange={(e) =>
                        handleEvaluationChange("grade", e.target.value)
                      }
                      className={evaluationFieldClass}
                    >
                      {gradeOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <label className="block text-sm text-slate-700">
                    سورة من
                    <input
                      value={evaluation.memorizationFrom}
                      onChange={(e) =>
                        handleEvaluationChange(
                          "memorizationFrom",
                          e.target.value,
                        )
                      }
                      className={evaluationFieldClass}
                      placeholder="مثال: الفاتحة"
                    />
                  </label>
                  <label className="block text-sm text-slate-700">
                    سورة إلى
                    <input
                      value={evaluation.memorizationTo}
                      onChange={(e) =>
                        handleEvaluationChange("memorizationTo", e.target.value)
                      }
                      className={evaluationFieldClass}
                      placeholder="مثال: البقرة"
                    />
                  </label>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <label className="block text-sm text-slate-700">
                    مراجعة من
                    <input
                      value={evaluation.revisionFrom}
                      onChange={(e) =>
                        handleEvaluationChange("revisionFrom", e.target.value)
                      }
                      className={evaluationFieldClass}
                      placeholder="مثال: آل عمران"
                    />
                  </label>
                  <label className="block text-sm text-slate-700">
                    مراجعة إلى
                    <input
                      value={evaluation.revisionTo}
                      onChange={(e) =>
                        handleEvaluationChange("revisionTo", e.target.value)
                      }
                      className={evaluationFieldClass}
                      placeholder="مثال: الناس"
                    />
                  </label>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <label className="block text-sm text-slate-700">
                    عدد الأخطاء
                    <input
                      type="number"
                      min={0}
                      value={evaluation.mistakes}
                      onChange={(e) =>
                        handleEvaluationChange(
                          "mistakes",
                          Number(e.target.value),
                        )
                      }
                      className={evaluationFieldClass}
                    />
                  </label>
                  <label className="block text-sm text-slate-700">
                    عدد إجابات أسئلة الفيديو الصحيحة (من 10)
                    <input
                      type="number"
                      min="0"
                      max="10"
                      value={evaluation.videoQuestionsCorrect}
                      onChange={(e) =>
                        handleEvaluationChange(
                          "videoQuestionsCorrect",
                          Math.min(10, Math.max(0, Number(e.target.value))),
                        )
                      }
                      className={evaluationFieldClass}
                      placeholder="0 - 10"
                    />
                    <span className="mt-1 block text-xs text-quran-600 font-medium">
                      * يحصل الطالب على 3 نقاط (أو حسب الإعدادات) لكل إجابة
                      صحيحة.
                    </span>
                  </label>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <label className="block text-sm text-slate-700">
                    عدد صفحات الحفظ الجديد
                    <input
                      type="text"
                      placeholder="0"
                      value={evaluation.memorizationPagesCount}
                      onChange={(e) => {
                        const sanitizedValue = parseLocalizedFloat(
                          e.target.value,
                        );
                        if (
                          sanitizedValue === "" ||
                          /^[0-9]*\.?[0-9]*$/.test(sanitizedValue)
                        ) {
                          handleEvaluationChange(
                            "memorizationPagesCount",
                            sanitizedValue,
                          );
                        }
                      }}
                      className={evaluationFieldClass}
                    />
                  </label>
                  <label className="block text-sm text-slate-700">
                    عدد صفحات المراجعة
                    <input
                      type="text"
                      placeholder="0"
                      value={evaluation.revisionPagesCount}
                      onChange={(e) => {
                        const sanitizedValue = parseLocalizedFloat(
                          e.target.value,
                        );
                        if (
                          sanitizedValue === "" ||
                          /^[0-9]*\.?[0-9]*$/.test(sanitizedValue)
                        ) {
                          handleEvaluationChange(
                            "revisionPagesCount",
                            sanitizedValue,
                          );
                        }
                      }}
                      className={evaluationFieldClass}
                    />
                  </label>
                  <label className="block text-sm text-slate-700">
                    ملاحظات ولي الأمر
                    <textarea
                      value={evaluation.notes}
                      onChange={(e) =>
                        handleEvaluationChange("notes", e.target.value)
                      }
                      rows={3}
                      className={evaluationFieldClass}
                      placeholder="أضف ملاحظة قصيرة لولي الأمر"
                    />
                  </label>

                  <div className="space-y-3 rounded-3xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          التسجيل الصوتي
                        </p>
                        <p className="text-sm text-slate-500">
                          اضغط لبدء التسجيل ثم أوقفه للاستماع.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3">
                        {!isRecording && (
                          <button
                            type="button"
                            onClick={handleStartRecording}
                            className="rounded-3xl bg-quran-600 px-4 py-3 text-sm font-semibold text-white hover:bg-quran-700"
                          >
                            بدء التسجيل
                          </button>
                        )}
                        {isRecording && (
                          <button
                            type="button"
                            onClick={handleStopRecording}
                            className={
                              isAttendanceLocked
                                ? secondaryButtonClass
                                : "rounded-3xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white hover:bg-rose-700"
                            }
                          >
                            إيقاف التسجيل
                          </button>
                        )}
                        {(recordedAudioUrl || recordingError) && (
                          <button
                            type="button"
                            onClick={cleanupRecording}
                            className={
                              isAttendanceLocked
                                ? secondaryButtonClass
                                : "rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                            }
                          >
                            حذف / إعادة تسجيل
                          </button>
                        )}
                      </div>
                    </div>

                    {isRecording && (
                      <div className="rounded-3xl bg-rose-50 p-4 text-sm text-rose-700">
                        يتم التسجيل الآن... يمكنك التحدث عبر الميكروفون.
                      </div>
                    )}

                    {recordingError && (
                      <p className="text-sm text-rose-600">{recordingError}</p>
                    )}

                    {recordedAudioUrl && (
                      <div className="space-y-3">
                        <p className="text-sm font-semibold text-slate-900">
                          معاينة التسجيل
                        </p>
                        <audio
                          controls
                          src={recordedAudioUrl}
                          className="w-full rounded-3xl border border-slate-300 bg-white p-3"
                        />
                      </div>
                    )}
                  </div>
                </div>
                <label className="block text-sm text-slate-700">
                  ملاحظة صوتية (اختياري)
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => setAudioFile(e.target.files[0] || null)}
                    className="mt-2 w-full rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm"
                  />
                </label>
              </fieldset>

              <div className="flex flex-col gap-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-3xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`rounded-3xl bg-quran-600 px-5 py-3 text-sm font-semibold text-white shadow-sm ${
                    isSubmitting
                      ? "cursor-not-allowed opacity-50"
                      : "hover:bg-quran-700"
                  }`}
                >
                  {isSubmitting ? "جاري حفظ التقييم..." : "حفظ التقييم"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {complaintsModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-xl max-h-[90vh] overflow-y-auto ring-1 ring-slate-200">
            <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">
                  الشكاوى والاقتراحات
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  أنشئ طلباً جديداً أو راجع طلباتك السابقة مع الردود.
                </p>
              </div>
              <button
                type="button"
                onClick={closeComplaintsModal}
                className="rounded-3xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                إغلاق
              </button>
            </div>

            <div className="mt-6">
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setActiveTicketTab(0)}
                  className={`flex-1 w-full sm:w-auto rounded-full px-5 py-3 text-sm font-semibold transition ${
                    activeTicketTab === 0
                      ? "bg-quran-700 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  تقديم طلب جديد
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTicketTab(1)}
                  className={`flex-1 w-full sm:w-auto rounded-full px-5 py-3 text-sm font-semibold transition ${
                    activeTicketTab === 1
                      ? "bg-quran-700 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  طلباتي السابقة
                </button>
              </div>

              {activeTicketTab === 0 ? (
                <form onSubmit={handleSubmitTicket} className="mt-6 space-y-5">
                  {ticketsError ? (
                    <div className="rounded-3xl bg-rose-50 p-4 text-rose-700">
                      {ticketsError}
                    </div>
                  ) : null}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-2 text-sm text-slate-700">
                      نوع الطلب
                      <select
                        value={ticketType}
                        onChange={(event) => setTicketType(event.target.value)}
                        className="w-full rounded-3xl border border-slate-300 bg-white px-4 py-3 text-slate-800 shadow-sm outline-none transition focus:border-quran-500"
                      >
                        {ticketTypeOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-2 text-sm text-slate-700">
                      الموضوع
                      <input
                        type="text"
                        value={ticketSubject}
                        onChange={(event) =>
                          setTicketSubject(event.target.value)
                        }
                        placeholder="اكتب عنوانًا موجزًا للطلب"
                        className="w-full rounded-3xl border border-slate-300 bg-white px-4 py-3 text-slate-800 shadow-sm outline-none transition focus:border-quran-500"
                      />
                    </label>
                  </div>
                  <label className="space-y-2 text-sm text-slate-700">
                    وصف كامل
                    <textarea
                      value={ticketDescription}
                      onChange={(event) =>
                        setTicketDescription(event.target.value)
                      }
                      rows={5}
                      placeholder="اشرح تفاصيل الطلب أو الشكوى بدقة"
                      className="w-full rounded-[1.5rem] border border-slate-300 bg-white px-4 py-3 text-slate-800 shadow-sm outline-none transition focus:border-quran-500"
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={ticketAnonymous}
                      onChange={(event) =>
                        setTicketAnonymous(event.target.checked)
                      }
                      className="h-5 w-5 rounded border-slate-300 text-quran-700 focus:ring-quran-500"
                    />
                    إرسال كمجهول
                  </label>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm text-slate-500">
                      سيتم حفظ الحالة كـ "قيد الانتظار" حتى يرد أحد الموظفين.
                    </span>
                    <button
                      type="submit"
                      disabled={ticketSubmitLoading}
                      className="inline-flex items-center justify-center rounded-3xl bg-quran-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-quran-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                    >
                      {ticketSubmitLoading ? "جارٍ الإرسال..." : "إرسال الطلب"}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-6 space-y-4">
                  {ticketsLoading ? (
                    <div className="rounded-3xl bg-slate-50 p-6 text-center text-slate-600">
                      جاري تحميل طلباتك...
                    </div>
                  ) : userTickets.length === 0 ? (
                    <div className="rounded-3xl bg-slate-50 p-6 text-center text-slate-600">
                      لم تقم بتقديم أي شكاوى أو اقتراحات حتى الآن.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {userTickets.map((ticket) => {
                        const statusInfo = ticketStatusMap[ticket.status] ||
                          ticketStatusMap[
                            ticket.status?.replace(/\s+/g, "_")
                          ] || {
                            label: ticket.status || "غير محدد",
                            style: "bg-slate-100 text-slate-900",
                            emoji: "ℹ️",
                          };
                        return (
                          <div
                            key={ticket._id}
                            className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-sm"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div>
                                <p className="text-sm text-slate-500">
                                  الموضوع
                                </p>
                                <p className="mt-1 text-lg font-semibold text-slate-900">
                                  {ticket.subject}
                                </p>
                                <p className="mt-3 text-sm text-slate-600">
                                  {ticketTypeOptions.find(
                                    (option) => option.value === ticket.type,
                                  )?.label || ticket.type}{" "}
                                  · {formatDate(ticket.createdAt)}
                                </p>
                              </div>
                              <span
                                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${statusInfo.style}`}
                              >
                                <span>{statusInfo.emoji}</span>
                                <span>{statusInfo.label}</span>
                              </span>
                            </div>
                            <div className="mt-4 rounded-3xl bg-white p-4 text-sm text-slate-700 shadow-sm">
                              <p className="font-semibold text-slate-900">
                                الوصف
                              </p>
                              <p className="mt-2 whitespace-pre-line">
                                {ticket.description || "لا يوجد وصف إضافي."}
                              </p>
                            </div>
                            {(ticket.adminReply ||
                              (ticket.replies?.length > 0 &&
                                ticket.replies[0]?.message)) && (
                              <div className="mt-4 rounded-3xl border-l-4 border-quran-600 bg-quran-50 p-4 text-sm text-slate-700">
                                <p className="text-sm font-semibold text-slate-900">
                                  رد الإدارة
                                </p>
                                <p className="mt-2">
                                  {ticket.adminReply ||
                                    ticket.replies[0]?.message}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {badgeModalOpen && selectedBadgeStudent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 bg-orange-500 px-6 py-5 text-white">
              <div>
                <p className="text-sm">منح وسام</p>
                <h3 className="text-xl font-semibold">
                  {selectedBadgeStudent.firstName}{" "}
                  {selectedBadgeStudent.lastName}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeBadgeModal}
                className="rounded-full bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20"
              >
                إغلاق
              </button>
            </div>
            <div className="space-y-6 p-6">
              <div className="rounded-3xl bg-slate-50 p-5">
                <p className="text-sm text-slate-600">
                  اختر وسامًا من القائمة التالية لمنح الطالب نقاطًا إضافية
                  والتحقق من تسجيله الجديد.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {badges.length === 0 ? (
                  <div className="rounded-3xl bg-slate-50 p-6 text-slate-600">
                    لا توجد أوسمة متاحة حالياً.
                  </div>
                ) : (
                  badges.map((badge) => (
                    <button
                      key={badge._id}
                      type="button"
                      onClick={() => setSelectedBadge(badge._id)}
                      className={`rounded-3xl border p-4 text-right transition ${
                        selectedBadge === badge._id
                          ? "border-orange-500 bg-orange-50"
                          : "border-slate-200 bg-white hover:border-orange-300"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-quran-100 text-2xl">
                          {badge.icon}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">
                            {badge.name}
                          </p>
                          <p className="mt-1 text-sm text-slate-500">
                            {badge.description}
                          </p>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between text-sm text-slate-700">
                        <span>نقاط: {badge.pointsReward}</span>
                        <span>حد: {badge.maxPerMonth}/شهر</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
              {awardMessage ? (
                <div className="rounded-3xl bg-emerald-50 p-4 text-emerald-700">
                  {awardMessage}
                </div>
              ) : null}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeBadgeModal}
                  className="rounded-3xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleAwardBadge}
                  className="rounded-3xl bg-orange-500 px-5 py-3 text-sm font-semibold text-white hover:bg-orange-600"
                >
                  منح الوسام
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {historyOpen && historyStudent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex flex-col gap-4 border-b border-slate-200 bg-quran-600 px-6 py-5 text-white sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm">سجل تقييمات الطالب</p>
                <h3 className="text-xl font-semibold">
                  {historyStudent.firstName} {historyStudent.lastName}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeHistoryModal}
                className="rounded-full bg-white/10 px-3 py-2 text-sm font-semibold hover:bg-white/20"
              >
                إغلاق
              </button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto p-6">
              {historyLoading ? (
                <div className="flex justify-center py-10">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-quran-600 border-t-transparent"></div>
                </div>
              ) : historyError ? (
                <div className="rounded-3xl bg-rose-50 p-6 text-rose-700">
                  {historyError}
                </div>
              ) : historyItems.length === 0 ? (
                <div className="rounded-3xl bg-slate-100 p-8 text-center text-slate-600">
                  لم يتم إضافة تقييمات بعد لهذا الطالب.
                </div>
              ) : (
                <ul className="space-y-4">
                  {historyItems.map((item) => (
                    <li
                      key={item._id}
                      className="rounded-3xl border border-slate-200 bg-slate-50 p-5"
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                          <p className="text-sm font-medium text-slate-500">
                            التاريخ
                          </p>
                          <p className="text-base font-semibold text-slate-900">
                            {formatDate(item.date)}
                          </p>
                          <p className="mt-1 text-sm text-slate-600">
                            المعلم:{" "}
                            {item.teacherId
                              ? `${item.teacherId.firstName} ${item.teacherId.lastName}`
                              : "معلم"}
                          </p>
                        </div>
                        {item.videoCompletion && (
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold ${
                              getVideoStatusBadge(item.videoCompletion)
                                .className
                            }`}
                          >
                            {getVideoStatusBadge(item.videoCompletion).label}
                          </span>
                        )}
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteEvaluation(item._id)}
                            className="rounded-full bg-rose-100 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-200"
                            title="حذف التقييم"
                          >
                            🗑️
                          </button>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-3">
                          <div className="rounded-2xl bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
                            <p className="text-slate-500">التقييم</p>
                            <p className="mt-1 font-semibold">{item.grade}</p>
                          </div>
                          <div className="rounded-2xl bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
                            <p className="text-slate-500">عدد الأخطاء</p>
                            <p className="mt-1 font-semibold">
                              {item.mistakes}
                            </p>
                          </div>
                          <div className="rounded-2xl bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
                            <p className="text-slate-500">الحلقة</p>
                            <p className="mt-1 font-semibold">
                              {item.groupId?.name || "غير محددة"}
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 rounded-3xl bg-white p-4 text-sm text-slate-700 shadow-sm">
                        <p className="font-semibold text-slate-800">
                          أسئلة الفيديو
                        </p>
                        <p className="mt-1">
                          🎥 أسئلة الفيديو: {item.videoQuestionsCorrect ?? 0} /
                          10 (
                          {item.videoQuestionsPoints ??
                            (item.videoQuestionsCorrect ?? 0) * 3}{" "}
                          نقطة)
                        </p>
                      </div>

                      {item.attendance === "غائب بعذر" ||
                      item.attendance === "غائب بدون عذر" ? (
                        <div
                          className={`mt-4 rounded-3xl p-5 text-sm font-semibold transition shadow-sm border ${
                            item.attendance === "غائب بدون عذر"
                              ? "bg-rose-50 border-rose-200 text-rose-800"
                              : "bg-amber-50 border-amber-200 text-amber-800"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-2xl">
                              {item.attendance === "غائب بدون عذر"
                                ? "⚠️"
                                : "📌"}
                            </span>
                            <div>
                              <p className="text-base font-bold">
                                حالة الحضور: {item.attendance}
                              </p>
                              <p className="text-xs font-normal mt-1 opacity-90">
                                {item.attendance === "غائب بدون عذر"
                                  ? "تم تسجيل غياب بدون عذر لهذا اليوم وخصم النقاط المقررة من رصيد الطالب."
                                  : "تم تسجيل غياب بعذر مقبول لهذا اليوم ولم يتم خصم أي نقاط."}
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-6 grid gap-4 md:grid-cols-2">
                          <div className="rounded-3xl bg-white p-4 text-sm text-slate-700 shadow-sm">
                            <p className="font-semibold text-slate-800">
                              الحفظ الجديد
                            </p>
                            <p>
                              {item.newMemorization?.from || "-"} إلى{" "}
                              {item.newMemorization?.to || "-"}
                            </p>
                          </div>
                          <div className="rounded-3xl bg-white p-4 text-sm text-slate-700 shadow-sm">
                            <p className="font-semibold text-slate-800">
                              المراجعة
                            </p>
                            <p>
                              {item.revision?.from || "-"} إلى{" "}
                              {item.revision?.to || "-"}
                            </p>
                          </div>
                        </div>
                      )}
                      <div className="mt-4 rounded-3xl bg-white p-4 text-sm text-slate-700 shadow-sm">
                        <p className="font-semibold text-slate-800">
                          ملاحظات ولي الأمر
                        </p>
                        <p>{item.notes || "لا توجد ملاحظات."}</p>
                        {item.audioNote ? (
                          <audio
                            controls
                            src={item.audioNote}
                            className="mt-4 w-full rounded-3xl border border-slate-200 bg-slate-50 p-2"
                          />
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
