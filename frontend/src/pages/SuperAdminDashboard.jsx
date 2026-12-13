import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { getApiErrorMessage } from "../utils/apiError";
import Navbar from "../components/Navbar";
import AnnouncementsBanner from "../components/AnnouncementsBanner";
import SardAdminStagesPanel from "../components/SardAdminStagesPanel";
import SardFinalLeaderboardPanel from "../components/SardFinalLeaderboardPanel";
import SardResultManagementModal from "../components/SardResultManagementModal";

export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [students, setStudents] = useState([]);
  const [parents, setParents] = useState([]);
  const [groups, setGroups] = useState([]);
  const [adminEvaluations, setAdminEvaluations] = useState([]);
  const [evaluationsLoaded, setEvaluationsLoaded] = useState(false);
  const [evaluationRefreshKey, setEvaluationRefreshKey] = useState(0);
  const evaluationsRequestRef = useRef(null);
  const adminDataRequestedRef = useRef(false);
  const [evaluationSearchQuery, setEvaluationSearchQuery] = useState("");
  const [evaluationsLoading, setEvaluationsLoading] = useState(false);
  const [evaluationsError, setEvaluationsError] = useState("");
  const [userType, setUserType] = useState("Teacher");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedStudentTeacher, setSelectedStudentTeacher] = useState("");
  const [selectedParentChildren, setSelectedParentChildren] = useState([]);
  const [selectedGroupTeacher, setSelectedGroupTeacher] = useState("");
  const [selectedGroupStudents, setSelectedGroupStudents] = useState([]);
  const [studentSearchQuery, setStudentSearchQuery] = useState("");
  const [parentStudentSearchQuery, setParentStudentSearchQuery] = useState("");
  const [studentManagementSearchQuery, setStudentManagementSearchQuery] =
    useState("");
  const [isStudentEditModalOpen, setIsStudentEditModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentUpdateStatus, setStudentUpdateStatus] = useState("");
  const [userStatus, setUserStatus] = useState("");
  const [isExportingCredentials, setIsExportingCredentials] = useState(false);
  const [isExportingSummary, setIsExportingSummary] = useState(false);
  const [isExportingTopStudents, setIsExportingTopStudents] = useState(false);
  const [lessonWatchTracker, setLessonWatchTracker] = useState([]);
  const [activeTab, setActiveTab] = useState("teachers");
  const [sardStudents, setSardStudents] = useState([]);
  const [sardSearch, setSardSearch] = useState("");
  const [sardSettings, setSardSettings] = useState({
    maxScore: 100,
    hesitationPenalty: 0,
    alertPenalty: 3,
    correctionPenalty: 6,
  });
  const [sardQualificationData, setSardQualificationData] = useState({
    stage1PassScore: 500,
    stage1MaxScore: 560,
    manualQualifications: [],
  });
  const [sardSettingsStatus, setSardSettingsStatus] = useState("");
  const [sardConfigRefreshKey, setSardConfigRefreshKey] = useState(0);
  const [sardReceptionSearch, setSardReceptionSearch] = useState("");
  const [sardStatus, setSardStatus] = useState("");
  const [sardStatusIsError, setSardStatusIsError] = useState(false);
  const [sardWalkInParentName, setSardWalkInParentName] = useState("");
  const [sardWalkInPhone, setSardWalkInPhone] = useState("");
  const [sardWalkInPassword, setSardWalkInPassword] = useState("");
  const [sardWalkInChildren, setSardWalkInChildren] = useState([
    { childName: "", ageOrGrade: "" },
  ]);
  const [sardWalkInRegistration, setSardWalkInRegistration] = useState(null);
  const [sardWalkInLoading, setSardWalkInLoading] = useState(false);
  const [sardSection, setSardSection] = useState("schedule");
  const [sardLeaderboardView, setSardLeaderboardView] = useState("stage1");
  const [editingSardResult, setEditingSardResult] = useState(null);
  const [sardSessions, setSardSessions] = useState([]);
  const [selectedSardSessionId, setSelectedSardSessionId] = useState("");
  const [sardAttendees, setSardAttendees] = useState([]);
  const [sardAttendeeFilter, setSardAttendeeFilter] = useState("all");
  const [sardAttendeeSearch, setSardAttendeeSearch] = useState("");
  const [sardSessionForm, setSardSessionForm] = useState({
    title: "",
    date: "",
    stage: 1,
    maxBoys: 150,
    maxGirls: 150,
    notes: "يرجى الحضور قبل صلاة العصر بـ 30 دقيقة وإحضار المصحف.",
  });
  const [editingSardSession, setEditingSardSession] = useState(null);
  const [assigningSardStudent, setAssigningSardStudent] = useState(null);
  const [sardBookingDraft, setSardBookingDraft] = useState({
    sessionId: "",
    gender: "",
  });

  const navigationGroups = [
    {
      label: "الأفراد والحسابات",
      items: [
        { key: "teachers", label: "المعلمين", icon: "👩‍🏫" },
        { key: "students", label: "الطلاب", icon: "👨‍🎓" },
        { key: "parents", label: "أولياء الأمور", icon: "👨‍👩‍👧" },
      ],
    },
    {
      label: "المتابعة الأكاديمية",
      items: [
        {
          key: "evaluations",
          label: "سجل التقييمات الشامل",
          icon: "📋",
        },
        { key: "groups", label: "المجموعات", icon: "👥" },
      ],
    },
    {
      label: "المسابقات",
      items: [{ key: "sard", label: "مسابقة السرد (جزء عمّ)", icon: "📖" }],
    },
    {
      label: "المحتوى والتحفيز",
      items: [
        {
          path: "/admin/curriculums",
          label: "إدارة المناهج",
          icon: "📚",
        },
        {
          path: "/admin/gamification",
          label: "إدارة النقاط والألعاب",
          icon: "🎮",
        },
        {
          path: "/admin/rewards",
          label: "متجر الجوائز",
          icon: "🏆",
        },
        { key: "settings", label: "إعدادات النقاط", icon: "⚙️" },
      ],
    },
    {
      label: "التواصل والدعم",
      items: [
        {
          path: "/admin/complaints",
          label: "الشكاوى والاقتراحات",
          icon: "💬",
        },
        { key: "announcements", label: "الإعلانات", icon: "📢" },
      ],
    },
  ];

  const [groupName, setGroupName] = useState("");
  const [groupStatus, setGroupStatus] = useState("");
  const [announcementTitle, setAnnouncementTitle] = useState("");
  const [announcementMessage, setAnnouncementMessage] = useState("");
  const [announcementStatus, setAnnouncementStatus] = useState("");

  // Gamification System Settings
  const [settings, setSettings] = useState({
    attendancePoints: 5,
    excusedAbsencePoints: 0,
    unexcusedAbsencePoints: 0,
    score_1: 1,
    score_2: 2,
    score_3: 3,
    score_4: 4,
    score_5: 5,
    score_6: 6,
    score_7: 7,
    score_8: 8,
    score_9: 9,
    score_10: 10,
    errorPenaltyMultiplier: 1,
    memorizationPageBonus: 10,
    revisionPageBonus: 5,
    videoQuestionPoints: 3,
  });
  const [settingsStatus, setSettingsStatus] = useState("");

  // Teacher / Parent edit modal states
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [isTeacherEditModalOpen, setIsTeacherEditModalOpen] = useState(false);
  const [editingParent, setEditingParent] = useState(null);
  const [isParentEditModalOpen, setIsParentEditModalOpen] = useState(false);
  const [teacherEditSearchQuery, setTeacherEditSearchQuery] = useState("");
  const [parentEditSearchQuery, setParentEditSearchQuery] = useState("");

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      setUser(JSON.parse(userData));
    }
  }, []);

  useEffect(() => {
    if (adminDataRequestedRef.current) return;
    adminDataRequestedRef.current = true;

    const fetchAdminData = async () => {
      try {
        const [usersRes, groupRes] = await Promise.all([
          api.get("/admin/users"),
          api.get("/admin/groups"),
        ]);

        const usersData = usersRes.data.users || [];
        const teachersData = usersData.filter((item) => item.role === "Teacher");
        const studentsData = usersData.filter((item) => item.role === "Student");
        const parentsData = usersData.filter((item) => item.role === "Parent");
        const groupsData = groupRes.data.groups || [];

        setTeachers(teachersData);
        setStudents(studentsData);
        setParents(parentsData);
        setGroups(groupsData);
        setSelectedStudentTeacher(
          (current) => current || teachersData[0]?._id || "",
        );
        setSelectedGroupTeacher(
          (current) => current || teachersData[0]?._id || "",
        );
      } catch (error) {
        console.error("Failed to load admin reference data:", error);
      }
    };

    fetchAdminData();
  }, []);

  useEffect(() => {
    setSelectedGroupStudents([]);
  }, [selectedGroupTeacher]);

  useEffect(() => {
    if (activeTab !== "evaluations" || evaluationsLoaded) return undefined;
    if (evaluationsRequestRef.current) return undefined;

    setEvaluationsLoading(true);
    setEvaluationsError("");
    evaluationsRequestRef.current = api
      .get("/admin/evaluations")
      .then((response) => {
        setAdminEvaluations(response.data.evaluations || []);
        setEvaluationsLoaded(true);
      })
      .catch((error) => {
        setEvaluationsError(
          getApiErrorMessage(error, "تعذر تحميل سجل التقييمات."),
        );
      })
      .finally(() => {
        evaluationsRequestRef.current = null;
        setEvaluationsLoading(false);
      });

    return undefined;
  }, [activeTab, evaluationRefreshKey, evaluationsLoaded]);

  const refreshEvaluations = () => {
    setEvaluationsLoaded(false);
    setEvaluationRefreshKey((key) => key + 1);
  };

  const fetchLessonWatchTracker = async () => {
    try {
      const response = await api.get("/admin/curriculum/lesson-progress");
      setLessonWatchTracker(response.data.lessonProgress || []);
    } catch (error) {
      console.error("فشل تحميل متابعة مشاهدات الطلاب:", error);
    }
  };

  useEffect(() => {
    if (activeTab === "groups") {
      fetchLessonWatchTracker();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "sard") return undefined;
    let active = true;
    Promise.all([
      api.get("/admin/sard/settings"),
      api.get("/admin/sard/leaderboard"),
      api.get("/sard/sessions"),
    ])
      .then(([settingsResponse, leaderboardResponse, sessionsResponse]) => {
        if (!active) return;
        setSardSettings((current) => ({
          ...current,
          ...settingsResponse.data.settings,
        }));
        setSardQualificationData((current) => ({
          ...current,
          ...settingsResponse.data.qualificationSettings,
          manualQualifications:
            settingsResponse.data.qualificationSettings?.manualQualifications ||
            [],
        }));
        setSardStudents(leaderboardResponse.data.students || []);
        const sessions = sessionsResponse.data.sessions || [];
        setSardSessions(sessions);
        setSelectedSardSessionId((current) => current || sessions[0]?._id || "");
      })
      .catch((error) => {
        if (active) {
          setSardStatus(
            getApiErrorMessage(error, "تعذر تحميل بيانات مسابقة السرد."),
          );
          setSardStatusIsError(true);
        }
      });
    return () => {
      active = false;
    };
  }, [activeTab, sardConfigRefreshKey]);

  useEffect(() => {
    if (activeTab !== "sard" || !selectedSardSessionId) return undefined;
    let active = true;
    api
      .get(`/sard/sessions/${selectedSardSessionId}/attendees`)
      .then((response) => {
        if (active) setSardAttendees(response.data.attendees || []);
      })
      .catch((error) => {
        if (active) {
          setSardStatus(getApiErrorMessage(error, "تعذر تحميل كشف الحضور."));
          setSardStatusIsError(true);
        }
      });
    return () => {
      active = false;
    };
  }, [activeTab, selectedSardSessionId]);

  // Fetch gamification settings
  useEffect(() => {
    if (activeTab !== "settings") return undefined;

    const fetchSettings = async () => {
      try {
        const response = await api.get("/admin/settings/gamification");
        if (response.data.settings) {
          const s = response.data.settings;
          setSettings({
            attendancePoints: s.attendancePoints ?? 5,
            excusedAbsencePoints: s.excusedAbsencePoints ?? 0,
            unexcusedAbsencePoints: s.unexcusedAbsencePoints ?? 0,
            score_1: s.score_1 ?? 1,
            score_2: s.score_2 ?? 2,
            score_3: s.score_3 ?? 3,
            score_4: s.score_4 ?? 4,
            score_5: s.score_5 ?? 5,
            score_6: s.score_6 ?? 6,
            score_7: s.score_7 ?? 7,
            score_8: s.score_8 ?? 8,
            score_9: s.score_9 ?? 9,
            score_10: s.score_10 ?? 10,
            errorPenaltyMultiplier: s.errorPenaltyMultiplier ?? 1,
            memorizationPageBonus: s.memorizationPageBonus ?? 10,
            revisionPageBonus: s.revisionPageBonus ?? 5,
            videoQuestionPoints: s.videoQuestionPoints ?? 3,
          });
        }
      } catch (error) {
        console.error("Failed to load gamification settings:", error);
      }
    };
    fetchSettings();
    return undefined;
  }, [activeTab]);

  const handleSettingsChange = (field, value) => {
    setSettings((prev) => ({ ...prev, [field]: Number(value) || 0 }));
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const response = await api.put("/admin/settings/gamification", settings);
      if (response.data.success) {
        setSettings(response.data.settings);
        setSettingsStatus("تم حفظ إعدادات نظام النقاط بنجاح.");
      }
    } catch (error) {
      setSettingsStatus(
        getApiErrorMessage(error, "فشل حفظ الإعدادات. حاول مرة أخرى."),
      );
    }
  };

  const handleSardSettingsChange = (field, value) => {
    setSardSettings((current) => ({ ...current, [field]: Number(value) }));
  };

  const handleSaveSardSettings = async (event) => {
    event.preventDefault();
    setSardSettingsStatus("");
    try {
      const { data } = await api.put("/admin/sard/settings", sardSettings);
      setSardSettings(data.settings);
      setSardConfigRefreshKey((key) => key + 1);
      setSardSettingsStatus("تم حفظ إعدادات تحدي السرد.");
    } catch (error) {
      setSardSettingsStatus(
        getApiErrorMessage(error, "تعذر حفظ إعدادات التحدي."),
      );
    }
  };

  const exportSardCsv = () => {
    const header = ["Competition Code", "Student", "Parent Phone", "Talent", "Score", "Maximum"];
    const rows = filteredSardStudents.map((student) => [
      student.competitionCode,
      `${student.firstName} ${student.lastName}`,
      student.parentPhone || "",
      student.talent || "",
      student.latestEvaluation?.finalScore ?? "",
      student.latestEvaluation?.maxScore ?? sardSettings.maxScore,
    ]);
    const csv = [header, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "juz-amma-sard-leaderboard.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const printQualifiedSardStudents = () => {
    setSardStatus("");
    setSardStatusIsError(false);
    const passScore = Number(sardQualificationData.stage1PassScore);
    const stage1MaxScore = Number(
      sardQualificationData.stage1MaxScore || sardSettings.maxScore,
    );
    const qualifiedStudents = sardStudents.flatMap((student) => {
      const evaluation = student.latestEvaluation;
      const score = evaluation?.scoreOverride ?? evaluation?.finalScore;
      const maxScore = Number(evaluation?.maxScore);
      const normalizedScore =
        evaluation?.completionStatus !== "incomplete" &&
        Number.isFinite(score) &&
        Number.isFinite(maxScore) &&
        maxScore > 0
          ? (score / maxScore) * stage1MaxScore
          : null;
      const passedByScore =
        normalizedScore !== null && normalizedScore >= passScore;
      const manualQualification =
        sardQualificationData.manualQualifications.find(
          (qualification) =>
            qualification.active !== false &&
            qualification.qualifiedStage === 2 &&
            String(qualification.studentId) === String(student._id),
        );

      if (!passedByScore && !manualQualification) return [];

      const overrides = evaluation?.adminOverrides || [];
      const latestOverride = overrides[overrides.length - 1];
      const reasons = [];
      if (latestOverride) {
        reasons.push(
          `تعديل النتيجة: ${latestOverride.reason || "تم تعديل النتيجة"}`,
        );
      }
      if (manualQualification?.reason) {
        reasons.push(`سبب التأهيل الاستثنائي: ${manualQualification.reason}`);
      }

      return [
        {
          code: student.competitionCode || "",
          name: `${student.firstName || ""} ${student.lastName || ""}`.trim(),
          score:
            Number.isFinite(score) && Number.isFinite(maxScore)
              ? `${score} / ${maxScore}`
              : "بدون درجة",
          status: passedByScore ? "متأهل بالدرجة" : "تأهيل استثنائي",
          reason:
            reasons.join(" — ") ||
            (manualQualification ? "تأهيل استثنائي من الإدارة" : "—"),
        },
      ];
    });

    const headers = ["الكود", "الاسم", "النتيجة", "حالة التأهل", "سبب الاستثناء/التعديل"];
    const escapeHtml = (value) =>
      String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    const valuesForStudent = (student) => [
      student.code,
      student.name,
      student.score,
      student.status,
      student.reason,
    ];
    const csv = [headers, ...qualifiedStudents.map(valuesForStudent)]
      .map((row) =>
        row
          .map((value) => {
            const safeValue = /^\s*[=+\-@]/.test(String(value))
              ? `'${value}`
              : value;
            return `"${String(safeValue ?? "").replace(/"/g, '""')}"`;
          })
          .join(","),
      )
      .join("\r\n");
    const csvUrl = `data:text/csv;charset=utf-8,%EF%BB%BF${encodeURIComponent(csv)}`;
    const popup = window.open("", "_blank");
    if (!popup) {
      setSardStatus("تعذر فتح نافذة التقرير. يرجى السماح بالنوافذ المنبثقة ثم المحاولة مجدداً.");
      setSardStatusIsError(true);
      return;
    }

    popup.document.open();
    popup.document.write(`<!doctype html>
      <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8">
          <title>المتأهلون للمرحلة الثانية - مسابقة السرد</title>
          <style>
            @page { size: A4 landscape; margin: 12mm; }
            body { font-family: Tahoma, Arial, sans-serif; color: #0f172a; margin: 24px; }
            h1 { color: #065f46; font-size: 22px; text-align: center; }
            .actions { display: flex; justify-content: center; gap: 12px; margin: 20px 0; }
            .actions a, .actions button { background: #047857; border: 0; border-radius: 6px; color: white; cursor: pointer; font: inherit; font-weight: bold; padding: 10px 16px; text-decoration: none; }
            table { border-collapse: collapse; font-size: 13px; width: 100%; }
            th, td { border: 1px solid #94a3b8; padding: 9px 10px; text-align: right; }
            th { background: #065f46; color: white; }
            tbody tr:nth-child(even) { background: #f1f5f9; }
            @media print { body { margin: 0; } .actions { display: none; } }
          </style>
        </head>
        <body>
          <h1>المتأهلون للمرحلة التالية — مسابقة السرد</h1>
          <div class="actions">
            <button type="button" onclick="window.print()">طباعة / حفظ PDF</button>
            <a href="${csvUrl}" download="sard-stage2-qualified.csv">تصدير CSV</a>
          </div>
          <table>
            <thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead>
            <tbody>${qualifiedStudents
              .map(
                (student) =>
                  `<tr>${valuesForStudent(student)
                    .map((value) => `<td>${escapeHtml(value)}</td>`)
                    .join("")}</tr>`,
              )
              .join("")}
              ${
                qualifiedStudents.length
                  ? ""
                  : '<tr><td colspan="5">لا يوجد متأهلون للمرحلة التالية.</td></tr>'
              }</tbody>
          </table>
        </body>
      </html>`);
    popup.document.close();
    popup.focus();
    popup.print();
  };

  const filteredSardStudents = sardStudents.filter((student) =>
    `${student.competitionCode} ${student.firstName} ${student.lastName}`
      .toLowerCase()
      .includes(sardSearch.trim().toLowerCase()),
  ).sort(
    (first, second) =>
      (second.latestEvaluation?.finalScore || 0) /
        (second.latestEvaluation?.maxScore || sardSettings.maxScore) -
      (first.latestEvaluation?.finalScore || 0) /
        (first.latestEvaluation?.maxScore || sardSettings.maxScore),
  );
  const filteredSardAttendees = sardAttendees.filter((student) => {
    const matchesFilter =
      sardAttendeeFilter === "all" ||
      (sardAttendeeFilter === "male" && student.gender === "male") ||
      (sardAttendeeFilter === "female" && student.gender === "female") ||
      (sardAttendeeFilter === "checkedIn" && student.checkedIn) ||
      (sardAttendeeFilter === "notCheckedIn" && !student.checkedIn);
    const query = sardAttendeeSearch.trim().toLowerCase();
    const matchesSearch =
      !query ||
      `${student.firstName} ${student.lastName} ${student.competitionCode}`
        .toLowerCase()
        .includes(query);
    return matchesFilter && matchesSearch;
  });

  const refreshSardSessions = async () => {
    const { data } = await api.get("/sard/sessions");
    setSardSessions(data.sessions || []);
    return data.sessions || [];
  };

  const refreshSardAttendees = async () => {
    if (!selectedSardSessionId) return [];
    const { data } = await api.get(
      `/sard/sessions/${selectedSardSessionId}/attendees`,
    );
    setSardAttendees(data.attendees || []);
    return data.attendees || [];
  };

  const showSardStatus = (message, isError = false) => {
    setSardStatus(message);
    setSardStatusIsError(isError);
  };

  const createSardSession = async (event) => {
    event.preventDefault();
    showSardStatus("");
    try {
      const { data } = await api.post("/sard/sessions", sardSessionForm);
      setSardSessionForm({
        title: "",
        date: "",
        stage: 1,
        maxBoys: 150,
        maxGirls: 150,
        notes: "يرجى الحضور قبل صلاة العصر بـ 30 دقيقة وإحضار المصحف.",
      });
      await refreshSardSessions();
      setSelectedSardSessionId(data.session._id);
      showSardStatus("تم إنشاء موعد الجمعة بنجاح.");
    } catch (error) {
      showSardStatus(getApiErrorMessage(error, "تعذر إنشاء الموعد."), true);
    }
  };

  const toggleSardSession = async (session) => {
    try {
      await api.patch(`/sard/sessions/${session._id}`, {
        isOpen: !session.isOpen,
      });
      await refreshSardSessions();
      showSardStatus(session.isOpen ? "تم إغلاق الحجز." : "تم فتح الحجز.");
    } catch (error) {
      showSardStatus(getApiErrorMessage(error, "تعذر تحديث حالة الحجز."), true);
    }
  };

  const saveSardSession = async (event) => {
    event.preventDefault();
    try {
      await api.patch(`/sard/sessions/${editingSardSession._id}`, {
        title: editingSardSession.title,
        maxBoys: Number(editingSardSession.maxBoys),
        maxGirls: Number(editingSardSession.maxGirls),
        notes: editingSardSession.notes,
      });
      setEditingSardSession(null);
      await refreshSardSessions();
      showSardStatus("تم تحديث الموعد وسعته.");
    } catch (error) {
      showSardStatus(getApiErrorMessage(error, "تعذر تحديث الموعد."), true);
    }
  };

  const deleteSardSession = async (session) => {
    if (
      !window.confirm(
        "سيتم حذف الموعد وإلغاء حجوزات الطلاب المرتبطة به. هل تريد المتابعة؟",
      )
    ) {
      return;
    }
    try {
      await api.delete(`/sard/sessions/${session._id}`);
      const sessions = await refreshSardSessions();
      setSelectedSardSessionId((current) =>
        current === session._id ? sessions[0]?._id || "" : current,
      );
      showSardStatus("تم حذف الموعد وإلغاء الحجوزات المرتبطة به.");
    } catch (error) {
      showSardStatus(getApiErrorMessage(error, "تعذر حذف الموعد."), true);
    }
  };

  const updateSardAttendeeCheckIn = async (student) => {
    try {
      await api.patch(`/sard/students/${student._id}/booking`, {
        checkedIn: !student.checkedIn,
      });
      await Promise.all([refreshSardAttendees(), refreshSardSessions()]);
      showSardStatus(
        student.checkedIn ? "تم تسجيل إلغاء الحضور." : "تم تأكيد حضور الطالب.",
      );
    } catch (error) {
      showSardStatus(getApiErrorMessage(error, "تعذر تحديث الحضور."), true);
    }
  };

  const openSardBookingDialog = (student) => {
    setAssigningSardStudent(student);
    setSardBookingDraft({
      sessionId:
        student.bookedSessionId?._id ||
        student.bookedSessionId ||
        selectedSardSessionId ||
        "",
      gender: student.gender || "",
    });
  };

  const saveSardStudentBooking = async (event) => {
    event.preventDefault();
    if (!assigningSardStudent) return;
    try {
      await api.patch(
        `/sard/students/${assigningSardStudent._id}/booking`,
        {
          bookedSessionId: sardBookingDraft.sessionId,
          gender: sardBookingDraft.gender,
        },
      );
      setAssigningSardStudent(null);
      await Promise.all([refreshSardAttendees(), refreshSardSessions()]);
      showSardStatus("تم تحديث حجز الطالب.");
    } catch (error) {
      showSardStatus(getApiErrorMessage(error, "تعذر تحديث حجز الطالب."), true);
    }
  };

  const cancelSardStudentBooking = async (student) => {
    try {
      await api.patch(`/sard/students/${student._id}/booking`, {
        bookedSessionId: null,
      });
      await Promise.all([refreshSardAttendees(), refreshSardSessions()]);
      showSardStatus("تم إلغاء حجز الطالب.");
    } catch (error) {
      showSardStatus(getApiErrorMessage(error, "تعذر إلغاء الحجز."), true);
    }
  };

  const normalizeEgyptianMobile = (phoneNumber) => {
    let digits = String(phoneNumber || "").replace(/\D/g, "");
    if (digits.startsWith("0020")) digits = digits.slice(2);
    if (digits.startsWith("0")) digits = `20${digits.slice(1)}`;
    else if (digits.startsWith("1")) digits = `20${digits}`;
    return /^201\d{9}$/.test(digits) ? digits : "";
  };

  const getAttendeeWhatsAppUrl = (student) => {
    const phoneNumber = normalizeEgyptianMobile(student.parentPhone);
    if (!phoneNumber) return "";
    const session = sardSessions.find(
      (item) => item._id === selectedSardSessionId,
    );
    const bookedDate = session
      ? new Intl.DateTimeFormat("ar-EG", {
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(new Date(session.date))
      : "";
    const message = `السلام عليكم، نذكّركم بموعد مسابقة سرد جزء عمّ يوم الجمعة ${bookedDate}. الطالب: ${student.firstName} ${student.lastName}، كود المسابقة: ${student.competitionCode}. نرجو الحضور قبل صلاة العصر بـ 30 دقيقة وإحضار المصحف.`;
    return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
  };

  const copyFilteredSardPhones = async () => {
    const phones = filteredSardAttendees
      .map((student) => normalizeEgyptianMobile(student.parentPhone))
      .filter(Boolean);
    if (!phones.length) {
      showSardStatus("لا توجد أرقام هاتف صالحة في النتائج الحالية.", true);
      return;
    }
    try {
      await navigator.clipboard.writeText(phones.join("\n"));
      showSardStatus(`تم نسخ ${phones.length} رقم هاتف.`);
    } catch (error) {
      showSardStatus("تعذر نسخ الأرقام تلقائياً.", true);
    }
  };

  const exportSardAttendanceCsv = () => {
    const header = ["#", "Code", "Student Name", "Gender", "Age", "Parent Phone", "Check-in"];
    const rows = filteredSardAttendees.map((student, index) => [
      index + 1,
      student.competitionCode || "",
      `${student.firstName} ${student.lastName}`,
      student.gender === "male" ? "بنين" : student.gender === "female" ? "بنات" : "",
      student.ageOrGrade || "",
      normalizeEgyptianMobile(student.parentPhone) || student.parentPhone || "",
      "",
    ]);
    const csv = [header, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "sard-attendance.csv";
    link.click();
    URL.revokeObjectURL(url);
    showSardStatus("تم تصدير كشف الحضور CSV.");
  };

  const printSardDoorSheet = () => {
    document.body.classList.add("sard-door-printing");
    window.addEventListener("afterprint", () => {
      document.body.classList.remove("sard-door-printing");
    }, { once: true });
    window.print();
  };

  const filteredReceptionStudents = sardReceptionSearch.trim()
    ? sardStudents
        .filter((student) =>
          `${student.competitionCode} ${student.firstName} ${student.lastName} ${student.parentId?.firstName || ""} ${student.parentId?.lastName || ""} ${student.parentPhone || ""}`
            .toLowerCase()
            .includes(sardReceptionSearch.trim().toLowerCase()),
        )
        .slice(0, 5)
    : [];

  const registerSardWalkIn = async (event) => {
    event.preventDefault();
    setSardStatus("");
    setSardStatusIsError(false);
    setSardWalkInRegistration(null);
    setSardWalkInLoading(true);
    try {
      const { data } = await api.post("/sard/register", {
        parentName: sardWalkInParentName,
        parentPhone: sardWalkInPhone,
        parentPassword: sardWalkInPassword,
        children: sardWalkInChildren,
      });
      setSardWalkInRegistration(data);
      setSardStatusIsError(false);
      setSardStudents((current) => [
        ...data.children.map((child) => {
          const [firstName, ...lastParts] = child.childName.split(/\s+/);
          return {
            _id: child.id,
            firstName,
            lastName: lastParts.join(" ") || firstName,
            competitionCode: child.sardCode,
              parentPhone: sardWalkInPhone,
            parentId: {
                firstName: data.parent.fullName.split(/\s+/)[0],
                lastName: data.parent.fullName.split(/\s+/).slice(1).join(" "),
            },
            latestEvaluation: null,
          };
        }),
        ...current,
      ]);
      setSardWalkInParentName("");
      setSardWalkInPhone("");
      setSardWalkInPassword("");
      setSardWalkInChildren([{ childName: "", ageOrGrade: "" }]);
    } catch (error) {
      setSardStatus(getApiErrorMessage(error, "تعذر تسجيل المتسابقين."));
      setSardStatusIsError(true);
    } finally {
      setSardWalkInLoading(false);
    }
  };

  const copySardCredentials = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setSardStatus("تم نسخ بيانات الدخول.");
      setSardStatusIsError(false);
    } catch (error) {
      console.error("Could not copy Sard registration credentials:", error);
      setSardStatus("تعذر النسخ تلقائياً. يمكنك تحديد البيانات ونسخها.");
      setSardStatusIsError(true);
    }
  };

  const getArabicRole = (role) => {
    switch (role) {
      case "Teacher":
        return "معلم";
      case "Student":
        return "طالب";
      case "Parent":
        return "ولي أمر";
      default:
        return role;
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        role: userType,
        firstName,
        lastName,
        email,
        password,
        phone,
      };

      if (userType === "Student") {
        payload.teacherId = selectedStudentTeacher;
      }

      if (userType === "Parent") {
        payload.childrenIds = selectedParentChildren;
      }

      await api.post("/admin/users", payload);
      setUserStatus(`${getArabicRole(userType)} تم إنشاؤه بنجاح.`);
      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("");
      setPhone("");
    } catch (error) {
      setUserStatus(getApiErrorMessage(error, "غير قادر على إنشاء المستخدم."));
    }
  };

  const handleToggleParentChild = (studentId) => {
    setSelectedParentChildren((prev) =>
      prev.includes(studentId)
        ? prev.filter((current) => current !== studentId)
        : [...prev, studentId],
    );
  };

  const handleToggleGroupStudent = (studentId) => {
    setSelectedGroupStudents((prev) =>
      prev.includes(studentId)
        ? prev.filter((current) => current !== studentId)
        : [...prev, studentId],
    );
  };

  const removeSelectedGroupStudent = (studentId) => {
    setSelectedGroupStudents((prev) => prev.filter((id) => id !== studentId));
  };

  const removeSelectedParentChild = (studentId) => {
    setSelectedParentChildren((prev) => prev.filter((id) => id !== studentId));
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/groups", {
        name: groupName,
        teacherId: selectedGroupTeacher,
        studentIds: selectedGroupStudents,
      });
      setGroupStatus("تم إنشاء المجموعة بنجاح.");
      setGroupName("");
      setSelectedGroupStudents([]);
    } catch (error) {
      setGroupStatus(getApiErrorMessage(error, "غير قادر على إنشاء المجموعة."));
    }
  };

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    try {
      await api.post("/admin/announcements", {
        title: announcementTitle,
        message: announcementMessage,
      });
      setAnnouncementStatus("تم نشر الإعلان بنجاح.");
      setAnnouncementTitle("");
      setAnnouncementMessage("");
    } catch (error) {
      setAnnouncementStatus(
        getApiErrorMessage(error, "فشل نشر الإعلان. حاول مرة أخرى."),
      );
    }
  };

  const openStudentEditModal = (student) => {
    const normalizeId = (value) => String(value?._id || value);

    const currentGroup = groups.find((group) =>
      group.studentIds?.some(
        (id) => normalizeId(id) === normalizeId(student._id),
      ),
    );
    const currentParent = parents.find((parent) =>
      parent.childrenIds?.some(
        (id) => normalizeId(id) === normalizeId(student._id),
      ),
    );

    setEditingStudent({
      ...student,
      firstName: student.firstName || "",
      lastName: student.lastName || "",
      email: student.email || "",
      phone: student.phone || "",
      password: "",
      teacherId: student.teacherId || "",
      groupId: currentGroup?._id || "",
      parentId: currentParent?._id || "",
    });
    setStudentUpdateStatus("");
    setIsStudentEditModalOpen(true);
  };

  const handleEditingStudentChange = (field, value) => {
    setEditingStudent((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const escapeHtml = (value) =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const buildTeachersSummaryPdfHtml = (reportData) => {
    const teachersHtml = reportData
      .map((teacher) => {
        const teacherName =
          `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim();
        const contact = teacher.email || teacher.phone || "";

        const studentsRows = (teacher.students || [])
          .map((student) => {
            const evalCount = (student.evaluations || []).length;
            const evaluationsHtml = (student.evaluations || [])
              .map((ev) => {
                const date = ev.date
                  ? new Date(ev.date).toLocaleString("ar-SA")
                  : "";
                const grade = ev.grade ?? ev.score ?? "";
                const mistakes = ev.mistakes || ev.errors || "";
                const memorized = ev.memorizedPages || ev.memorized || "";
                const reviewed = ev.reviewedPages || ev.reviewed || "";
                return `
                  <tr>
                    <td>${escapeHtml(date)}</td>
                    <td>${escapeHtml(String(grade))}</td>
                    <td>${escapeHtml(String(mistakes))}</td>
                    <td>${escapeHtml(String(memorized))}</td>
                    <td>${escapeHtml(String(reviewed))}</td>
                  </tr>
                `;
              })
              .join("");

            return `
              <tr class="student-row">
                <td>${escapeHtml(student.firstName || "")} ${escapeHtml(student.lastName || "")}</td>
                <td style="text-align:center">${escapeHtml(String(student.points ?? "0"))}</td>
                <td style="text-align:center">${escapeHtml(String(evalCount))}</td>
                <td>
                  <details>
                    <summary>عرض سجل التقييمات (${evalCount})</summary>
                    <table class="eval-table">
                      <thead>
                        <tr>
                          <th>التاريخ</th>
                          <th>الدرجة</th>
                          <th>الأخطاء</th>
                          <th>المحفَظ</th>
                          <th>المراجع</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${evaluationsHtml}
                      </tbody>
                    </table>
                  </details>
                </td>
              </tr>
            `;
          })
          .join("");

        return `
          <section class="teacher-page">
            <header class="teacher-header">
              <h2 class="teacher-name">${escapeHtml(teacherName)}</h2>
              <div class="teacher-contact">${escapeHtml(contact)}</div>
            </header>
            <div class="students-table-wrap">
              <table class="students-table">
                <thead>
                  <tr>
                    <th>اسم الطالب</th>
                    <th>إجمالي النقاط الحالية</th>
                    <th>عدد التقييمات السابقة</th>
                    <th>سجل التقييمات</th>
                  </tr>
                </thead>
                <tbody>
                  ${studentsRows}
                </tbody>
              </table>
            </div>
          </section>
        `;
      })
      .join("<div style='page-break-after: always;'></div>");

    return `<!DOCTYPE html>
      <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <title>تقرير المعلمين والطلاب</title>
          <style>
            @page { size: A4; margin: 12mm; }
            body { font-family: "Segoe UI", Tahoma, Arial, sans-serif; color:#0f172a; margin:0; padding:0; }
            .teacher-page { padding: 6mm; page-break-inside: avoid; }
            .teacher-header { display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e5e7eb; padding-bottom:6px; margin-bottom:8px; }
            .teacher-name { font-size:18px; font-weight:700; color:#0f766e; }
            .teacher-contact { font-size:12px; color:#475569; }
            .students-table { width:100%; border-collapse:collapse; font-size:12px; }
            .students-table th, .students-table td { border:1px solid #e6e6e6; padding:6px 8px; }
            .students-table thead th { background:#f8fafc; font-weight:700; }
            .eval-table { width:100%; border-collapse:collapse; margin-top:6px; font-size:11px; }
            .eval-table th, .eval-table td { border:1px solid #eee; padding:4px 6px; }
            details summary { cursor:pointer; color:#0f766e; font-weight:600; }
            @media print { details { display:block; } }
          </style>
        </head>
        <body>
          <div class="report-root">
            <header style="text-align:center; border-bottom:2px solid #0f766e; padding-bottom:8px; margin:8px 0 16px;">
              <h1 style="color:#0f766e; font-size:20px; margin:0 0 4px;">مسجد البدري لتحفيظ القرآن الكريم</h1>
              <div style="font-size:14px; color:#475569;">تقرير المعلمين والطلاب - سجل التقييمات</div>
            </header>
            ${teachersHtml}
          </div>
        </body>
      </html>`;
  };

  const handleExportTeachersSummary = async () => {
    if (isExportingSummary) return;
    setIsExportingSummary(true);
    try {
      const response = await api.get("/admin/export/teachers-summary");
      const reportData = (response.data && response.data.reportData) || [];
      if (!reportData.length) {
        alert("لا توجد بيانات معلمين مجهزة للتصدير.");
        return;
      }

      const printHtml = buildTeachersSummaryPdfHtml(reportData);
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "-9999px";
      iframe.style.top = "-9999px";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      iframe.srcdoc = printHtml;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (err) {
          console.error("Print error:", err);
        }
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1000);
      };
    } catch (error) {
      console.error("Failed to export summary:", error);
    } finally {
      setIsExportingSummary(false);
    }
  };

  const buildTopStudentsPdfHtml = (reportData) => {
    const { topStudents = [], groupsLeaderboard = [] } = reportData;
    const topStudentsRows = topStudents
      .map((student, index) => {
        const teacherName = student.teacherId
          ? `${student.teacherId.firstName || ""} ${student.teacherId.lastName || ""}`.trim()
          : "—";
        const rankBadge =
          index === 0
            ? "🥇 الأول"
            : index === 1
              ? "🥈 الثاني"
              : index === 2
                ? "🥉 الثالث"
                : `#${index + 1}`;
        return `<tr><td style="text-align:center; font-weight:bold;">${rankBadge}</td><td style="font-weight:600;">${escapeHtml(student.firstName || "")} ${escapeHtml(student.lastName || "")}</td><td>${escapeHtml(teacherName)}</td><td style="text-align:center; font-weight:bold; color:#0f766e;">${escapeHtml(String(student.points || 0))} 🪙</td></tr>`;
      })
      .join("");
    const groupsHtml = groupsLeaderboard
      .map((group) => {
        const topList = (group.topStudents || [])
          .map(
            (student, index) =>
              `<li><strong>${index === 0 ? "🥇" : index === 1 ? "🥈" : "🥉"} ${escapeHtml(student.firstName || "")} ${escapeHtml(student.lastName || "")}</strong> (${escapeHtml(String(student.points || 0))} نقطة)</li>`,
          )
          .join("");
        return `<div class="group-card"><div class="group-title">${escapeHtml(group.groupName || "")} (المعلم: ${escapeHtml(group.teacherName || "")})</div><div class="group-points">إجمالي نقاط الحلقة: ${escapeHtml(String(group.totalGroupPoints || 0))} 🪙 | عدد الطلاب: ${escapeHtml(String(group.allStudentsCount || 0))}</div><ul class="top-list">${topList || "<li>لا يوجد طلاب مسجلين</li>"}</ul></div>`;
      })
      .join("");
    return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8" /><title>مسجد البدري لتحفيظ القرآن الكريم - لوحة الشرف</title><style>@page { size: A4; margin: 10mm; } body { font-family: "Segoe UI", Tahoma, Arial, sans-serif; color: #0f172a; margin: 0; padding: 10px; direction: rtl; } .report-header { text-align: center; border-bottom: 2px solid #0f766e; padding-bottom: 8px; margin-bottom: 15px; } .report-header h1 { color: #0f766e; margin: 0 0 4px 0; font-size: 20px; } .section-title { font-size: 15px; font-weight: bold; color: #0f766e; margin: 15px 0 8px 0; border-right: 4px solid #0f766e; padding-right: 8px; } table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 15px; } th, td { border: 1px solid #cbd5e1; padding: 6px 8px; } th { background: #f1f5f9; color: #334155; } .groups-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; } .group-card { border: 1px solid #cbd5e1; border-radius: 10px; padding: 8px 12px; background: #fafafa; break-inside: avoid; } .group-title { font-weight: bold; color: #0f766e; font-size: 13px; } .group-points { font-size: 11px; color: #64748b; margin-bottom: 6px; } .top-list { margin: 0; padding-right: 18px; font-size: 11px; }</style></head><body><div class="report-header"><h1>مسجد البدري لتحفيظ القرآن الكريم</h1><div style="font-size:14px; color:#475569;">لوحة شرف الأوائل وصدارة الحلقات القرآنية</div><div style="font-size:11px; color:#64748b;">تاريخ التصدير: ${new Date().toLocaleDateString("ar-EG")}</div></div><div class="section-title">🌟 قائمة الـ 20 الأوائل على مستوى الأكاديمية</div><table><thead><tr><th style="width: 15%;">الترتيب</th><th>اسم الطالب</th><th>المعلم</th><th style="width: 20%;">إجمالي النقاط</th></tr></thead><tbody>${topStudentsRows}</tbody></table><div><div class="section-title">👥 أوائل الحلقات والمجموعات القرآنية</div><div class="groups-grid">${groupsHtml}</div></div></body></html>`;
  };

  const handleExportTopStudents = async () => {
    if (isExportingTopStudents) return;
    setIsExportingTopStudents(true);
    try {
      const response = await api.get("/admin/export/top-students");
      const data = response.data?.data;
      if (
        !data ||
        (!data.topStudents?.length && !data.groupsLeaderboard?.length)
      ) {
        alert("لا توجد بيانات متاحة للتصدير.");
        return;
      }
      const iframe = document.createElement("iframe");
      Object.assign(iframe.style, {
        position: "fixed",
        right: "-9999px",
        top: "-9999px",
        width: "0",
        height: "0",
        border: "0",
      });
      document.body.appendChild(iframe);
      iframe.srcdoc = buildTopStudentsPdfHtml(data);
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (error) {
          console.error("Print error:", error);
        }
        window.setTimeout(() => iframe.parentNode?.removeChild(iframe), 1000);
      };
    } catch (error) {
      console.error("Failed to export top students:", error);
    } finally {
      setIsExportingTopStudents(false);
    }
  };

  const parseCsvLine = (line) => {
    const values = [];
    let current = "";
    let inQuotes = false;

    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];

      if (char === '"') {
        if (inQuotes && line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        values.push(current);
        current = "";
      } else {
        current += char;
      }
    }

    values.push(current);
    return values.map((value) => value.trim());
  };

  const parseParentEmails = (rawValue) => {
    if (!rawValue) {
      return { fatherEmail: "", motherEmail: "" };
    }

    const parts = String(rawValue)
      .split("|")
      .map((part) => part.trim())
      .filter(Boolean);

    return {
      fatherEmail: parts[0] || "",
      motherEmail: parts[1] || "",
    };
  };

  const normalizeStudentCredentials = (payload) => {
    if (Array.isArray(payload)) {
      return payload;
    }

    if (payload && typeof payload === "object") {
      const list =
        payload.students || payload.credentials || payload.data || [];
      if (Array.isArray(list)) {
        return list;
      }
    }

    if (typeof payload === "string") {
      const text = payload.replace(/^\uFEFF/, "").trim();
      if (!text) {
        return [];
      }

      if (text.startsWith("{") || text.startsWith("[")) {
        try {
          const parsed = JSON.parse(text);
          return normalizeStudentCredentials(parsed);
        } catch (error) {
          console.warn(
            "Failed to parse JSON credential export payload.",
            error,
          );
        }
      }

      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (lines.length <= 1) {
        return [];
      }

      return lines.slice(1).map((line) => {
        const [
          studentName = "",
          studentEmail = "",
          teacherName = "",
          parentEmails = "",
        ] = parseCsvLine(line);
        const { fatherEmail, motherEmail } = parseParentEmails(parentEmails);

        return {
          studentName,
          studentEmail,
          defaultPassword: "12121212",
          teacherName,
          fatherEmail,
          motherEmail,
        };
      });
    }

    return [];
  };

  const buildCredentialCardsHtml = (credentials) => {
    const cardsHtml = credentials
      .map((credential, index) => {
        const studentName = credential.studentName || "—";
        const studentEmail = credential.studentEmail || "—";
        const fatherEmail = String(credential.fatherEmail || "").trim();
        const motherEmail = String(credential.motherEmail || "").trim();
        const shouldShowFather = fatherEmail && fatherEmail !== "—";
        const shouldShowMother = motherEmail && motherEmail !== "—";
        const cardNumber = index + 1;

        return `
          <article class="credential-card">
            <div class="card-top">
              <div class="card-icon">✦</div>
              <div>
                <div class="academy-name">مسجد البدري لتحفيظ القرآن الكريم</div>
                <div class="academy-subtitle">بطاقة تعريف الطالب</div>
              </div>
            </div>
            <div class="card-body">
              <div class="card-field">
                <span>اسم الطالب</span>
                <strong>${escapeHtml(studentName)}</strong>
              </div>
              <div class="card-field">
                <span>إيميل الطالب</span>
                <strong>${escapeHtml(studentEmail)}</strong>
              </div>
              <div class="card-field">
                <span>كلمة المرور</span>
                <strong>${escapeHtml(credential.defaultPassword || "12121212")}</strong>
              </div>
              ${
                shouldShowFather
                  ? `
                <div class="card-field">
                  <span>إيميل الوالد</span>
                  <strong>${escapeHtml(fatherEmail)}</strong>
                </div>
              `
                  : ""
              }
              ${
                shouldShowMother
                  ? `
                <div class="card-field">
                  <span>إيميل الوالدة</span>
                  <strong>${escapeHtml(motherEmail)}</strong>
                </div>
              `
                  : ""
              }
            </div>
            <div class="card-footer">#${cardNumber}</div>
          </article>
        `;
      })
      .join("");

    return `<!DOCTYPE html>
      <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <title>بطاقات بيانات الطلاب</title>
          <style>
            @page { size: A4; margin: 0; }
            * { box-sizing: border-box; }
            body {
              margin: 0;
              font-family: "Segoe UI", Tahoma, Arial, sans-serif;
              background: #f5f5f0;
              color: #0f172a;
              padding: 10mm;
            }
            .page {
              width: 100%;
              min-height: 100vh;
              background: #fffdf7;
              border: 1px solid #c8a24f;
              border-radius: 20px;
              padding: 12mm;
            }
            .page-title {
              font-size: 22px;
              font-weight: 700;
              color: #0f766e;
              margin-bottom: 6mm;
              text-align: center;
            }
            .page-subtitle {
              font-size: 11px;
              color: #64748b;
              text-align: center;
              margin-bottom: 6mm;
            }
            .cards-grid {
              display: grid;
              grid-template-columns: repeat(2, minmax(0, 1fr));
              gap: 6mm;
            }
            .credential-card {
              border: 2px solid #0f766e;
              border-radius: 16px;
              padding: 5mm;
              background: linear-gradient(135deg, #fefefe 0%, #f7f3e8 100%);
              box-shadow: 0 6px 20px rgba(15, 23, 42, 0.08);
              page-break-inside: avoid;
              break-inside: avoid;
            }
            .card-top {
              display: flex;
              align-items: center;
              gap: 3mm;
              border-bottom: 1px solid #d8b46b;
              padding-bottom: 3mm;
              margin-bottom: 3mm;
            }
            .card-icon {
              width: 34px;
              height: 34px;
              border-radius: 50%;
              background: linear-gradient(135deg, #0f766e, #c8a24f);
              color: white;
              display: flex;
              justify-content: center;
              align-items: center;
              font-size: 18px;
              font-weight: 700;
            }
            .academy-name {
              font-size: 14px;
              font-weight: 700;
              color: #0f766e;
            }
            .academy-subtitle {
              font-size: 10px;
              color: #7c6a3e;
            }
            .card-body {
              display: grid;
              gap: 2.3mm;
            }
            .card-field {
              background: rgba(255, 255, 255, 0.8);
              border: 1px solid #e7dfc7;
              border-radius: 10px;
              padding: 2.2mm 3mm;
            }
            .card-field span {
              display: block;
              font-size: 8px;
              color: #7c6a3e;
              margin-bottom: 1mm;
              text-transform: uppercase;
              letter-spacing: 0.04em;
            }
            .card-field strong {
              display: block;
              font-size: 11px;
              color: #0f172a;
              word-break: break-word;
            }
            .card-footer {
              margin-top: 3mm;
              font-size: 9px;
              color: #64748b;
              text-align: left;
            }
            @media print {
              body {
                background: white;
                padding: 0;
              }
              .page {
                border: none;
                border-radius: 0;
                box-shadow: none;
              }
            }
          </style>
        </head>
        <body>
          <div class="page">
            <div class="page-title">بطاقات بيانات الدخول للطلاب</div>
            <div class="page-subtitle">نسخة طباعة جاهزة - مناسبة للقطع والحفظ كملف PDF</div>
            <div class="cards-grid">${cardsHtml}</div>
          </div>
        </body>
      </html>`;
  };

  const handleExportCredentials = async () => {
    if (isExportingCredentials) {
      return;
    }

    setIsExportingCredentials(true);

    try {
      const response = await api.get("/admin/export/students-credentials", {
        responseType: "text",
      });

      const credentials = normalizeStudentCredentials(response.data);

      if (!credentials.length) {
        console.warn("No student credential data was returned.");
        return;
      }

      const printHtml = buildCredentialCardsHtml(credentials);
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.right = "-9999px";
      iframe.style.top = "-9999px";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      document.body.appendChild(iframe);

      iframe.srcdoc = printHtml;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (printError) {
          console.error("Failed to trigger print dialog:", printError);
        }

        setTimeout(() => {
          if (iframe.parentNode) {
            iframe.parentNode.removeChild(iframe);
          }
        }, 1000);
      };
    } catch (error) {
      console.error("Failed to export student credentials:", error);
    } finally {
      window.setTimeout(() => {
        setIsExportingCredentials(false);
      }, 800);
    }
  };

  const handleUpdateStudent = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;

    try {
      const payload = {
        firstName: editingStudent.firstName,
        lastName: editingStudent.lastName,
        email: editingStudent.email,
        phone: editingStudent.phone,
        parentPhone: editingStudent.parentPhone ?? "",
        ageOrGrade: editingStudent.ageOrGrade ?? "",
        gender: editingStudent.gender ?? "",
        competitionCode: editingStudent.competitionCode ?? "",
        teacherId: editingStudent.teacherId || undefined,
        groupId: editingStudent.groupId ?? "",
        parentId: editingStudent.parentId ?? "",
      };

      if (editingStudent.password) {
        payload.password = editingStudent.password;
      }

      const response = await api.put(
        `/admin/users/students/${editingStudent._id}`,
        payload,
      );

      const updatedStudent =
        response.data.user || response.data.student || editingStudent;

      setStudents((prev) =>
        prev.map((student) =>
          student._id === updatedStudent._id ? updatedStudent : student,
        ),
      );
      setStudentUpdateStatus("تم تحديث بيانات الطالب بنجاح.");
      setIsStudentEditModalOpen(false);
      setEditingStudent(null);
    } catch (error) {
      setStudentUpdateStatus(
        getApiErrorMessage(error, "غير قادر على تحديث بيانات الطالب."),
      );
    }
  };

  // ---- Teacher Edit handlers ----
  const openTeacherEditModal = (teacher) => {
    setEditingTeacher({
      firstName: teacher.firstName || "",
      lastName: teacher.lastName || "",
      email: teacher.email || "",
      phone: teacher.phone || "",
      password: "",
      _id: teacher._id,
    });
    setIsTeacherEditModalOpen(true);
  };

  const handleEditingTeacherChange = (field, value) => {
    setEditingTeacher((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleUpdateTeacher = async (e) => {
    e.preventDefault();
    if (!editingTeacher) return;

    try {
      const payload = {};
      if (editingTeacher.firstName !== undefined)
        payload.firstName = editingTeacher.firstName;
      if (editingTeacher.lastName !== undefined)
        payload.lastName = editingTeacher.lastName;
      if (editingTeacher.email !== undefined)
        payload.email = editingTeacher.email;
      if (editingTeacher.phone !== undefined)
        payload.phone = editingTeacher.phone;
      if (editingTeacher.password) payload.password = editingTeacher.password;

      const response = await api.put(
        `/admin/users/teachers/${editingTeacher._id}`,
        payload,
      );

      const updatedTeacher = response.data.user || editingTeacher;

      setTeachers((prev) =>
        prev.map((teacher) =>
          teacher._id === updatedTeacher._id ? updatedTeacher : teacher,
        ),
      );
      setIsTeacherEditModalOpen(false);
      setEditingTeacher(null);
    } catch (error) {
      console.error("Failed to update teacher:", error);
    }
  };

  // ---- Parent Edit handlers ----
  const openParentEditModal = (parent) => {
    const normalizeId = (value) => String(value?._id || value);
    const currentChildrenIds = (parent.childrenIds || []).map((id) =>
      normalizeId(id),
    );

    setEditingParent({
      firstName: parent.firstName || "",
      lastName: parent.lastName || "",
      email: parent.email || "",
      phone: parent.phone || "",
      password: "",
      _id: parent._id,
      childrenIds: currentChildrenIds,
    });
    setIsParentEditModalOpen(true);
  };

  const handleEditingParentChange = (field, value) => {
    setEditingParent((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleToggleEditParentChild = (studentId) => {
    setEditingParent((prev) => {
      if (!prev) return prev;
      const current = prev.childrenIds || [];
      return {
        ...prev,
        childrenIds: current.includes(studentId)
          ? current.filter((id) => id !== studentId)
          : [...current, studentId],
      };
    });
  };

  const handleUpdateParent = async (e) => {
    e.preventDefault();
    if (!editingParent) return;

    try {
      const payload = {};
      if (editingParent.firstName !== undefined)
        payload.firstName = editingParent.firstName;
      if (editingParent.lastName !== undefined)
        payload.lastName = editingParent.lastName;
      if (editingParent.email !== undefined)
        payload.email = editingParent.email;
      if (editingParent.phone !== undefined)
        payload.phone = editingParent.phone;
      if (editingParent.password) payload.password = editingParent.password;
      if (editingParent.childrenIds)
        payload.childrenIds = editingParent.childrenIds;

      const response = await api.put(
        `/admin/users/parents/${editingParent._id}`,
        payload,
      );

      const updatedParent = response.data.user || editingParent;

      setParents((prev) =>
        prev.map((parent) =>
          parent._id === updatedParent._id ? updatedParent : parent,
        ),
      );
      setIsParentEditModalOpen(false);
      setEditingParent(null);
    } catch (error) {
      console.error("Failed to update parent:", error);
    }
  };

  const handleDeleteUser = async (userId, role) => {
    const confirmed = window.confirm(
      "هل أنت متأكد من حذف هذا الحساب نهائياً من قاعدة البيانات؟",
    );
    if (!confirmed) return;

    try {
      await api.delete(`/admin/users/${userId}`);

      if (role === "Teacher") {
        setTeachers((prev) => prev.filter((user) => user._id !== userId));
      } else if (role === "Parent") {
        setParents((prev) => prev.filter((user) => user._id !== userId));
      } else if (role === "Student") {
        setStudents((prev) => prev.filter((user) => user._id !== userId));
      }
    } catch (error) {
      console.error("Failed to delete user:", error);
    }
  };

  const filteredGroupStudents = selectedGroupTeacher
    ? students.filter(
        (student) => String(student.teacherId) === selectedGroupTeacher,
      )
    : [];

  const filteredGroupStudentsBySearch = filteredGroupStudents.filter(
    (student) => {
      if (!studentSearchQuery || studentSearchQuery.trim() === "") return true;
      const full = `${student.firstName} ${student.lastName}`.toLowerCase();
      return full.includes(studentSearchQuery.trim().toLowerCase());
    },
  );

  const filteredParentStudents = students.filter((student) => {
    if (!parentStudentSearchQuery || parentStudentSearchQuery.trim() === "")
      return true;
    const full = `${student.firstName} ${student.lastName}`.toLowerCase();
    return full.includes(parentStudentSearchQuery.trim().toLowerCase());
  });

  const filteredStudentManagement = students.filter((student) => {
    if (
      !studentManagementSearchQuery ||
      studentManagementSearchQuery.trim() === ""
    )
      return true;
    const full =
      `${student.firstName} ${student.lastName} ${student.email}`.toLowerCase();
    return full.includes(studentManagementSearchQuery.trim().toLowerCase());
  });

  const filteredTeacherEdit = teachers.filter((teacher) => {
    if (!teacherEditSearchQuery || teacherEditSearchQuery.trim() === "")
      return true;
    const full =
      `${teacher.firstName} ${teacher.lastName} ${teacher.email}`.toLowerCase();
    return full.includes(teacherEditSearchQuery.trim().toLowerCase());
  });

  const filteredParentEdit = parents.filter((parent) => {
    if (!parentEditSearchQuery || parentEditSearchQuery.trim() === "")
      return true;
    const full =
      `${parent.firstName} ${parent.lastName} ${parent.email}`.toLowerCase();
    return full.includes(parentEditSearchQuery.trim().toLowerCase());
  });

  const filteredEvaluations = adminEvaluations.filter((item) => {
    const query = evaluationSearchQuery.trim().toLowerCase();
    if (!query) return true;
    const studentName = `${item.studentId?.firstName || ""} ${item.studentId?.lastName || ""} ${item.studentId?.email || ""}`;
    const teacherName = `${item.teacherId?.firstName || ""} ${item.teacherId?.lastName || ""} ${item.teacherId?.email || ""}`;
    return `${studentName} ${teacherName}`.toLowerCase().includes(query);
  });

  const showUserCreationPanel = ["teachers", "students", "parents"].includes(
    activeTab,
  );

  const isNavigationItemActive = (item) =>
    item.path
      ? location.pathname === item.path
      : activeTab === item.key && location.pathname === "/admin";

  const handleNavigationItemClick = (item) => {
    if (item.path) {
      navigate(item.path);
      return;
    }

    setActiveTab(item.key);
  };

  return (
    <div className="min-h-screen w-full min-w-0 bg-gray-50 text-slate-800">
      <Navbar role={user?.role} />
      <div className="w-full max-w-full mx-auto px-4 py-6">
        <div className="flex min-w-0 flex-col gap-6 lg:flex-row lg:items-start">
          <aside className="sticky top-2 z-10 w-full rounded-3xl border border-slate-200 bg-white p-4 shadow-sm lg:top-4 lg:w-72 lg:shrink-0 lg:p-5">
            <h2 className="mb-3 hidden text-sm font-bold text-slate-500 lg:block">
              التنقل الإداري
            </h2>
            <nav
              aria-label="قائمة الإدارة"
              className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-5 lg:overflow-visible lg:pb-0"
            >
              {navigationGroups.map((group) => (
                <div
                  key={group.label}
                  className="flex shrink-0 gap-2 lg:flex-col lg:gap-1"
                >
                  <h3 className="hidden px-3 pb-1 pt-2 text-xs font-semibold text-slate-400 lg:block">
                    {group.label}
                  </h3>
                  {group.items.map((item) => {
                    const isActive = isNavigationItemActive(item);
                    return (
                      <button
                        key={item.key || item.path}
                        type="button"
                        onClick={() => handleNavigationItemClick(item)}
                        aria-current={isActive ? "page" : undefined}
                        className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition lg:w-full ${
                          isActive
                            ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        }`}
                      >
                        <span aria-hidden="true" className="text-base">
                          {item.icon}
                        </span>
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 flex-1 space-y-8">
            <AnnouncementsBanner />
            <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <article className="rounded-[32px] border border-slate-200 bg-gradient-to-br from-emerald-50 via-white to-cyan-50 p-6 shadow-[0_25px_60px_-30px_rgba(14,116,144,0.4)]">
                <p className="text-sm font-semibold text-slate-500">
                  إجمالي الطلاب
                </p>
                <h2 className="mt-3 text-3xl font-extrabold text-slate-900">
                  {students.length}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  عدد الطلاب المسجلين في النظام.
                </p>
              </article>
              <article className="rounded-[32px] border border-slate-200 bg-gradient-to-br from-cyan-50 via-white to-emerald-50 p-6 shadow-[0_25px_60px_-30px_rgba(20,184,166,0.35)]">
                <p className="text-sm font-semibold text-slate-500">
                  إجمالي المعلمين
                </p>
                <h2 className="mt-3 text-3xl font-extrabold text-slate-900">
                  {teachers.length}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  عدد المعلمين النشطين.
                </p>
              </article>
              <article className="rounded-[32px] border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-emerald-100 p-6 shadow-[0_25px_60px_-30px_rgba(16,185,129,0.3)]">
                <p className="text-sm font-semibold text-slate-500">
                  إجمالي المجموعات
                </p>
                <h2 className="mt-3 text-3xl font-extrabold text-slate-900">
                  {groups.length}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  عدد المجموعات التي تم إنشاؤها.
                </p>
              </article>
              <article className="rounded-[32px] border border-slate-200 bg-gradient-to-br from-cyan-50 via-white to-slate-100 p-6 shadow-[0_25px_60px_-30px_rgba(20,184,166,0.25)]">
                <p className="text-sm font-semibold text-slate-500">
                  إجمالي أولياء الأمور
                </p>
                <h2 className="mt-3 text-3xl font-extrabold text-slate-900">
                  {parents.length}
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  عدد أولياء الأمور المرتبطين بالطلاب.
                </p>
              </article>
            </section>

            {showUserCreationPanel && (
              <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm mb-8">
                <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <h1 className="text-2xl font-semibold text-slate-900">
                      إنشاء مستخدم جديد
                    </h1>
                    <p className="text-sm text-slate-500">
                      أنشئ معلمين، طلاب أو أولياء أمور بسهولة من هنا.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleExportCredentials}
                      disabled={isExportingCredentials}
                      className="inline-flex items-center justify-center rounded-2xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-emerald-400"
                    >
                      {isExportingCredentials
                        ? "جاري تحضير ملف PDF..."
                        : "تصدير بيانات الدخول"}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportTeachersSummary}
                      disabled={isExportingSummary}
                      className="inline-flex items-center justify-center rounded-2xl bg-quran-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-quran-800 disabled:cursor-not-allowed disabled:bg-quran-400"
                    >
                      {isExportingSummary
                        ? "جاري تحضير تقرير PDF..."
                        : "📑 تقرير المعلمين والطلاب (PDF)"}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportTopStudents}
                      disabled={isExportingTopStudents}
                      className="inline-flex items-center justify-center rounded-2xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-amber-400"
                    >
                      {isExportingTopStudents
                        ? "جاري تحضير الملف..."
                        : "🏆 لوحة شرف الأوائل (PDF)"}
                    </button>
                  </div>
                </div>
                <form className="space-y-4" onSubmit={handleCreateUser}>
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="space-y-2 text-sm text-slate-700">
                      دور المستخدم
                      <select
                        value={userType}
                        onChange={(e) => setUserType(e.target.value)}
                        className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"
                      >
                        <option value="Teacher">معلم</option>
                        <option value="Student">طالب</option>
                        <option value="Parent">ولي أمر</option>
                      </select>
                    </label>
                    <label className="space-y-2 text-sm text-slate-700">
                      الاسم الأول
                      <input
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        placeholder="الاسم الأول"
                      />
                    </label>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="space-y-2 text-sm text-slate-700">
                      الاسم الأخير
                      <input
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        placeholder="الاسم الأخير"
                      />
                    </label>
                    <label className="space-y-2 text-sm text-slate-700">
                      البريد الإلكتروني
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        placeholder="معلم@مثال.com"
                      />
                    </label>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="space-y-2 text-sm text-slate-700">
                      كلمة المرور
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        placeholder="كلمة مرور آمنة"
                      />
                    </label>
                    <label className="space-y-2 text-sm text-slate-700">
                      الهاتف (اختياري)
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        placeholder="مثال: +966512345678"
                      />
                    </label>
                  </div>
                  {userType === "Student" && (
                    <div className="grid gap-4 md:grid-cols-1">
                      <label className="space-y-2 text-sm text-slate-700">
                        تعيين معلم
                        <select
                          value={selectedStudentTeacher}
                          onChange={(e) =>
                            setSelectedStudentTeacher(e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"
                        >
                          {teachers.length === 0 ? (
                            <option value="">لا يوجد معلم متاح</option>
                          ) : (
                            teachers.map((teacher) => (
                              <option key={teacher._id} value={teacher._id}>
                                {`${teacher.firstName} ${teacher.lastName}`}
                              </option>
                            ))
                          )}
                        </select>
                      </label>
                    </div>
                  )}
                  {userType === "Parent" && (
                    <div className="space-y-4 text-sm text-slate-700">
                      <span>اختر أبناء / طلاب الوصي</span>
                      <input
                        type="text"
                        value={parentStudentSearchQuery}
                        onChange={(e) =>
                          setParentStudentSearchQuery(e.target.value)
                        }
                        placeholder="ابحث عن اسم الطالب..."
                        className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm shadow-sm transition duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-400"
                      />

                      <div className="flex flex-wrap gap-2">
                        {selectedParentChildren
                          .map((id) => students.find((s) => s._id === id))
                          .filter(Boolean)
                          .map((student) => (
                            <span
                              key={student._id}
                              className="inline-flex items-center gap-2 rounded-full bg-quran-50 border border-quran-200 px-3 py-1 text-sm text-quran-800"
                            >
                              {student.firstName} {student.lastName}
                              <button
                                type="button"
                                onClick={() =>
                                  removeSelectedParentChild(student._id)
                                }
                                className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-quran-600 text-white text-xs"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                      </div>

                      <div className="grid gap-2 rounded-2xl border border-slate-300 bg-slate-50 p-4 max-h-72 overflow-y-auto">
                        {students.length === 0 ? (
                          <p className="text-sm text-slate-500">
                            لا يوجد طلاب مسجلين بعد
                          </p>
                        ) : filteredParentStudents.length === 0 ? (
                          <p className="text-sm text-slate-500">
                            لا يوجد طلاب يطابقون البحث
                          </p>
                        ) : (
                          filteredParentStudents.map((student) => {
                            const selected = selectedParentChildren.includes(
                              student._id,
                            );
                            const labelClass = `inline-flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${selected ? "border-quran-500 bg-quran-50" : "border-slate-200 bg-white"}`;
                            return (
                              <label key={student._id} className={labelClass}>
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() =>
                                    handleToggleParentChild(student._id)
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-quran-600"
                                />
                                <span>{`${student.firstName} ${student.lastName}`}</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-4">
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center rounded-2xl bg-quran-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-quran-700"
                    >
                      أنشئ {getArabicRole(userType)}
                    </button>
                    {userStatus && (
                      <span className="text-sm text-quran-700">
                        {userStatus}
                      </span>
                    )}
                  </div>
                </form>
              </section>
            )}

            {activeTab === "groups" && (
              <>
                <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
                  <div className="mb-6">
                    <h2 className="text-2xl font-semibold text-slate-900">
                      متابعة مشاهدات الطلاب لدروس الأسبوع
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      متابعة نسبة مشاهدة كل طالب للدرس الحالي مع آخر موعد تم فيه
                      المشاهدة.
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-4 py-3 text-right font-semibold text-slate-700">
                            اسم الحلقة
                          </th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-700">
                            اسم الطالب
                          </th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-700">
                            الدرس الحالي
                          </th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-700">
                            نسبة المشاهدة
                          </th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-700">
                            الحالة
                          </th>
                          <th className="px-4 py-3 text-right font-semibold text-slate-700">
                            آخر مشاهدة
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {lessonWatchTracker.length === 0 ? (
                          <tr>
                            <td
                              colSpan="6"
                              className="px-4 py-8 text-center text-slate-500"
                            >
                              لا توجد بيانات متابعة حتى الآن.
                            </td>
                          </tr>
                        ) : (
                          lessonWatchTracker.map((entry) => {
                            const barColor =
                              entry.watchPercentage >= 75
                                ? "bg-emerald-500"
                                : entry.watchPercentage > 0
                                  ? "bg-amber-400"
                                  : "bg-slate-300";
                            return (
                              <tr
                                key={`${entry.groupId}-${entry.studentId}`}
                                className="bg-white"
                              >
                                <td className="px-4 py-3 font-medium text-slate-800">
                                  {entry.groupName}
                                </td>
                                <td className="px-4 py-3 font-medium text-slate-800">
                                  {entry.studentName}
                                </td>
                                <td className="px-4 py-3 text-slate-700">
                                  {entry.currentLessonTitle}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2">
                                    <div className="h-2.5 w-28 overflow-hidden rounded-full bg-slate-200">
                                      <div
                                        className={`h-full rounded-full ${barColor}`}
                                        style={{
                                          width: `${Math.min(100, entry.watchPercentage || 0)}%`,
                                        }}
                                      />
                                    </div>
                                    <span className="text-xs font-bold text-slate-700">
                                      {Math.round(entry.watchPercentage || 0)}%
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold ${
                                      entry.watchPercentage >= 75
                                        ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                                        : entry.watchPercentage > 0
                                          ? "border-amber-200 bg-amber-100 text-amber-800"
                                          : "border-slate-200 bg-slate-100 text-slate-700"
                                    }`}
                                  >
                                    {entry.status}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-slate-600">
                                  {entry.lastWatchedAt
                                    ? new Date(
                                        entry.lastWatchedAt,
                                      ).toLocaleString("ar-EG")
                                    : "—"}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="text-2xl font-semibold text-slate-900">
                        أنشئ مجموعة
                      </h2>
                      <p className="text-sm text-slate-500">
                        قم بتعيين معلم وحدد الطلاب للمجموعة الجديدة.
                      </p>
                    </div>
                  </div>
                  <form className="space-y-4" onSubmit={handleCreateGroup}>
                    <label className="space-y-2 text-sm text-slate-700">
                      اسم المجموعة
                      <input
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        placeholder="مثال: مجموعة القرآن الصباحية"
                      />
                    </label>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2 text-sm text-slate-700">
                        معلم
                        <select
                          value={selectedGroupTeacher}
                          onChange={(e) =>
                            setSelectedGroupTeacher(e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"
                        >
                          {teachers.length === 0 ? (
                            <option value="">لا يوجد معلم متاح</option>
                          ) : (
                            teachers.map((teacher) => (
                              <option key={teacher._id} value={teacher._id}>
                                {`${teacher.firstName} ${teacher.lastName}`}
                              </option>
                            ))
                          )}
                        </select>
                      </label>
                      <div className="space-y-2 text-sm text-slate-700">
                        <span>الطلاب</span>
                        <input
                          type="text"
                          value={studentSearchQuery}
                          onChange={(e) =>
                            setStudentSearchQuery(e.target.value)
                          }
                          placeholder="ابحث عن اسم الطالب..."
                          className="w-full mb-3 rounded-2xl border border-slate-300 bg-white px-4 py-2 text-sm shadow-sm transition duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-400"
                        />

                        <div className="mb-3 flex flex-wrap gap-2">
                          {selectedGroupStudents
                            .map((id) => students.find((s) => s._id === id))
                            .filter(Boolean)
                            .map((student) => (
                              <span
                                key={student._id}
                                className="inline-flex items-center gap-2 rounded-full bg-quran-50 border border-quran-200 px-3 py-1 text-sm text-quran-800"
                              >
                                {student.firstName} {student.lastName}
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeSelectedGroupStudent(student._id)
                                  }
                                  className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-quran-600 text-white text-xs"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                        </div>

                        <div className="grid gap-2 rounded-2xl border border-slate-300 bg-slate-50 p-4 max-h-72 overflow-y-auto">
                          {selectedGroupTeacher === "" ? (
                            <p className="text-sm text-slate-500">
                              اختر معلمًا أولاً لرؤية الطلاب
                            </p>
                          ) : filteredGroupStudentsBySearch.length === 0 ? (
                            <p className="text-sm text-slate-500">
                              لا يوجد طلاب مرتبطين بهذا المعلم
                            </p>
                          ) : (
                            filteredGroupStudentsBySearch.map((student) => {
                              const selected = selectedGroupStudents.includes(
                                student._id,
                              );
                              const labelClass = `inline-flex items-center gap-3 rounded-2xl px-4 py-3 text-sm ${selected ? "border-quran-500 bg-quran-50" : "border-slate-200 bg-white"}`;
                              return (
                                <label key={student._id} className={labelClass}>
                                  <input
                                    type="checkbox"
                                    checked={selected}
                                    onChange={() =>
                                      handleToggleGroupStudent(student._id)
                                    }
                                    className="h-4 w-4 rounded border-slate-300 text-quran-600"
                                  />
                                  <span>{`${student.firstName} ${student.lastName}`}</span>
                                </label>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center rounded-2xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-700"
                      >
                        أنشئ مجموعة
                      </button>
                      {groupStatus && (
                        <span className="text-sm text-slate-700">
                          {groupStatus}
                        </span>
                      )}
                    </div>
                  </form>
                </section>
              </>
            )}

            {/* ========== Teacher Management Section ========== */}
            {activeTab === "teachers" && (
              <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-2xl font-semibold text-slate-900">
                        إدارة المعلمين
                      </h2>
                      <span className="inline-flex items-center rounded-full bg-quran-100 px-3 py-1 text-xs font-semibold text-quran-700">
                        {teachers.length} معلم
                      </span>
                    </div>
                    <p className="text-sm text-slate-500">
                      حرر بيانات المعلمين المسجلين.
                    </p>
                  </div>
                  <input
                    type="text"
                    value={teacherEditSearchQuery}
                    onChange={(e) => setTeacherEditSearchQuery(e.target.value)}
                    placeholder="ابحث عن معلم بالاسم أو البريد الإلكتروني..."
                    className="w-full max-w-sm rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm shadow-sm transition duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-400"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600">
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          الاسم
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          البريد الإلكتروني
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          الهاتف
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          إجراءات
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredTeacherEdit.length === 0 ? (
                        <tr>
                          <td
                            colSpan="4"
                            className="px-4 py-6 text-center text-slate-500"
                          >
                            لا يوجد معلمين مطابقين للبحث.
                          </td>
                        </tr>
                      ) : (
                        filteredTeacherEdit.map((teacher) => (
                          <tr key={teacher._id}>
                            <td className="px-4 py-3">
                              {teacher.firstName} {teacher.lastName}
                            </td>
                            <td className="px-4 py-3">{teacher.email}</td>
                            <td className="px-4 py-3">
                              {teacher.phone || "—"}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => openTeacherEditModal(teacher)}
                                  className="rounded-2xl bg-quran-600 px-4 py-2 text-sm font-semibold text-white hover:bg-quran-700"
                                >
                                  تحرير
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteUser(teacher._id, "Teacher")
                                  }
                                  className="rounded-2xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                                >
                                  حذف
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ========== Parent Management Section ========== */}
            {activeTab === "parents" && (
              <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-2xl font-semibold text-slate-900">
                        إدارة أولياء الأمور
                      </h2>
                      <span className="inline-flex items-center rounded-full bg-quran-100 px-3 py-1 text-xs font-semibold text-quran-700">
                        {parents.length} ولي أمر
                      </span>
                    </div>
                    <p className="text-sm text-slate-500">
                      حرر بيانات أولياء الأمور المسجلين.
                    </p>
                  </div>
                  <input
                    type="text"
                    value={parentEditSearchQuery}
                    onChange={(e) => setParentEditSearchQuery(e.target.value)}
                    placeholder="ابحث عن ولي أمر بالاسم أو البريد الإلكتروني..."
                    className="w-full max-w-sm rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm shadow-sm transition duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-400"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600">
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          الاسم
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          البريد الإلكتروني
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          الهاتف
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          الأبناء
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          إجراءات
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredParentEdit.length === 0 ? (
                        <tr>
                          <td
                            colSpan="5"
                            className="px-4 py-6 text-center text-slate-500"
                          >
                            لا يوجد أولياء أمور مطابقين للبحث.
                          </td>
                        </tr>
                      ) : (
                        filteredParentEdit.map((parent) => {
                          const parentChildren = (parent.childrenIds || [])
                            .map((id) => {
                              const sid = String(id?._id || id);
                              return students.find((s) => s._id === sid);
                            })
                            .filter(Boolean);
                          return (
                            <tr key={parent._id}>
                              <td className="px-4 py-3">
                                {parent.firstName} {parent.lastName}
                              </td>
                              <td className="px-4 py-3">{parent.email}</td>
                              <td className="px-4 py-3">
                                {parent.phone || "—"}
                              </td>
                              <td className="px-4 py-3">
                                {parentChildren.length > 0
                                  ? parentChildren
                                      .map(
                                        (s) => `${s.firstName} ${s.lastName}`,
                                      )
                                      .join("، ")
                                  : "—"}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openParentEditModal(parent)}
                                    className="rounded-2xl bg-quran-600 px-4 py-2 text-sm font-semibold text-white hover:bg-quran-700"
                                  >
                                    تحرير
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteUser(parent._id, "Parent")
                                    }
                                    className="rounded-2xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                                  >
                                    حذف
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ========== Student Management Section ========== */}
            {activeTab === "students" && (
              <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-2xl font-semibold text-slate-900">
                        إدارة الطلاب
                      </h2>
                      <span className="inline-flex items-center rounded-full bg-quran-100 px-3 py-1 text-xs font-semibold text-quran-700">
                        {filteredStudentManagement.length} / {students.length}{" "}
                        طالب
                      </span>
                    </div>
                    <p className="text-sm text-slate-500">
                      حرر المعلم والمجموعة وولي الأمر لكل طالب مسجل.
                    </p>
                  </div>
                  <input
                    type="text"
                    value={studentManagementSearchQuery}
                    onChange={(e) =>
                      setStudentManagementSearchQuery(e.target.value)
                    }
                    placeholder="ابحث عن طالب بالاسم أو البريد الإلكتروني..."
                    className="w-full max-w-sm rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm shadow-sm transition duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-100 focus:border-emerald-400"
                  />
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600">
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          الاسم
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          البريد الإلكتروني
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          المعلم الحالي
                        </th>
                        <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                          إجراءات
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredStudentManagement.length === 0 ? (
                        <tr>
                          <td
                            colSpan="4"
                            className="px-4 py-6 text-center text-slate-500"
                          >
                            لا يوجد طلاب مطابقين للبحث.
                          </td>
                        </tr>
                      ) : (
                        filteredStudentManagement.map((student) => {
                          const teacher = teachers.find(
                            (t) => String(t._id) === String(student.teacherId),
                          );
                          return (
                            <tr key={student._id}>
                              <td className="px-4 py-3">
                                {student.firstName} {student.lastName}
                              </td>
                              <td className="px-4 py-3">{student.email}</td>
                              <td className="px-4 py-3">
                                {teacher
                                  ? `${teacher.firstName} ${teacher.lastName}`
                                  : "غير معين"}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openStudentEditModal(student)
                                    }
                                    className="rounded-2xl bg-quran-600 px-4 py-2 text-sm font-semibold text-white hover:bg-quran-700"
                                  >
                                    تحرير
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteUser(student._id, "Student")
                                    }
                                    className="rounded-2xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                                  >
                                    حذف
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* ===== Teacher Edit Modal ===== */}
            {isTeacherEditModalOpen && editingTeacher && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
                  <div className="mb-6 flex items-center justify-between">
                    <div>
                      <h3 className="text-xl font-semibold text-slate-900">
                        تحرير بيانات المعلم
                      </h3>
                      <p className="text-sm text-slate-500">
                        عدِّل المعلومات الأساسية للمعلم. اترك كلمة المرور فارغة
                        للإبقاء عليها كما هي.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsTeacherEditModalOpen(false);
                        setEditingTeacher(null);
                      }}
                      className="text-slate-500 hover:text-slate-900"
                    >
                      إغلاق
                    </button>
                  </div>

                  <form onSubmit={handleUpdateTeacher} className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2 text-sm text-slate-700">
                        الاسم الأول
                        <input
                          value={editingTeacher.firstName}
                          onChange={(e) =>
                            handleEditingTeacherChange(
                              "firstName",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="الاسم الأول"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-700">
                        الاسم الأخير
                        <input
                          value={editingTeacher.lastName}
                          onChange={(e) =>
                            handleEditingTeacherChange(
                              "lastName",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="الاسم الأخير"
                        />
                      </label>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2 text-sm text-slate-700">
                        البريد الإلكتروني
                        <input
                          type="email"
                          value={editingTeacher.email}
                          onChange={(e) =>
                            handleEditingTeacherChange("email", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="معلم@مثال.com"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-700">
                        الهاتف
                        <input
                          type="tel"
                          value={editingTeacher.phone}
                          onChange={(e) =>
                            handleEditingTeacherChange("phone", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="مثال: +966512345678"
                        />
                      </label>
                    </div>
                    <div className="grid gap-4 md:grid-cols-1">
                      <label className="space-y-2 text-sm text-slate-700">
                        كلمة المرور الجديدة (اتركها فارغة للإبقاء على الحالية)
                        <input
                          type="password"
                          value={editingTeacher.password}
                          onChange={(e) =>
                            handleEditingTeacherChange(
                              "password",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="كلمة مرور جديدة"
                        />
                      </label>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setIsTeacherEditModalOpen(false);
                          setEditingTeacher(null);
                        }}
                        className="rounded-2xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="rounded-2xl bg-quran-600 px-5 py-3 text-sm font-semibold text-white hover:bg-quran-700"
                      >
                        حفظ التغييرات
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ===== Parent Edit Modal ===== */}
            {isParentEditModalOpen && editingParent && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
                  <div className="mb-6 flex items-center justify-between">
                    <div>
                      <h3 className="text-xl font-semibold text-slate-900">
                        تحرير بيانات ولي الأمر
                      </h3>
                      <p className="text-sm text-slate-500">
                        عدِّل المعلومات الأساسية وأبناء ولي الأمر.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsParentEditModalOpen(false);
                        setEditingParent(null);
                      }}
                      className="text-slate-500 hover:text-slate-900"
                    >
                      إغلاق
                    </button>
                  </div>

                  <form
                    onSubmit={handleUpdateParent}
                    className="space-y-4"
                    noValidate
                  >
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2 text-sm text-slate-700">
                        الاسم الأول
                        <input
                          value={editingParent.firstName}
                          onChange={(e) =>
                            handleEditingParentChange(
                              "firstName",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="الاسم الأول"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-700">
                        الاسم الأخير
                        <input
                          value={editingParent.lastName}
                          onChange={(e) =>
                            handleEditingParentChange(
                              "lastName",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="الاسم الأخير"
                        />
                      </label>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2 text-sm text-slate-700">
                        البريد الإلكتروني
                        <input
                          type="text"
                          value={editingParent.email}
                          onChange={(e) =>
                            handleEditingParentChange("email", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="وليأمر@مثال.com"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-700">
                        الهاتف
                        <input
                          type="tel"
                          value={editingParent.phone}
                          onChange={(e) =>
                            handleEditingParentChange("phone", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="مثال: +966512345678"
                        />
                      </label>
                    </div>
                    <div className="grid gap-4 md:grid-cols-1">
                      <label className="space-y-2 text-sm text-slate-700">
                        كلمة المرور الجديدة (اتركها فارغة للإبقاء على الحالية)
                        <input
                          type="password"
                          value={editingParent.password}
                          onChange={(e) =>
                            handleEditingParentChange(
                              "password",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="كلمة مرور جديدة"
                        />
                      </label>
                    </div>

                    {/* Children checkboxes in edit modal */}
                    <div className="space-y-2 text-sm text-slate-700">
                      <span>الأبناء / الطلاب المرتبطون</span>
                      <div className="grid gap-2 rounded-2xl border border-slate-300 bg-slate-50 p-4 max-h-72 overflow-y-auto">
                        {students.length === 0 ? (
                          <p className="text-sm text-slate-500">
                            لا يوجد طلاب مسجلين بعد
                          </p>
                        ) : (
                          students.map((student) => {
                            const selected = (
                              editingParent.childrenIds || []
                            ).includes(student._id);
                            const labelClass = `inline-flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${selected ? "border-quran-500 bg-quran-50" : "border-slate-200 bg-white"}`;
                            return (
                              <label key={student._id} className={labelClass}>
                                <input
                                  type="checkbox"
                                  checked={selected}
                                  onChange={() =>
                                    handleToggleEditParentChild(student._id)
                                  }
                                  className="h-4 w-4 rounded border-slate-300 text-quran-600"
                                />
                                <span>{`${student.firstName} ${student.lastName}`}</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setIsParentEditModalOpen(false);
                          setEditingParent(null);
                        }}
                        className="rounded-2xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="rounded-2xl bg-quran-600 px-5 py-3 text-sm font-semibold text-white hover:bg-quran-700"
                      >
                        حفظ التغييرات
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* ===== Student Edit Modal ===== */}
            {isStudentEditModalOpen && editingStudent && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
                <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
                  <div className="mb-6 flex items-center justify-between">
                    <div>
                      <h3 className="text-xl font-semibold text-slate-900">
                        تحرير بيانات الطالب
                      </h3>
                      <p className="text-sm text-slate-500">
                        عدِّل المعلم والمجموعة وولي الأمر للطالب المحدد.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsStudentEditModalOpen(false);
                        setEditingStudent(null);
                        setStudentUpdateStatus("");
                      }}
                      className="text-slate-500 hover:text-slate-900"
                    >
                      إغلاق
                    </button>
                  </div>

                  <form onSubmit={handleUpdateStudent} className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2 text-sm text-slate-700">
                        الاسم الأول
                        <input
                          value={editingStudent.firstName || ""}
                          onChange={(e) =>
                            handleEditingStudentChange(
                              "firstName",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="الاسم الأول"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-700">
                        الاسم الأخير
                        <input
                          value={editingStudent.lastName || ""}
                          onChange={(e) =>
                            handleEditingStudentChange(
                              "lastName",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="الاسم الأخير"
                        />
                      </label>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <label className="space-y-2 text-sm text-slate-700">
                        البريد الإلكتروني
                        <input
                          type="email"
                          value={editingStudent.email || ""}
                          onChange={(e) =>
                            handleEditingStudentChange("email", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="student@example.com"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-700">
                        الهاتف
                        <input
                          type="tel"
                          value={editingStudent.phone || ""}
                          onChange={(e) =>
                            handleEditingStudentChange("phone", e.target.value)
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="مثال: +966512345678"
                        />
                      </label>
                    </div>
                    <div className="grid gap-4 md:grid-cols-1">
                      <label className="space-y-2 text-sm text-slate-700">
                        كلمة المرور الجديدة (اتركها فارغة للإبقاء على الحالية)
                        <input
                          type="password"
                          value={editingStudent.password || ""}
                          onChange={(e) =>
                            handleEditingStudentChange(
                              "password",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                          placeholder="كلمة مرور جديدة"
                        />
                      </label>
                    </div>

                    <label className="space-y-2 text-sm text-slate-700">
                      المعلم
                      <select
                        value={editingStudent.teacherId || ""}
                        onChange={(e) =>
                          handleEditingStudentChange(
                            "teacherId",
                            e.target.value,
                          )
                        }
                        className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"
                      >
                        <option value="">اختر معلمًا</option>
                        {teachers.map((teacher) => (
                          <option key={teacher._id} value={teacher._id}>
                            {teacher.firstName} {teacher.lastName}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-2 text-sm text-slate-700">
                      المجموعة
                      <select
                        value={editingStudent.groupId ?? ""}
                        onChange={(e) =>
                          handleEditingStudentChange("groupId", e.target.value)
                        }
                        className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"
                      >
                        <option value="">لا توجد مجموعة</option>
                        {groups.map((group) => (
                          <option key={group._id} value={group._id}>
                            {group.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-2 text-sm text-slate-700">
                      ولي الأمر
                      <select
                        value={editingStudent.parentId ?? ""}
                        onChange={(e) =>
                          handleEditingStudentChange("parentId", e.target.value)
                        }
                        className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3"
                      >
                        <option value="">لا يوجد ولي أمر</option>
                        {parents.map((parent) => (
                          <option key={parent._id} value={parent._id}>
                            {parent.firstName} {parent.lastName}
                          </option>
                        ))}
                      </select>
                    </label>

                    {studentUpdateStatus && (
                      <p className="text-sm text-quran-700">
                        {studentUpdateStatus}
                      </p>
                    )}

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setIsStudentEditModalOpen(false);
                          setEditingStudent(null);
                          setStudentUpdateStatus("");
                        }}
                        className="rounded-2xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        className="rounded-2xl bg-quran-600 px-5 py-3 text-sm font-semibold text-white hover:bg-quran-700"
                      >
                        حفظ التغييرات
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {activeTab === "announcements" && (
              <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
              <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">
                    انشر إعلانًا جديدًا
                  </h2>
                  <p className="text-sm text-slate-500">
                    شارك التحديثات والملاحظات المهمة مع جميع الطلاب وأولياء
                    الأمور.
                  </p>
                </div>
              </div>
              <form className="space-y-4" onSubmit={handleCreateAnnouncement}>
                <input
                  value={announcementTitle}
                  onChange={(e) => setAnnouncementTitle(e.target.value)}
                  placeholder="عنوان الإعلان"
                  className="w-full rounded-3xl border border-slate-300 px-4 py-3"
                />
                <textarea
                  value={announcementMessage}
                  onChange={(e) => setAnnouncementMessage(e.target.value)}
                  placeholder="نص الإعلان"
                  className="w-full min-h-[140px] rounded-3xl border border-slate-300 px-4 py-3"
                />
                <button
                  type="submit"
                  className="rounded-3xl bg-quran-700 px-6 py-3 text-white hover:bg-quran-800"
                >
                  نشر الإعلان
                </button>
                {announcementStatus ? (
                  <p className="text-sm text-quran-700">{announcementStatus}</p>
                ) : null}
              </form>
              </section>
            )}

            {activeTab === "evaluations" && (
              <section className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold text-slate-900">
                      سجل التقييمات الشامل
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {filteredEvaluations.length} تقييم
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="search"
                      value={evaluationSearchQuery}
                      onChange={(event) =>
                        setEvaluationSearchQuery(event.target.value)
                      }
                      placeholder="ابحث باسم الطالب أو المعلم..."
                      className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm md:max-w-sm"
                    />
                    <button
                      type="button"
                      onClick={refreshEvaluations}
                      disabled={evaluationsLoading}
                      className="shrink-0 rounded-2xl bg-quran-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-quran-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {evaluationsLoading ? "جاري التحديث..." : "تحديث السجل"}
                    </button>
                  </div>
                </div>

                {evaluationsLoading ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    جاري تحميل سجل التقييمات...
                  </p>
                ) : evaluationsError ? (
                  <p className="rounded-2xl bg-rose-50 p-5 text-sm text-rose-700">
                    {evaluationsError}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead>
                        <tr className="bg-slate-50 text-slate-600">
                          <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                            اسم الطالب
                          </th>
                          <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                            المعلم المُقيِّم
                          </th>
                          <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                            تاريخ التقييم
                          </th>
                          <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                            الدرجة والحضور
                          </th>
                          <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                            الحفظ والمراجعة
                          </th>
                          <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                            أسئلة الفيديو
                          </th>
                          <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                            إجمالي النقاط المكتسبة
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredEvaluations.length === 0 ? (
                          <tr>
                            <td
                              colSpan="7"
                              className="px-4 py-8 text-center text-slate-500"
                            >
                              لا توجد تقييمات مطابقة.
                            </td>
                          </tr>
                        ) : (
                          filteredEvaluations.map((item) => (
                            <tr key={item._id} className="text-slate-700">
                              <td className="whitespace-nowrap px-4 py-3 font-medium">
                                {item.studentId
                                  ? `${item.studentId.firstName} ${item.studentId.lastName}`
                                  : "طالب محذوف"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                {item.teacherId
                                  ? `${item.teacherId.firstName} ${item.teacherId.lastName}`
                                  : "معلم"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                {item.date
                                  ? new Date(item.date).toLocaleString("ar-EG")
                                  : "-"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                {item.grade ?? "-"} / {item.attendance || "-"}
                              </td>
                              <td className="min-w-52 px-4 py-3">
                                <div>
                                  الحفظ: {item.newMemorization?.from || "-"} -{" "}
                                  {item.newMemorization?.to || "-"}
                                </div>
                                <div>
                                  المراجعة: {item.revision?.from || "-"} -{" "}
                                  {item.revision?.to || "-"}
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                {item.videoQuestionsCorrect ?? 0} / 10
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 font-semibold">
                                {item.earnedPoints ?? 0}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {activeTab === "sard" && (
              <section className="space-y-6" dir="rtl">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                  {[
                    ["الطلاب", students.length],
                    ["المعلمون", teachers.length],
                    ["المجموعات", groups.length],
                    ["أولياء الأمور", parents.length],
                    [
                      "حجوزات / تم تقييمهم",
                      `${sardSessions.reduce((count, item) => count + (item.totalBookedCount || 0), 0)} / ${sardStudents.filter((student) => student.latestEvaluation).length}`,
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <p className="text-sm font-semibold text-slate-500">{label}</p>
                      <p className="mt-2 text-2xl font-black text-slate-900">{value}</p>
                    </div>
                  ))}
                </div>

                <nav
                  aria-label="أقسام إدارة مسابقة السرد"
                  className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
                >
                  {[
                    ["schedule", "إدارة المواعيد والحجوزات"],
                    ["reception", "الاستقبال والبحث السريع"],
                    ["leaderboard", "لوحة الترتيب والنتائج"],
                    ["settings", "إعدادات التقييم والمراحل وبنك الأسئلة"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSardSection(key)}
                      aria-current={sardSection === key ? "page" : undefined}
                      className={`min-h-11 shrink-0 rounded-xl px-4 py-2 text-sm font-bold transition ${
                        sardSection === key
                          ? "bg-emerald-700 text-white"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </nav>

                {sardStatus && (
                  <p
                    role={sardStatusIsError ? "alert" : "status"}
                    aria-live={sardStatusIsError ? "assertive" : "polite"}
                    className={`rounded-xl p-3 text-sm font-semibold ${
                      sardStatusIsError
                        ? "border border-rose-200 bg-rose-50 text-rose-800"
                        : "border border-emerald-200 bg-emerald-50 text-emerald-900"
                    }`}
                  >
                    {sardStatus}
                  </p>
                )}

                {sardSection === "schedule" && (
                  <>
                    <form
                      onSubmit={createSardSession}
                      className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
                    >
                      <div className="mb-5">
                        <h2 className="text-xl font-extrabold text-slate-900">
                          إضافة موعد جمعة
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                          أنشئ موعداً جديداً وحدد السعة لكل فئة.
                        </p>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <label className="space-y-1 text-sm font-bold text-slate-700">
                          عنوان الموعد
                          <input
                            required
                            value={sardSessionForm.title}
                            onChange={(event) =>
                              setSardSessionForm((current) => ({
                                ...current,
                                title: event.target.value,
                              }))
                            }
                            placeholder="الجمعة 4 ديسمبر 2026"
                            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal"
                          />
                        </label>
                        <label className="space-y-1 text-sm font-bold text-slate-700">
                          التاريخ
                          <input
                            required
                            type="date"
                            value={sardSessionForm.date}
                            onChange={(event) =>
                              setSardSessionForm((current) => ({
                                ...current,
                                date: event.target.value,
                              }))
                            }
                            className="min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal"
                          />
                        </label>
                        <label className="space-y-1 text-sm font-bold text-slate-700">
                          المرحلة
                          <select
                            value={sardSessionForm.stage}
                            onChange={(event) =>
                              setSardSessionForm((current) => ({
                                ...current,
                                stage: Number(event.target.value),
                              }))
                            }
                            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-normal"
                          >
                            <option value={1}>المرحلة الأولى - السرد</option>
                            <option value={2}>المرحلة الثانية - المعاني والمتشابهات</option>
                            <option value={3}>المرحلة الثالثة - التفسير</option>
                          </select>
                        </label>
                        {[
                          ["maxBoys", "سعة البنين"],
                          ["maxGirls", "سعة البنات"],
                        ].map(([field, label]) => (
                          <label key={field} className="space-y-1 text-sm font-bold text-slate-700">
                            {label}
                            <input
                              required
                              type="number"
                              min="0"
                              value={sardSessionForm[field]}
                              onChange={(event) =>
                                setSardSessionForm((current) => ({
                                  ...current,
                                  [field]: Number(event.target.value),
                                }))
                              }
                              className="min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal"
                            />
                          </label>
                        ))}
                        <label className="space-y-1 text-sm font-bold text-slate-700 sm:col-span-2 xl:col-span-4">
                          تعليمات الحضور
                          <textarea
                            rows="2"
                            value={sardSessionForm.notes}
                            onChange={(event) =>
                              setSardSessionForm((current) => ({
                                ...current,
                                notes: event.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 font-normal"
                          />
                        </label>
                      </div>
                      <button
                        type="submit"
                        className="mt-4 min-h-11 rounded-xl bg-emerald-700 px-5 py-2.5 font-bold text-white hover:bg-emerald-800"
                      >
                        إضافة موعد الجمعة
                      </button>
                    </form>

                    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <h2 className="text-xl font-extrabold text-slate-900">مواعيد الجمعة</h2>
                          <p className="mt-1 text-sm text-slate-500">{sardSessions.length} موعد</p>
                        </div>
                      </div>
                      {sardSessions.length ? (
                        <div className="grid gap-4 xl:grid-cols-2">
                          {sardSessions.map((session) => {
                            const boysPercent = session.maxBoys
                              ? Math.min(100, (session.bookedBoysCount / session.maxBoys) * 100)
                              : 0;
                            const girlsPercent = session.maxGirls
                              ? Math.min(100, (session.bookedGirlsCount / session.maxGirls) * 100)
                              : 0;
                            return (
                              <article key={session._id} className="rounded-2xl border border-slate-200 p-4">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                  <div>
                                    <h3 className="text-lg font-extrabold text-slate-900">{session.title}</h3>
                                    <span className="mt-2 inline-flex rounded-full bg-sky-100 px-3 py-1 text-xs font-extrabold text-sky-900">
                                      المرحلة {session.stage || 1}
                                      {session.stage === 2
                                        ? " — المعاني والمتشابهات"
                                        : session.stage === 3
                                          ? " — التفسير"
                                          : " — السرد"}
                                    </span>
                                    <p className="mt-1 text-sm text-slate-600">
                                      {new Intl.DateTimeFormat("ar-EG", {
                                        day: "numeric",
                                        month: "long",
                                        year: "numeric",
                                      }).format(new Date(session.date))}
                                    </p>
                                  </div>
                                  <span className={`w-fit rounded-full px-3 py-1.5 text-xs font-bold ${
                                    session.isOpen
                                      ? "bg-emerald-100 text-emerald-800"
                                      : "bg-slate-200 text-slate-700"
                                  }`}>
                                    {session.isOpen ? "الحجز مفتوح" : "الحجز مغلق"}
                                  </span>
                                </div>
                                <div className="mt-4 space-y-3">
                                  {[
                                    ["بنين", session.bookedBoysCount, session.maxBoys, boysPercent, "bg-sky-600"],
                                    ["بنات", session.bookedGirlsCount, session.maxGirls, girlsPercent, "bg-rose-500"],
                                  ].map(([label, booked, max, percent, color]) => (
                                    <div key={label}>
                                      <div className="mb-1 flex justify-between text-sm font-semibold text-slate-700">
                                        <span>{label}</span>
                                        <span>{booked} / {max}</span>
                                      </div>
                                      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                                        <div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }} />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                                <p className="mt-3 text-xs text-slate-500">
                                  حضر {session.checkedInCount || 0} من {session.totalBookedCount || 0} حاجز
                                </p>
                                <div className="mt-4 flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => toggleSardSession(session)}
                                    className={`min-h-10 rounded-lg px-3 py-2 text-sm font-bold ${
                                      session.isOpen
                                        ? "border border-amber-300 text-amber-900"
                                        : "bg-emerald-700 text-white"
                                    }`}
                                  >
                                    {session.isOpen ? "إغلاق الحجز" : "فتح الحجز"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingSardSession({ ...session })}
                                    className="min-h-10 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold text-slate-700"
                                  >
                                    تعديل
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedSardSessionId(session._id)}
                                    className={`min-h-10 rounded-lg px-3 py-2 text-sm font-bold ${
                                      selectedSardSessionId === session._id
                                        ? "bg-sky-700 text-white"
                                        : "border border-sky-300 text-sky-800"
                                    }`}
                                  >
                                    إدارة الحضور ({session.totalBookedCount || 0})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteSardSession(session)}
                                    className="min-h-10 rounded-lg border border-rose-200 px-3 py-2 text-sm font-bold text-rose-800"
                                  >
                                    حذف الموعد
                                  </button>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-600">
                          لا توجد مواعيد بعد. أضف موعد الجمعة الأول من النموذج أعلاه.
                        </p>
                      )}
                    </section>

                    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                        <div>
                          <h2 className="text-xl font-extrabold text-slate-900">كشف الحضور وإدارة الحجوزات</h2>
                          <p className="mt-1 text-sm text-slate-500">
                            {sardSessions.find((item) => item._id === selectedSardSessionId)?.title || "اختر موعداً من البطاقات"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={copyFilteredSardPhones} className="min-h-10 rounded-lg border border-emerald-700 px-3 py-2 text-sm font-bold text-emerald-800">
                            نسخ أرقام الحاجزين
                          </button>
                          <button type="button" onClick={exportSardAttendanceCsv} className="min-h-10 rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold">
                            تصدير كشف الحضور CSV
                          </button>
                          <button type="button" onClick={printSardDoorSheet} className="min-h-10 rounded-lg bg-slate-800 px-3 py-2 text-sm font-bold text-white">
                            طباعة كشف الحضور
                          </button>
                        </div>
                      </div>
                      <div className="mb-4 flex flex-col gap-3 lg:flex-row">
                        <div className="flex flex-wrap gap-2">
                          {[
                            ["all", "الكل"],
                            ["male", "بنين"],
                            ["female", "بنات"],
                            ["checkedIn", "حضر"],
                            ["notCheckedIn", "لم يحضر بعد"],
                          ].map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setSardAttendeeFilter(key)}
                              className={`min-h-10 rounded-lg px-3 py-2 text-sm font-bold ${
                                sardAttendeeFilter === key
                                  ? "bg-sky-700 text-white"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="search"
                          value={sardAttendeeSearch}
                          onChange={(event) => setSardAttendeeSearch(event.target.value)}
                          placeholder="ابحث بالاسم أو كود BDR-XXX"
                          className="min-h-10 flex-1 rounded-lg border border-slate-300 px-3"
                        />
                      </div>
                      <div className="sard-door-sheet overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full min-w-[980px] text-right text-sm">
                          <caption className="px-3 py-3 text-right text-lg font-bold text-slate-900">
                            كشف حضور {sardSessions.find((item) => item._id === selectedSardSessionId)?.title || ""}
                          </caption>
                          <thead className="bg-slate-50 text-slate-600">
                            <tr>
                              {["#", "الكود", "اسم الطالب", "النوع", "العمر / المرحلة", "هاتف ولي الأمر", "الحضور", "الإجراءات"].map((heading) => (
                                <th key={heading} className={`${["الحضور", "الإجراءات"].includes(heading) ? "sard-noprint" : ""} px-3 py-3 font-bold`}>{heading}</th>
                              ))}
                              <th className="sard-print-check hidden px-3 py-3 font-bold">تأكيد ميداني</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {filteredSardAttendees.map((student, index) => {
                              return (
                                <tr key={student._id}>
                                  <td className="px-3 py-3">{index + 1}</td>
                                  <td className="px-3 py-3 font-extrabold text-emerald-800">{student.competitionCode}</td>
                                  <td className="px-3 py-3 font-semibold">{student.firstName} {student.lastName}</td>
                                  <td className="px-3 py-3">{student.gender === "male" ? "بنين" : student.gender === "female" ? "بنات" : "—"}</td>
                                  <td className="px-3 py-3">{student.ageOrGrade || "—"}</td>
                                  <td className="px-3 py-3" dir="ltr">{student.parentPhone || "—"}</td>
                                  <td className="sard-noprint px-3 py-3">
                                    <button
                                      type="button"
                                      onClick={() => updateSardAttendeeCheckIn(student)}
                                      className={`sard-noprint min-h-10 rounded-lg px-3 py-2 text-xs font-bold ${
                                        student.checkedIn
                                          ? "bg-emerald-100 text-emerald-900"
                                          : "bg-slate-100 text-slate-700"
                                      }`}
                                    >
                                      {student.checkedIn ? "تم الحضور ✓" : "تأكيد حضور"}
                                    </button>
                                  </td>
                                  <td className="sard-noprint px-3 py-3">
                                    <div className="flex flex-wrap gap-2">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const url = getAttendeeWhatsAppUrl(student);
                                          if (url) window.open(url, "_blank", "noopener,noreferrer");
                                          else showSardStatus("رقم هاتف ولي الأمر غير صالح لفتح واتساب.", true);
                                        }}
                                        className="min-h-10 rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white"
                                      >
                                        واتساب
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openSardBookingDialog(student)}
                                        className="min-h-10 rounded-lg border border-sky-300 px-3 py-2 text-xs font-bold text-sky-800"
                                      >
                                        نقل الموعد
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => cancelSardStudentBooking(student)}
                                        className="min-h-10 rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-800"
                                      >
                                        إلغاء
                                      </button>
                                    </div>
                                  </td>
                                  <td className="sard-print-check hidden px-3 py-3">□</td>
                                </tr>
                              );
                            })}
                            {!filteredSardAttendees.length && (
                              <tr>
                                <td colSpan="9" className="px-4 py-8 text-center text-slate-500">
                                  لا يوجد حاجزون مطابقون للفلاتر المحددة.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  </>
                )}

                <form
                  onSubmit={handleSaveSardSettings}
                  hidden={sardSection !== "settings"}
                  className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
                >
                  <div className="mb-6">
                    <h2 className="text-2xl font-bold text-slate-900">
                      إعدادات المرحلة الأولى - السرد
                    </h2>
                    <p className="mt-2 text-sm text-slate-500">
                      تحفظ القيم الجديدة كإعدادات افتراضية للتقييمات اللاحقة.
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      ["maxScore", "الدرجة النهائية للتسميع"],
                      ["hesitationPenalty", "خصم التردد الذاتي"],
                      ["alertPenalty", "خصم تنبيه المعلم"],
                      ["correctionPenalty", "خصم فتح / تصحيح المعلم"],
                    ].map(([field, label]) => (
                      <label key={field} className="space-y-2 text-sm font-semibold text-slate-700">
                        {label}
                        <input
                          type="number"
                          min={field === "maxScore" ? "1" : "0"}
                          step="any"
                          required
                          value={sardSettings[field]}
                          onChange={(event) =>
                            handleSardSettingsChange(field, event.target.value)
                          }
                          className="w-full rounded-xl border border-slate-300 px-4 py-3"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    <button type="submit" className="rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white hover:bg-emerald-800">
                      حفظ إعدادات المسابقة
                    </button>
                    {sardSettingsStatus && <p role="status" className="text-sm text-emerald-800">{sardSettingsStatus}</p>}
                  </div>
                </form>

                <SardAdminStagesPanel
                  active={sardSection === "settings"}
                  refreshKey={sardConfigRefreshKey}
                  onConfigSaved={() =>
                    setSardConfigRefreshKey((key) => key + 1)
                  }
                />

                <section hidden={sardSection !== "reception"} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                  <div className="mb-5">
                    <h2 className="text-xl font-bold text-slate-900">
                      استقبال المتسابقين والتسجيل السريع
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      سجل أبناء الزائر غير المسجلين أو ابحث للتحقق من كود المتسابق.
                    </p>
                  </div>
                  <form onSubmit={registerSardWalkIn} className="mb-8 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5">
                    <h3 className="font-extrabold text-emerald-950">تسجيل زائر جديد</h3>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <label className="space-y-1 text-sm font-bold text-slate-700">
                        اسم ولي الأمر
                        <input required minLength={2} value={sardWalkInParentName} onChange={(event) => setSardWalkInParentName(event.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" />
                      </label>
                      <label className="space-y-1 text-sm font-bold text-slate-700">
                        رقم الهاتف
                        <input required minLength={8} type="tel" value={sardWalkInPhone} onChange={(event) => setSardWalkInPhone(event.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" />
                      </label>
                      <label className="space-y-1 text-sm font-bold text-slate-700 md:col-span-2">
                        كلمة المرور (اختياري، الافتراضي رقم الهاتف)
                        <input minLength={8} type="password" value={sardWalkInPassword} onChange={(event) => setSardWalkInPassword(event.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" />
                      </label>
                    </div>
                    <div className="mt-5 space-y-3">
                      {sardWalkInChildren.map((child, index) => (
                        <fieldset key={index} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
                          <legend className="px-2 text-sm font-bold text-slate-600">الابن {index + 1}</legend>
                          <label className="space-y-1 text-sm font-bold text-slate-700">
                            اسم الابن
                            <input required minLength={2} value={child.childName} onChange={(event) => setSardWalkInChildren((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, childName: event.target.value } : item))} className="w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" />
                          </label>
                          <label className="space-y-1 text-sm font-bold text-slate-700">
                            العمر / المرحلة
                            <input required value={child.ageOrGrade} onChange={(event) => setSardWalkInChildren((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, ageOrGrade: event.target.value } : item))} className="w-full rounded-xl border border-slate-300 px-3 py-3 font-normal" />
                          </label>
                          {sardWalkInChildren.length > 1 && (
                            <button type="button" onClick={() => setSardWalkInChildren((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="justify-self-start text-sm font-semibold text-rose-700 sm:col-span-2">حذف الابن</button>
                          )}
                        </fieldset>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button type="button" disabled={sardWalkInChildren.length >= 20} onClick={() => setSardWalkInChildren((current) => [...current, { childName: "", ageOrGrade: "" }])} className="rounded-xl border border-emerald-700 px-4 py-3 text-sm font-bold text-emerald-800 disabled:opacity-50">
                        + إضافة ابن آخر
                      </button>
                      <button type="submit" disabled={sardWalkInLoading} className="rounded-xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
                        {sardWalkInLoading ? "جارٍ التسجيل..." : "تسجيل وإصدار الأكواد"}
                      </button>
                    </div>
                  </form>
                  {sardWalkInRegistration && (
                    <div className="mb-8 rounded-2xl border-2 border-emerald-300 bg-white p-5" aria-live="polite">
                      <h3 className="font-extrabold text-emerald-900">تم التسجيل - احتفظ بالأكواد وبيانات الدخول</h3>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {sardWalkInRegistration.children.map((child) => (
                          <article key={child.sardCode} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <p className="text-xl font-black text-emerald-800">{child.sardCode}</p>
                            <p className="mt-1 font-bold">{child.childName}</p>
                            <p className="mt-2 break-all text-sm">البريد: <bdi>{child.email}</bdi></p>
                            <p className="mt-1 break-all text-sm">كلمة المرور: <bdi>{child.password}</bdi></p>
                            <button type="button" onClick={() => copySardCredentials(`${child.childName}\n${child.sardCode}\n${child.email}\n${child.password}`)} className="mt-3 rounded-lg border border-emerald-700 px-3 py-2 text-sm font-bold text-emerald-800">نسخ البيانات</button>
                          </article>
                        ))}
                      </div>
                                      {sardWalkInRegistration.parent.reused && (
                                        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                                          تم ربط الأبناء بحساب ولي الأمر الحالي. استخدم كلمة المرور الحالية للحساب.
                                        </p>
                                      )}
                                      <p className="mt-4 break-all text-sm">حساب ولي الأمر: <bdi>{sardWalkInRegistration.parent.email}</bdi>{sardWalkInRegistration.parent.password && <> — كلمة المرور: <bdi>{sardWalkInRegistration.parent.password}</bdi></>}</p>
                                      {sardWalkInRegistration.parent.password && (
                                        <button type="button" onClick={() => copySardCredentials(`${sardWalkInRegistration.parent.email}\n${sardWalkInRegistration.parent.password}`)} className="mt-2 rounded-lg border border-emerald-700 px-3 py-2 text-sm font-bold text-emerald-800">نسخ بيانات ولي الأمر</button>
                                      )}
                    </div>
                  )}
                  <label className="block space-y-2 text-sm font-bold text-slate-700">
                    البحث السريع عن متسابق
                    <input
                      type="search"
                      autoComplete="off"
                      value={sardReceptionSearch}
                      onChange={(event) => setSardReceptionSearch(event.target.value)}
                      placeholder="ابحث بالكود 105 أو باسم الطالب أو ولي الأمر..."
                      className="w-full rounded-2xl border-2 border-emerald-300 bg-emerald-50/40 px-5 py-4 text-base shadow-sm outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100"
                    />
                  </label>
                  <div className="mt-4 space-y-3">
                    {filteredReceptionStudents.map((student) => (
                      <article
                        key={student._id}
                        className="rounded-2xl border border-slate-200 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-lg font-black text-emerald-800">
                            {student.competitionCode}
                            </p>
                            <p className="mt-1 font-extrabold text-slate-900">
                            {student.firstName} {student.lastName}
                            </p>
                          </div>
                          <div className="flex flex-col items-start gap-2 sm:items-end">
                            <p className="text-sm text-slate-600">
                              ولي الأمر: {`${student.parentId?.firstName || ""} ${student.parentId?.lastName || ""}`.trim() || "—"}
                            </p>
                            <button
                              type="button"
                              onClick={() => openSardBookingDialog(student)}
                              className="min-h-10 rounded-lg bg-sky-700 px-3 py-2 text-sm font-bold text-white"
                            >
                              حجز موعد جمعة
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                    {sardReceptionSearch.trim() &&
                      filteredReceptionStudents.length === 0 && (
                        <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                          لا يوجد متسابق مطابق لهذا الكود أو الاسم.
                        </p>
                      )}
                    {!sardReceptionSearch.trim() && (
                      <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                        ابدأ بكتابة كود المسابقة أو اسم الطالب لعرض النتائج فوراً.
                      </p>
                    )}
                  </div>
                  {sardStatus && (
                    <p role={sardStatusIsError ? "alert" : "status"} aria-live={sardStatusIsError ? "assertive" : "polite"} className={`mt-4 rounded-xl p-3 text-sm font-semibold ${sardStatusIsError ? "border border-rose-200 bg-rose-50 text-rose-800" : "text-slate-700"}`}>
                      {sardStatus}
                    </p>
                  )}
                </section>

                <section hidden={sardSection !== "leaderboard"} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                  <div className="mb-5 flex flex-wrap gap-2">
                    {[
                      ["stage1", "نتائج المرحلة الأولى (السرد)"],
                      ["final", "الترتيب النهائي والتكريم (المراحل المتقدمة)"],
                    ].map(([view, label]) => (
                      <button
                        key={view}
                        type="button"
                        onClick={() => setSardLeaderboardView(view)}
                        aria-pressed={sardLeaderboardView === view}
                        className={`min-h-11 rounded-xl px-4 py-2 text-sm font-bold ${
                          sardLeaderboardView === view
                            ? "bg-emerald-700 text-white"
                            : "border border-slate-200 text-slate-700"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div hidden={sardLeaderboardView !== "stage1"}>
                  <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900">لوحة ترتيب المتسابقين</h2>
                      <p className="mt-1 text-sm text-slate-500">{filteredSardStudents.length} متسابق</p>
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <input
                        type="search"
                        value={sardSearch}
                        onChange={(event) => setSardSearch(event.target.value)}
                        placeholder="ابحث بكود BDR-105 أو اسم الطالب"
                        className="rounded-xl border border-slate-300 px-4 py-3 text-sm"
                      />
                      <button
                        type="button"
                        onClick={printQualifiedSardStudents}
                        className="rounded-xl border border-emerald-700 px-4 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-50"
                      >
                        طباعة / تصدير المتأهلين للمرحلة التالية
                      </button>
                      <button type="button" onClick={exportSardCsv} className="rounded-xl border border-emerald-700 px-4 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-50">تصدير CSV</button>
                      <button type="button" onClick={() => window.print()} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold hover:bg-slate-50">طباعة</button>
                    </div>
                  </div>
                  {sardStatus && <p role={sardStatusIsError ? "alert" : "status"} aria-live={sardStatusIsError ? "assertive" : "polite"} className={`mb-4 rounded-xl p-3 text-sm font-semibold ${sardStatusIsError ? "border border-rose-200 bg-rose-50 text-rose-800" : "text-slate-600"}`}>{sardStatus}</p>}
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-right text-sm">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          {["الكود", "اسم الطالب", "هاتف ولي الأمر", "الموهبة", "آخر نتيجة", "إدارة النتيجة"].map((heading) => (
                            <th key={heading} className="px-4 py-3 font-bold">{heading}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredSardStudents.map((student) => (
                          <tr key={student._id}>
                            <td className="px-4 py-3 font-extrabold text-emerald-800">{student.competitionCode}</td>
                            <td className="px-4 py-3">{student.firstName} {student.lastName}</td>
                            <td className="px-4 py-3" dir="ltr">{student.parentPhone || "—"}</td>
                            <td className="px-4 py-3">{student.talent || "—"}</td>
                            <td className="px-4 py-3 font-bold">
                              {student.latestEvaluation?.completionStatus ===
                                "incomplete" ||
                              student.latestEvaluation?.finalScore == null ? (
                                student.latestEvaluation ? (
                                  <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-950">
                                    تقدير تشجيعي: {student.latestEvaluation.encouragementGrade || "غير مكتمل"}
                                  </span>
                                ) : (
                                  "لم يُقيّم بعد"
                                )
                              ) : Number.isFinite(student.latestEvaluation.finalScore) &&
                                Number.isFinite(student.latestEvaluation.maxScore) ? (
                                `${student.latestEvaluation.finalScore} / ${student.latestEvaluation.maxScore}`
                              ) : (
                                "لم يُقيّم بعد"
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => setEditingSardResult(student)}
                                className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-extrabold text-amber-950"
                              >
                                إدارة النتيجة والتأهيل
                              </button>
                            </td>
                          </tr>
                        ))}
                        {!filteredSardStudents.length && (
                          <tr><td colSpan="6" className="px-4 py-8 text-center text-slate-500">لا يوجد متسابقون مطابقون للبحث.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  </div>
                  <SardFinalLeaderboardPanel
                    active={
                      sardSection === "leaderboard" &&
                      sardLeaderboardView === "final"
                    }
                    onResultsChanged={async () => {
                      const { data } = await api.get("/admin/sard/leaderboard");
                      setSardStudents(data.students || []);
                    }}
                  />
                  {editingSardResult && (
                    <SardResultManagementModal
                      student={editingSardResult}
                      onClose={() => setEditingSardResult(null)}
                      onSaved={async () => {
                        const { data } = await api.get("/admin/sard/leaderboard");
                        setSardStudents(data.students || []);
                      }}
                    />
                  )}
                </section>

                {editingSardSession && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
                    <form
                      onSubmit={saveSardSession}
                      className="w-full max-w-xl space-y-4 rounded-3xl bg-white p-6 shadow-xl"
                    >
                      <div>
                        <h2 className="text-xl font-extrabold">تعديل موعد الجمعة</h2>
                        <p className="mt-1 text-sm text-slate-500">{editingSardSession.title}</p>
                      </div>
                      <label className="block space-y-1 text-sm font-bold">
                        عنوان الموعد
                        <input
                          required
                          value={editingSardSession.title}
                          onChange={(event) =>
                            setEditingSardSession((current) => ({
                              ...current,
                              title: event.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {[
                          ["maxBoys", "سعة البنين"],
                          ["maxGirls", "سعة البنات"],
                        ].map(([field, label]) => (
                          <label key={field} className="space-y-1 text-sm font-bold">
                            {label}
                            <input
                              required
                              type="number"
                              min="0"
                              value={editingSardSession[field]}
                              onChange={(event) =>
                                setEditingSardSession((current) => ({
                                  ...current,
                                  [field]: Number(event.target.value),
                                }))
                              }
                              className="w-full rounded-xl border border-slate-300 px-3 py-2"
                            />
                          </label>
                        ))}
                      </div>
                      <label className="block space-y-1 text-sm font-bold">
                        تعليمات الحضور
                        <textarea
                          rows="3"
                          value={editingSardSession.notes || ""}
                          onChange={(event) =>
                            setEditingSardSession((current) => ({
                              ...current,
                              notes: event.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button type="submit" className="min-h-11 rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white">
                          حفظ التعديلات
                        </button>
                        <button type="button" onClick={() => setEditingSardSession(null)} className="min-h-11 rounded-xl border border-slate-300 px-5 py-2 font-bold">
                          إلغاء
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {assigningSardStudent && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
                    <form
                      onSubmit={saveSardStudentBooking}
                      className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-xl"
                    >
                      <div>
                        <h2 className="text-xl font-extrabold">تعيين موعد جمعة</h2>
                        <p className="mt-1 text-sm text-slate-600">
                          {assigningSardStudent.firstName} {assigningSardStudent.lastName} — {assigningSardStudent.competitionCode}
                        </p>
                      </div>
                      <label className="block space-y-1 text-sm font-bold">
                        موعد الجمعة
                        <select
                          required
                          value={sardBookingDraft.sessionId}
                          onChange={(event) =>
                            setSardBookingDraft((current) => ({
                              ...current,
                              sessionId: event.target.value,
                            }))
                          }
                          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3"
                        >
                          <option value="">اختر موعداً</option>
                          {sardSessions.map((session) => (
                            <option key={session._id} value={session._id}>
                              {session.title}
                              {session.isOpen ? "" : " (مغلق)"}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1 text-sm font-bold">
                        الجنس
                        <select
                          required
                          value={sardBookingDraft.gender}
                          onChange={(event) =>
                            setSardBookingDraft((current) => ({
                              ...current,
                              gender: event.target.value,
                            }))
                          }
                          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3"
                        >
                          <option value="">اختر الجنس</option>
                          <option value="male">بنين</option>
                          <option value="female">بنات</option>
                        </select>
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          disabled={!sardBookingDraft.sessionId || !sardBookingDraft.gender}
                          className="min-h-11 rounded-xl bg-sky-700 px-5 py-2 font-bold text-white disabled:opacity-50"
                        >
                          حفظ الحجز
                        </button>
                        <button type="button" onClick={() => setAssigningSardStudent(null)} className="min-h-11 rounded-xl border border-slate-300 px-5 py-2 font-bold">
                          إلغاء
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </section>
            )}

            {/* ========== Points System Management Section ========== */}
            {activeTab === "settings" && (
              <section className="rounded-3xl bg-white border border-slate-200 p-8 shadow-sm">
                <div className="mb-6">
                  <h2 className="text-2xl font-semibold text-slate-900">
                    إدارة نظام النقاط
                  </h2>
                  <p className="text-sm text-slate-500">
                    تحكم في نقاط الحضور والتقييمات وخصومات الأخطاء بشكل
                    ديناميكي.
                  </p>
                </div>
                <form className="space-y-6" onSubmit={handleSaveSettings}>
                  <div>
                    <h3 className="text-lg font-semibold text-slate-800 mb-3">
                      نقاط الحضور والغياب
                    </h3>
                    <div className="grid gap-4 md:grid-cols-3">
                      <label className="space-y-2 text-sm text-slate-700">
                        نقاط الحضور
                        <input
                          type="number"
                          min="0"
                          value={settings.attendancePoints}
                          onChange={(e) =>
                            handleSettingsChange(
                              "attendancePoints",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-700">
                        خصم الغياب بعذر
                        <input
                          type="number"
                          min="0"
                          value={settings.excusedAbsencePoints}
                          onChange={(e) =>
                            handleSettingsChange(
                              "excusedAbsencePoints",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-700">
                        خصم الغياب بدون عذر
                        <input
                          type="number"
                          min="0"
                          value={settings.unexcusedAbsencePoints}
                          onChange={(e) =>
                            handleSettingsChange(
                              "unexcusedAbsencePoints",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-slate-800 mb-3">
                      بونص صفحات الحفظ والمراجعة
                    </h3>
                    <div className="grid gap-4 md:grid-cols-2 max-w-xs">
                      <label className="space-y-2 text-sm text-slate-700">
                        نقاط كل صفحة حفظ
                        <input
                          type="number"
                          min="0"
                          value={settings.memorizationPageBonus}
                          onChange={(e) =>
                            handleSettingsChange(
                              "memorizationPageBonus",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        />
                      </label>
                      <label className="space-y-2 text-sm text-slate-700">
                        نقاط كل صفحة مراجعة
                        <input
                          type="number"
                          min="0"
                          value={settings.revisionPageBonus}
                          onChange={(e) =>
                            handleSettingsChange(
                              "revisionPageBonus",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-slate-800 mb-3">
                      أسئلة الفيديوهات
                    </h3>
                    <div className="grid gap-4 md:grid-cols-1 max-w-xs">
                      <label className="space-y-2 text-sm text-slate-700">
                        نقاط كل سؤال من أسئلة الفيديوهات
                        <input
                          type="number"
                          min="0"
                          value={settings.videoQuestionPoints}
                          onChange={(e) =>
                            handleSettingsChange(
                              "videoQuestionPoints",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="rounded-3xl bg-slate-50 p-4 text-sm text-slate-700">
                    <p className="font-semibold text-slate-900 mb-2">
                      معاينة نقطة أسئلة الفيديوهات
                    </p>
                    <p>
                      • كل إجابة صحيحة في أسئلة الفيديوهات: +
                      {settings.videoQuestionPoints} نقاط (بحد أقصى 10 أسئلة)
                    </p>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-slate-800 mb-3">
                      نقاط التقييمات
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                      {Array.from({ length: 10 }, (_, index) => {
                        const scoreKey = `score_${index + 1}`;
                        return (
                          <label
                            key={scoreKey}
                            className="space-y-2 text-sm text-slate-700"
                          >
                            درجة {index + 1} من 10
                            <input
                              type="number"
                              min="0"
                              value={settings[scoreKey] ?? 0}
                              onChange={(e) =>
                                handleSettingsChange(scoreKey, e.target.value)
                              }
                              className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-slate-800 mb-3">
                      الخصومات
                    </h3>
                    <div className="grid gap-4 md:grid-cols-1 max-w-xs">
                      <label className="space-y-2 text-sm text-slate-700">
                        الخصم المستقطع لكل خطأ
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={settings.errorPenaltyMultiplier}
                          onChange={(e) =>
                            handleSettingsChange(
                              "errorPenaltyMultiplier",
                              e.target.value,
                            )
                          }
                          className="w-full rounded-2xl border border-slate-300 px-4 py-3"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center rounded-2xl bg-quran-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-quran-700"
                    >
                      حفظ الإعدادات
                    </button>
                    {settingsStatus && (
                      <span className="text-sm text-emerald-700">
                        {settingsStatus}
                      </span>
                    )}
                  </div>
                </form>
              </section>
            )}

          </main>
        </div>
      </div>
    </div>
  );
}
