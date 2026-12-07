import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import TeacherDashboard from "./TeacherDashboard";
import api from "../api/axios";

jest.mock("../api/axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

const sardStage1Profile = (id, firstName, code) => ({
  data: {
    student: {
      _id: id,
      firstName,
      lastName: "Tester",
      competitionCode: code,
    },
    eligibleNextStage: 1,
    stageProgress: {
      stage1: { evaluated: false, finalScore: null, maxScore: null, passed: false },
      stage2: { evaluated: false, finalScore: null, maxScore: null, passed: false },
      stage3: { evaluated: false, finalScore: null, maxScore: null, passed: false },
    },
    config: {
      stage1PassScore: 500,
      stage2PassScore: 40,
      stage2MeaningsCount: 15,
      stage2MutashabihatCount: 2,
      stage3QuestionsCount: 5,
    },
    randomQuestions: {},
  },
});

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  localStorage.setItem(
    "user",
    JSON.stringify({ firstName: "Mona", lastName: "Teacher", role: "Teacher" }),
  );
});

test("teacher submits a daily evaluation and sees success feedback", async () => {
  api.get.mockImplementation((url) => {
    if (url === "/teacher/students-with-evaluations") {
      return Promise.resolve({
        data: {
          students: [
            {
              _id: "student1",
              firstName: "Ali",
              lastName: "Ahmed",
              evaluationStreak: { count: 2 },
            },
          ],
        },
      });
    }

    if (url === "/teacher/badges") {
      return Promise.resolve({ data: { badges: [] } });
    }

    if (url.startsWith("/groups/") && url.endsWith("/current-lesson")) {
      return Promise.resolve({
        data: {
          curriculum: null,
          lesson: null,
          message: "لا يوجد درس اليوم",
        },
      });
    }

    return Promise.resolve({ data: {} });
  });

  api.post.mockResolvedValue({ data: {} });

  render(
    <MemoryRouter>
      <TeacherDashboard />
    </MemoryRouter>,
  );

  expect(await screen.findByText("لوحة تحكم المعلم")).toBeInTheDocument();
  expect(screen.getByText("Ali Ahmed")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "إضافة تقييم يومي" }));

  expect(screen.getAllByText(/إضافة تقييم يومي/i).length).toBeGreaterThan(0);

  fireEvent.change(screen.getByPlaceholderText(/مثال: الفاتحة/i), {
    target: { value: "البقرة" },
  });

  fireEvent.click(screen.getByRole("button", { name: /حفظ التقييم/i }));

  await waitFor(() => {
    expect(api.post).toHaveBeenCalledWith(
      "/teacher/evaluations",
      expect.objectContaining({
        studentId: "student1",
        memorizationFrom: "البقرة",
        attendanceStatus: "حاضر",
      }),
      undefined,
    );
  });

  expect(
    await screen.findByText("تم حفظ التقييم اليومي بنجاح."),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /حفظ التقييم/i }),
  ).not.toBeInTheDocument();
});

test("sard evaluation keeps the active contestant and tags mistakes with the last counter category", async () => {
  api.get.mockImplementation((url) => {
    if (url === "/teacher/students-with-evaluations") {
      return Promise.resolve({ data: { students: [] } });
    }
    if (url === "/teacher/sard/settings") {
      return Promise.resolve({
        data: {
          settings: {
            maxScore: 100,
            hesitationPenalty: 0,
            alertPenalty: 3,
            correctionPenalty: 6,
          },
        },
      });
    }
    if (url === "/teacher/sard/students") {
      return Promise.resolve({
        data: {
          students: [
            {
              _id: "contestant-1",
              firstName: "Yusuf",
              lastName: "Ahmed",
              competitionCode: "BDR-105",
              assignedCommittee: "قاعة النور",
            },
          ],
        },
      });
    }
    if (url.startsWith("/sard/teacher/student-stage-profile/")) {
      return Promise.resolve(
        sardStage1Profile("contestant-1", "Yusuf", "BDR-105"),
      );
    }
    return Promise.resolve({ data: {} });
  });

  render(
    <MemoryRouter>
      <TeacherDashboard />
    </MemoryRouter>,
  );

  fireEvent.click(
    await screen.findByRole("button", { name: "تقييم السرد القرآني" }),
  );
  await screen.findByText("التصنيف النشط:");
  fireEvent.change(screen.getByLabelText("البحث بكود المسابقة أو اسم الطالب"), {
    target: { value: "105" },
  });
  fireEvent.change(screen.getByLabelText("المتسابق المسجل في المسابقة"), {
    target: { value: "contestant-1" },
  });
  await screen.findByText("التقييم التالي: المرحلة 1");

  expect(
    screen.getByText("المتسابق قيد التقييم حالياً:"),
  ).toBeInTheDocument();
  expect(screen.getAllByText(/BDR-105/)).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: /إضافة تردد ذاتي/ }));
  expect(screen.getByRole("button", { name: "🟡 تردد ذاتي" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: "النبأ" }));
  fireEvent.click(screen.getByRole("button", { name: "25" }));
  expect(
    screen.getByText("تردد ذاتي: سورة النبأ - آية 25"),
  ).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /إضافة فتح \/ تصحيح المعلم/ }));
  fireEvent.click(screen.getByRole("button", { name: "26" }));
  expect(
    screen.getByText("فتح المعلم: سورة النبأ - آية 26"),
  ).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "تغيير المتسابق / مسح" }));
  expect(
    screen.queryByText("المتسابق قيد التقييم حالياً:"),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText("تردد ذاتي: سورة النبأ - آية 25"),
  ).not.toBeInTheDocument();
});

test("teacher can submit an incomplete Sard participation assessment without numeric penalties", async () => {
  api.get.mockImplementation((url) => {
    if (url === "/teacher/students-with-evaluations") {
      return Promise.resolve({ data: { students: [] } });
    }
    if (url === "/teacher/sard/settings") {
      return Promise.resolve({ data: { settings: { maxScore: 100 } } });
    }
    if (url === "/teacher/sard/students") {
      return Promise.resolve({
        data: {
          students: [
            {
              _id: "contestant-2",
              firstName: "Maryam",
              lastName: "Ali",
              competitionCode: "BDR-106",
            },
          ],
        },
      });
    }
    if (url.startsWith("/sard/teacher/student-stage-profile/")) {
      return Promise.resolve(
        sardStage1Profile("contestant-2", "Maryam", "BDR-106"),
      );
    }
    return Promise.resolve({ data: {} });
  });
  api.post.mockResolvedValue({ data: {} });

  render(
    <MemoryRouter>
      <TeacherDashboard />
    </MemoryRouter>,
  );

  fireEvent.click(await screen.findByRole("button", { name: "تقييم السرد القرآني" }));
  await screen.findByRole("option", { name: /BDR-106/ });
  fireEvent.change(screen.getByLabelText("المتسابق المسجل في المسابقة"), {
    target: { value: "contestant-2" },
  });
  await screen.findByText("التقييم التالي: المرحلة 1");
  fireEvent.click(screen.getByRole("button", { name: "مشاركة تشجيعية (لم يُتمّ الجزء)" }));

  expect(screen.queryByText("الدرجة الحية")).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("التقدير التشجيعي"), {
    target: { value: "جيد جداً" },
  });
  fireEvent.change(screen.getByLabelText("السورة التي توقف عندها (اختياري)"), {
    target: { value: "النازعات" },
  });
  fireEvent.change(screen.getByLabelText("رسالة تشجيعية (اختياري)"), {
    target: { value: "واصل المحاولة." },
  });
  fireEvent.click(screen.getByRole("button", { name: "حفظ المشاركة التشجيعية" }));

  await waitFor(() => {
    expect(api.post).toHaveBeenCalledWith(
      "/teacher/sard-evaluations",
      {
        studentId: "contestant-2",
        completionStatus: "incomplete",
        encouragementGrade: "جيد جداً",
        stoppedAtSurah: "النازعات",
        teacherNote: "واصل المحاولة.",
      },
    );
  });
});

test("teacher can switch age tracks and grade advanced questions with three quick buttons", async () => {
  const profileForTrack = (track = "under10") => ({
    student: {
      _id: "contestant-3",
      firstName: "Omar",
      lastName: "Tester",
      competitionCode: "BDR-107",
    },
    eligibleNextStage: 2,
    stageProgress: {
      stage1: { evaluated: true, finalScore: 90, maxScore: 100, passed: true },
      stage2: { evaluated: false, finalScore: null, maxScore: null, passed: false },
      stage3: { evaluated: false, finalScore: null, maxScore: null, passed: false },
    },
    age: 8,
    isUnder10: track === "under10",
    ageTrack: track,
    syllabusLabel:
      track === "under10"
        ? "مقرر البراعم (أقل من 10 سنوات): سورتا النبأ والنازعات"
        : "مقرر الناشئة (10 سنوات فأكثر): جزء عمّ كاملاً",
    config: {
      stage1PassScore: 500,
      stage2PassScore: 6,
      stage2MeaningsCount: 1,
      stage2PointsPerMeaning: 2,
      stage2MutashabihatCount: 1,
      stage2PointsPerMutashabih: 10,
      stage3QuestionsCount: 1,
      stage3PointsPerQuestion: 10,
      stage3PassScore: 0,
    },
    randomQuestions: {
      meaning: [
        {
          _id: "meaning-1",
          surah: "النبأ",
          questionText: "ما معنى الكلمة؟",
          correctAnswer: "المعنى",
        },
      ],
      mutashabih: [
        {
          _id: "mutashabih-1",
          questionText: "أكمل المتشابه",
          correctAnswer: "الإجابة",
        },
      ],
    },
  });

  api.get.mockImplementation((url, options) => {
    if (url === "/teacher/students-with-evaluations") {
      return Promise.resolve({ data: { students: [] } });
    }
    if (url === "/teacher/sard/settings") {
      return Promise.resolve({ data: { settings: { maxScore: 100 } } });
    }
    if (url === "/teacher/sard/students") {
      return Promise.resolve({
        data: {
          students: [
            {
              _id: "contestant-3",
              firstName: "Omar",
              lastName: "Tester",
              competitionCode: "BDR-107",
            },
          ],
        },
      });
    }
    if (url.startsWith("/sard/teacher/student-stage-profile/")) {
      return Promise.resolve({
        data: profileForTrack(options?.params?.ageTrack || "under10"),
      });
    }
    return Promise.resolve({ data: {} });
  });
  api.post.mockResolvedValue({ data: {} });

  render(
    <MemoryRouter>
      <TeacherDashboard />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "تقييم السرد القرآني" }));
  await screen.findByRole("option", { name: /BDR-107/ });
  fireEvent.change(screen.getByLabelText("المتسابق المسجل في المسابقة"), {
    target: { value: "contestant-3" },
  });

  expect(await screen.findByText("براعم - النبأ والنازعات")).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole("button", { name: "✓ صحيح (Full Score)" })[0]);
  fireEvent.click(screen.getAllByRole("button", { name: "½ نصف (Half Score)" })[1]);
  expect(
    screen.getByText("الدرجة المحسوبة تلقائياً: 7 / 12"),
  ).toBeInTheDocument();
  expect(screen.getByText("مؤهل مبدئياً — حد النجاح 6")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "التبديل إلى 10+" }));
  await waitFor(() => {
    expect(api.get).toHaveBeenCalledWith(
      "/sard/teacher/student-stage-profile/BDR-107",
      { params: { ageTrack: "over10" } },
    );
  });
  expect(await screen.findByText("ناشئة - جزء عمّ كامل")).toBeInTheDocument();
});
