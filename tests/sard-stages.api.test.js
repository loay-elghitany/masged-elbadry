process.env.JWT_SECRET = process.env.JWT_SECRET || "sard-stages-test-secret";

const request = require("supertest");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { MongoMemoryServer } = require("mongodb-memory-server");
const app = require("../src/app");
const User = require("../src/models/user.model");
const SardEvaluation = require("../src/models/sardEvaluation.model");
const SardAdvancedEvaluation = require("../src/models/sardAdvancedEvaluation.model");
const SardCompetitionConfig = require("../src/models/sardCompetitionConfig.model");
const SardQuestion = require("../src/models/sardQuestion.model");
const SardSession = require("../src/models/sardSession.model");
const { cloudinaryPdfStorage } = require("../src/config/cloudinary");
const { resolveAgeTrack } = require("../src/utils/ageTrack");

let mongoServer;

const tokenFor = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET);

const createUser = (role, overrides = {}) =>
  User.create({
    firstName: role,
    lastName: "Tester",
    email: `${role.toLowerCase()}-${new mongoose.Types.ObjectId()}@example.com`,
    password: "password123",
    role,
    ...(role === "Student" ? { competitionCode: "BDR-701" } : {}),
    ...overrides,
  });

const createStage1Evaluation = async (student, teacher, score) =>
  SardEvaluation.create({
    studentId: student._id,
    teacherId: teacher._id,
    evaluatedBy: { teacherId: teacher._id, name: "Teacher Tester" },
    maxScore: 100,
    hesitationCount: 100 - score,
    hesitationPenalty: 1,
  });

const questionsForConfig = [
  {
    stage: 2,
    category: "meaning",
    questionText: "ما معنى كلمة؟",
    correctAnswer: "المعنى",
  },
  {
    stage: 2,
    category: "meaning",
    questionText: "ما معنى كلمة أخرى؟",
    correctAnswer: "معنى آخر",
  },
  {
    stage: 2,
    category: "mutashabih",
    questionText: "أكمل الآية المتشابهة",
    correctAnswer: "الإجابة المتوقعة",
  },
  {
    stage: 3,
    category: "meaning",
    questionText: "ما معنى كلمة في الآية؟",
    correctAnswer: "المعنى",
  },
  {
    stage: 3,
    category: "meaning",
    questionText: "ما معنى الكلمة الثانية؟",
    correctAnswer: "معنى آخر",
  },
  {
    stage: 3,
    category: "mutashabih",
    questionText: "ما موضع المتشابه؟",
    correctAnswer: "الإجابة",
  },
  {
    stage: 3,
    category: "tafsir",
    questionText: "ما معنى الآية؟",
    correctAnswer: "التفسير",
  },
  {
    stage: 3,
    category: "tafsir",
    questionText: "ما المقصود؟",
    correctAnswer: "المقصود",
  },
];

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
  for (const collection of Object.values(mongoose.connection.collections)) {
    await collection.deleteMany({});
  }
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe("Sard multi-stage competition", () => {
  it("resolves exact age-track boundaries", () => {
    expect(resolveAgeTrack(9)).toBe("under10");
    expect(resolveAgeTrack(10)).toBe("age10to20");
    expect(resolveAgeTrack(20)).toBe("age10to20");
    expect(resolveAgeTrack(21)).toBe("over20");
  });

  it("uses a .pdf extension in Cloudinary raw-upload public IDs", () => {
    expect(cloudinaryPdfStorage.params.public_id({}, {})).toMatch(/\.pdf$/);
  });

  it("creates and updates the singleton competition config", async () => {
    const admin = await createUser("SuperAdmin");
    const adminToken = `Bearer ${tokenFor(admin)}`;
    const legacySessionId = new mongoose.Types.ObjectId();
    await SardSession.collection.insertOne({
      _id: legacySessionId,
      title: "موعد سابق",
      date: new Date("2026-12-11"),
    });
    expect((await SardSession.findById(legacySessionId)).stage).toBe(1);
    expect(
      (await SardSession.collection.findOne({ _id: legacySessionId })).stage,
    ).toBeUndefined();

    const initial = await request(app)
      .get("/api/sard/config")
      .set("Authorization", adminToken);
    expect(initial.status).toBe(200);
    expect(initial.body.config).toMatchObject({
      stage1MaxScore: 560,
      stage1PassScore: 500,
      stage2Enabled: true,
      stage3Enabled: true,
      finalRankingMode: "stage3_only",
    });

    const updated = await request(app)
      .put("/api/sard/config")
      .set("Authorization", adminToken)
      .send({
        stage2MeaningsCount: 2,
        stage2PassScore: 8,
        stage3QuestionsCount: 1,
        stage3MeaningsCount: 1,
        stage3MutashabihatCount: 1,
        stage3TafsirCount: 1,
        honorsTopCount: 5,
      });
    expect(updated.status).toBe(200);
    expect(updated.body.config.stage2MeaningsCount).toBe(2);
    expect(await SardCompetitionConfig.countDocuments()).toBe(1);
  });

  it("returns multiple study materials and merges legacy PDF fields when needed", async () => {
    const admin = await createUser("SuperAdmin");
    const adminToken = `Bearer ${tokenFor(admin)}`;
    const materials = [
      {
        stage: 2,
        title: "معاني كلمات جزء عمّ",
        url: "https://example.com/meanings.pdf",
      },
      {
        stage: 2,
        title: "متشابهات جزء عمّ",
        url: "https://example.com/mutashabihat.pdf",
      },
      {
        stage: 3,
        title: "تفسير جزء عمّ",
        url: "https://example.com/tafsir.pdf",
      },
    ];

    const saved = await request(app)
      .put("/api/sard/config")
      .set("Authorization", adminToken)
      .send({ studyMaterials: materials });
    expect(saved.status).toBe(200);
    expect(
      saved.body.config.studyMaterials.map(({ stage, title, url }) => ({
        stage,
        title,
        url,
      })),
    ).toEqual(materials);

    const student = await createUser("Student", {
      competitionCode: "BDR-703",
    });
    const dashboard = await request(app)
      .get("/api/student/dashboard")
      .set("Authorization", `Bearer ${tokenFor(student)}`);
    expect(dashboard.status).toBe(200);
    expect(
      dashboard.body.student.competitionConfig.studyMaterials.map(
        ({ stage, title, url }) => ({ stage, title, url }),
      ),
    ).toEqual(materials);
    expect(dashboard.body.student.stageProgress.stage1).toMatchObject({
      evaluated: false,
      passed: false,
    });

    const parent = await createUser("Parent", {
      childrenIds: [student._id],
    });
    const parentDashboard = await request(app)
      .get("/api/parent/dashboard")
      .set("Authorization", `Bearer ${tokenFor(parent)}`);
    expect(parentDashboard.status).toBe(200);
    expect(
      parentDashboard.body.children[0].competitionConfig.studyMaterials.map(
        ({ stage, title, url }) => ({ stage, title, url }),
      ),
    ).toEqual(materials);
    expect(parentDashboard.body.children[0].eligibleNextStage).toBe(1);

    await SardCompetitionConfig.updateOne(
      { _id: "sard-competition" },
      {
        $set: {
          studyMaterials: [],
          stage2PdfUrl: "https://example.com/legacy-stage-2",
          stage2PdfTitle: "ملف قديم للمرحلة الثانية",
          stage3PdfUrl: "https://example.com/legacy-stage-3.pdf",
          stage3PdfTitle: "ملف قديم للمرحلة الثالثة",
        },
      },
    );
    const legacy = await request(app)
      .get("/api/sard/config")
      .set("Authorization", adminToken);
    expect(legacy.body.config.studyMaterials).toEqual([
      {
        stage: 2,
        title: "ملف قديم للمرحلة الثانية",
        url: "https://example.com/legacy-stage-2",
      },
      {
        stage: 3,
        title: "ملف قديم للمرحلة الثالثة",
        url: "https://example.com/legacy-stage-3.pdf",
      },
    ]);
  });

  it("imports valid questions and reports invalid entries", async () => {
    const admin = await createUser("SuperAdmin");
    const response = await request(app)
      .post("/api/sard/questions/bulk")
      .set("Authorization", `Bearer ${tokenFor(admin)}`)
      .send({
        questions: [
          questionsForConfig[0],
          { stage: 2, category: "tafsir", questionText: "", correctAnswer: "" },
          questionsForConfig[3],
        ],
      });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ importedCount: 2, invalidCount: 1 });
    expect(await SardQuestion.countDocuments()).toBe(2);
  });

  it("filters all three age tracks and counts all-age questions in readiness", async () => {
        const admin = await createUser("SuperAdmin");
        await SardQuestion.insertMany([
          ...["all", "under10", "age10to20", "over20"].map((ageGroup) => ({
            stage: 3,
            category: "meaning",
            ageGroup,
            questionText: `سؤال ${ageGroup}`,
            correctAnswer: "إجابة",
          })),
        ]);
        await SardQuestion.collection.insertOne({
          stage: 3,
          category: "meaning",
          ageGroup: "over10",
          questionText: "سؤال بمسار قديم",
          correctAnswer: "إجابة",
          isActive: true,
        });

        const filtered = await request(app)
          .get("/api/sard/questions?stage=3&category=meaning&ageGroup=age10to20")
          .set("Authorization", `Bearer ${tokenFor(admin)}`);
        expect(filtered.status).toBe(200);
        expect(filtered.body.questions).toHaveLength(2);
        expect(filtered.body.questions.map((question) => question.ageGroup)).toEqual(
          expect.arrayContaining(["age10to20", "over10"]),
        );
        expect(filtered.body.readiness).toMatchObject({
          under10: { meaning: { active: 2, required: 5, ready: false } },
          age10to20: { meaning: { active: 3, required: 5, ready: false } },
          over20: { meaning: { active: 2, required: 5, ready: false } },
        });
  });

  it("grades stages, filters bookings by eligibility, and ranks final honorees", async () => {
    const admin = await createUser("SuperAdmin");
    const teacher = await createUser("Teacher");
    const teacherToken = `Bearer ${tokenFor(teacher)}`;
    const first = await createUser("Student", {
      firstName: "First",
      competitionCode: "BDR-701",
    });
    const second = await createUser("Student", {
      firstName: "Second",
      competitionCode: "BDR-702",
    });
    await createStage1Evaluation(first, teacher, 90);
    await createStage1Evaluation(second, teacher, 95);
    await SardQuestion.insertMany(questionsForConfig);

    const configResponse = await request(app)
      .put("/api/sard/config")
      .set("Authorization", `Bearer ${tokenFor(admin)}`)
      .send({
        stage2MeaningsCount: 2,
        stage2PointsPerMeaning: 3,
        stage2MutashabihatCount: 1,
        stage2PointsPerMutashabih: 10,
        stage2PassScore: 8,
        stage3QuestionsCount: 2,
        stage3MeaningsCount: 2,
        stage3MutashabihatCount: 1,
        stage3TafsirCount: 2,
        stage3PointsPerMeaning: 2,
        stage3PointsPerMutashabih: 3,
        stage3PointsPerTafsir: 10,
        stage3PointsPerQuestion: 10,
        finalRankingMode: "stage2_plus_stage3",
        honorsTopCount: 1,
      });
    expect(configResponse.status).toBe(200);

    const profile = await request(app)
      .get("/api/sard/teacher/student-stage-profile/bdr-701")
      .set("Authorization", teacherToken);
    expect(profile.status).toBe(200);
    expect(profile.body.eligibleNextStage).toBe(2);
    expect(profile.body.stage1.passed).toBe(true);
    expect(profile.body.randomQuestions.meaning).toHaveLength(2);
    expect(profile.body.randomQuestions.mutashabih).toHaveLength(1);

    const stage1Session = await SardSession.create({
      title: "جلسة المرحلة الأولى",
      date: "2027-01-01",
      stage: 1,
    });
    const stage2Session = await SardSession.create({
      title: "جلسة المرحلة الثانية",
      date: "2027-01-08",
      stage: 2,
    });
    const stage3Session = await SardSession.create({
      title: "جلسة المرحلة الثالثة",
      date: "2027-01-15",
      stage: 3,
    });
    const availableStage2 = await request(app)
      .get("/api/sard/available-sessions")
      .set("Authorization", `Bearer ${tokenFor(first)}`);
    expect(availableStage2.body.sessions.map((session) => session.stage)).toEqual([
      2,
    ]);

    const wrongStageBooking = await request(app)
      .post("/api/sard/book-session")
      .set("Authorization", `Bearer ${tokenFor(first)}`)
      .send({
        studentId: first._id,
        sessionId: stage1Session._id,
        gender: "male",
      });
    expect(wrongStageBooking.status).toBe(409);

    const stage2Booking = await request(app)
      .post("/api/sard/book-session")
      .set("Authorization", `Bearer ${tokenFor(first)}`)
      .send({
        studentId: first._id,
        sessionId: stage2Session._id,
        gender: "male",
      });
    expect(stage2Booking.status).toBe(200);

    const stage2Result = await request(app)
      .post("/api/sard/teacher/stage-evaluation")
      .set("Authorization", teacherToken)
      .send({
        studentId: first._id,
        stage: 2,
        meaningResults: [true, true],
        mutashabihatResults: ["half"],
      });
    expect(stage2Result.status).toBe(200);
    expect(stage2Result.body.evaluation).toMatchObject({
      finalScore: 11,
      maxScore: 16,
      passed: true,
    });
    expect((await User.findById(first._id)).bookedSessionId).toBeNull();
    expect(
      (await SardEvaluation.find({ studentId: first._id })).map(
        (evaluation) => evaluation.finalScore,
      ),
    ).toEqual([90]);

    const profileStage3 = await request(app)
      .get("/api/sard/teacher/student-stage-profile/BDR-701")
      .set("Authorization", teacherToken);
    expect(profileStage3.body.eligibleNextStage).toBe(3);
    expect(profileStage3.body.randomQuestions.meaning).toHaveLength(2);
    expect(profileStage3.body.randomQuestions.mutashabih).toHaveLength(1);
    expect(profileStage3.body.randomQuestions.tafsir).toHaveLength(2);
    const stage3Booking = await request(app)
      .post("/api/sard/book-session")
      .set("Authorization", `Bearer ${tokenFor(first)}`)
      .send({
        studentId: first._id,
        sessionId: stage3Session._id,
        gender: "male",
      });
    expect(stage3Booking.status).toBe(200);

    const firstStage3 = await request(app)
      .post("/api/sard/teacher/stage-evaluation")
      .set("Authorization", teacherToken)
      .send({
        studentId: first._id,
        stage: 3,
        meaningResults: ["full", "full"],
        mutashabihatResults: ["full"],
        tafsirResults: ["full", "half"],
      });
    expect(firstStage3.body.evaluation).toMatchObject({
      finalScore: 22,
      maxScore: 27,
      passed: true,
    });
    expect((await User.findById(first._id)).bookedSessionId).toBeNull();

    await request(app)
      .post("/api/sard/teacher/stage-evaluation")
      .set("Authorization", teacherToken)
      .send({
        studentId: second._id,
        stage: 2,
        meaningResults: [true, true],
        mutashabihatResults: ["full"],
      });
    await request(app)
      .post("/api/sard/teacher/stage-evaluation")
      .set("Authorization", teacherToken)
      .send({
        studentId: second._id,
        stage: 3,
        meaningResults: ["zero", "zero"],
        mutashabihatResults: ["zero"],
        tafsirResults: ["full", "zero"],
      });

    const leaderboard = await request(app).get(
      "/api/sard/final-leaderboard",
    );
    expect(leaderboard.status).toBe(200);
    expect(leaderboard.body.students.map((student) => student.competitionCode))
      .toEqual(["BDR-701", "BDR-702"]);
    expect(leaderboard.body.students[0]).toMatchObject({
      rank: 1,
      isHonored: true,
      stage2Score: 11,
      stage3Score: 22,
    });
    expect(leaderboard.body.students[1].isHonored).toBe(false);
  });

  it("draws junior and full-Juz questions by age in stages 2 and 3", async () => {
    const teacher = await createUser("Teacher");
    const teacherToken = `Bearer ${tokenFor(teacher)}`;
    const junior = await createUser("Student", {
      competitionCode: "BDR-801",
      age: 8,
    });
    const senior = await createUser("Student", {
      competitionCode: "BDR-802",
      age: 10,
    });
    const ageUnknown = await createUser("Student", {
      competitionCode: "BDR-803",
    });
    await Promise.all([
      createStage1Evaluation(junior, teacher, 90),
      createStage1Evaluation(senior, teacher, 90),
      createStage1Evaluation(ageUnknown, teacher, 90),
    ]);
    const config = await SardCompetitionConfig.create({
      _id: "sard-competition",
      stage2MeaningsCount: 20,
      stage2MutashabihatCount: 5,
      stage2PointsPerMeaning: 2,
      stage2PointsPerMutashabih: 10,
      stage2PassScore: 40,
      stage3QuestionsCount: 1,
      stage3MeaningsCount: 1,
      stage3MutashabihatCount: 1,
      stage3TafsirCount: 1,
    });
    const makeQuestion = (stage, category, number, surah, ageGroup) => ({
      stage,
      category,
      surah,
      ageGroup,
      questionText: `سؤال ${category} ${number}`,
      correctAnswer: "إجابة",
    });
    const bank = [
      ...Array.from({ length: 20 }, (_, index) =>
        makeQuestion(
          2,
          "meaning",
          index + 1,
          index % 2 ? "النازعات" : "النبأ",
          "under10",
        ),
      ),
      ...Array.from({ length: 20 }, (_, index) =>
        makeQuestion(2, "meaning", index + 1, "سورة عامة", "age10to20"),
      ),
      ...Array.from({ length: 5 }, (_, index) =>
        makeQuestion(2, "mutashabih", index + 1, "النبأ", "under10"),
      ),
      ...Array.from({ length: 5 }, (_, index) =>
        makeQuestion(2, "mutashabih", index + 1, "سورة عامة", "age10to20"),
      ),
      ...["under10", "age10to20", "over20"].flatMap((ageGroup) =>
        ["meaning", "mutashabih", "tafsir"].map((category, index) =>
          makeQuestion(3, category, index + 1, "سورة عامة", ageGroup),
        ),
      ),
    ];
    await SardQuestion.insertMany(bank);

    const profileFor = (code, query = "") =>
      request(app)
        .get(`/api/sard/teacher/student-stage-profile/${code}${query}`)
        .set("Authorization", teacherToken);
    const juniorStage2 = await profileFor("BDR-801");
    const seniorStage2 = await profileFor("BDR-802");
    expect(juniorStage2.body).toMatchObject({
      age: 8,
      isUnder10: true,
      syllabusLabel: expect.stringContaining("سورتا النبأ والنازعات"),
    });
    expect(juniorStage2.body.randomQuestions.meaning).toHaveLength(20);
    expect(juniorStage2.body.randomQuestions.mutashabih).toHaveLength(0);
    expect(juniorStage2.body.randomQuestions.meaning.every(
      (question) =>
        question.ageGroup === "under10" &&
        ["النبأ", "النازعات"].includes(question.surah),
    )).toBe(true);
    expect(seniorStage2.body.isUnder10).toBe(false);
    expect(seniorStage2.body.randomQuestions.meaning).toHaveLength(20);
    expect(seniorStage2.body.randomQuestions.mutashabih).toHaveLength(5);
    expect(
      [
        ...seniorStage2.body.randomQuestions.meaning,
        ...seniorStage2.body.randomQuestions.mutashabih,
      ].every((question) => question.ageGroup === "age10to20"),
    ).toBe(true);

    const juniorEvaluation = await request(app)
      .post("/api/sard/teacher/stage-evaluation")
      .set("Authorization", teacherToken)
      .send({
        studentId: junior._id,
        stage: 2,
        meaningResults: Array.from({ length: 20 }, (_, index) =>
          index < 9 ? "full" : "zero",
        ),
        mutashabihatResults: [],
      });
    expect(juniorEvaluation.status).toBe(200);
    expect(juniorEvaluation.body.evaluation).toMatchObject({
      finalScore: 18,
      maxScore: 40,
      passed: true,
    });

    const ageUnknownEvaluation = await request(app)
      .post("/api/sard/teacher/stage-evaluation")
      .set("Authorization", teacherToken)
      .send({
        studentId: ageUnknown._id,
        stage: 2,
        ageTrack: "under10",
        meaningResults: Array(20).fill("full"),
        mutashabihatResults: [],
      });
    expect(ageUnknownEvaluation.status).toBe(200);
    expect(ageUnknownEvaluation.body.evaluation).toMatchObject({
      finalScore: 40,
      maxScore: 40,
      passed: true,
    });

    const incompleteSeniorEvaluation = await request(app)
      .post("/api/sard/teacher/stage-evaluation")
      .set("Authorization", teacherToken)
      .send({
        studentId: senior._id,
        stage: 2,
        meaningResults: Array(20).fill("full"),
        mutashabihatResults: [],
      });
    expect(incompleteSeniorEvaluation.status).toBe(400);
    expect(incompleteSeniorEvaluation.body.message).toBe(
      "عدد إجابات المرحلة الثانية لا يطابق إعدادات المسابقة.",
    );

    const seniorEvaluation = await request(app)
      .post("/api/sard/teacher/stage-evaluation")
      .set("Authorization", teacherToken)
      .send({
        studentId: senior._id,
        stage: 2,
        meaningResults: Array(20).fill("full"),
        mutashabihatResults: Array(5).fill("full"),
      });
    expect(seniorEvaluation.status).toBe(200);
    expect(seniorEvaluation.body.evaluation).toMatchObject({
      maxScore: 90,
      passed: true,
    });
    expect(seniorEvaluation.body.evaluation.breakdown.mutashabihatScores)
      .toHaveLength(5);

    const juniorStage3 = await profileFor("BDR-801");
    const seniorStage3 = await profileFor("BDR-802");
    expect(juniorStage3.body.eligibleNextStage).toBe(3);
    for (const category of ["meaning", "mutashabih", "tafsir"]) {
      expect(juniorStage3.body.randomQuestions[category]).toHaveLength(1);
      expect(seniorStage3.body.randomQuestions[category]).toHaveLength(1);
      expect(juniorStage3.body.randomQuestions[category][0].ageGroup).toBe(
        "under10",
      );
      expect(seniorStage3.body.randomQuestions[category][0].ageGroup).toBe(
        "age10to20",
      );
    }
    const manuallySwitched = await profileFor("BDR-801", "?ageTrack=over20");
    expect(manuallySwitched.body.ageTrack).toBe("over20");
    expect(manuallySwitched.body.isUnder10).toBe(false);
    expect(manuallySwitched.body.randomQuestions.tafsir).toHaveLength(1);
    await config.deleteOne();
  });

  it("ranks Stage 3-only honors independently within each age track", async () => {
    const admin = await createUser("SuperAdmin");
    const teacher = await createUser("Teacher");
    const underHighStage2 = await createUser("Student", {
      firstName: "Stage2",
      competitionCode: "BDR-821",
      age: 8,
    });
    const underHighStage3 = await createUser("Student", {
      firstName: "Stage3",
      competitionCode: "BDR-822",
      age: 9,
    });
    const middle = await createUser("Student", {
      firstName: "Middle",
      competitionCode: "BDR-823",
      age: 15,
    });
    const adult = await createUser("Student", {
      firstName: "Adult",
      competitionCode: "BDR-824",
      age: 25,
    });
    const config = await SardCompetitionConfig.create({
      _id: "sard-competition",
      stage1MaxScore: 100,
      stage1PassScore: 50,
      stage2PassScore: 0,
      finalRankingMode: "stage3_only",
      honorsTopCount: 1,
      stage3MeaningsCount: 1,
      stage3MutashabihatCount: 1,
      stage3TafsirCount: 1,
      stage3PointsPerMeaning: 10,
      stage3PointsPerMutashabih: 10,
      stage3PointsPerTafsir: 10,
    });
    const students = [underHighStage2, underHighStage3, middle, adult];
    await Promise.all(
      students.map((student) => createStage1Evaluation(student, teacher, 90)),
    );
    for (const [index, student] of students.entries()) {
      await SardAdvancedEvaluation.create({
        studentId: student._id,
        stage: 2,
        evaluatedBy: { teacherId: teacher._id, name: "Teacher Tester" },
        finalScore: index === 0 ? 100 : 0,
        maxScore: 100,
        passed: true,
      });
      await SardAdvancedEvaluation.create({
        studentId: student._id,
        stage: 3,
        ageTrack: index < 2 ? "under10" : index === 2 ? "age10to20" : "over20",
        evaluatedBy: { teacherId: teacher._id, name: "Teacher Tester" },
        finalScore: [20, 30, 25, 15][index],
        maxScore: 30,
        passed: true,
      });
    }

    const response = await request(app).get("/api/sard/final-leaderboard");
    expect(response.status).toBe(200);
    const under10 = response.body.students.filter(
      (student) => student.ageTrack === "under10",
    );
    expect(under10.map((student) => student.competitionCode)).toEqual([
      "BDR-822",
      "BDR-821",
    ]);
    expect(under10.map((student) => student.totalScore)).toEqual([30, 20]);
    expect(under10.map((student) => student.rank)).toEqual([1, 2]);
    expect(
      response.body.students
        .filter((student) => student.ageTrack !== "under10")
        .map((student) => student.rank),
    ).toEqual([1, 1]);

    const board = await request(app)
      .get("/api/sard/admin/live-board")
      .set("Authorization", `Bearer ${tokenFor(admin)}`);
    expect(board.status).toBe(200);
    expect(board.body.contestants).toHaveLength(4);
    expect(board.body.contestants.map((student) => student.rank)).toContain(1);
    await config.deleteOne();
  });

  it("lets a SuperAdmin override a score, grant stage qualification, and book that stage", async () => {
    const admin = await createUser("SuperAdmin");
    const teacher = await createUser("Teacher");
    const student = await createUser("Student", {
      competitionCode: "BDR-901",
      gender: "male",
    });
    await createStage1Evaluation(student, teacher, 50);
    const session = await SardSession.create({
      title: "جلسة استثنائية للمرحلة الثانية",
      date: "2027-02-01",
      stage: 2,
    });

    const override = await request(app)
      .put("/api/sard/admin/override-result")
      .set("Authorization", `Bearer ${tokenFor(admin)}`)
      .send({
        studentId: student._id,
        scores: { 1: 30 },
        reason: "إعادة تسميع أمام اللجنة",
        manualQualification: {
          qualifiedStage: 2,
          enabled: true,
          reason: "إعادة تسميع أمام اللجنة",
        },
      });
    expect(override.status).toBe(200);
    const evaluation = await SardEvaluation.findOne({ studentId: student._id });
    expect(evaluation.finalScore).toBe(30);
    expect(evaluation.adminOverrides).toHaveLength(1);
    expect(evaluation.adminOverrides[0].reason).toBe("إعادة تسميع أمام اللجنة");

    const booking = await request(app)
      .post("/api/sard/book-session")
      .set("Authorization", `Bearer ${tokenFor(student)}`)
      .send({
        studentId: student._id,
        sessionId: session._id,
        gender: "male",
      });
    expect(booking.status).toBe(200);
    const profile = await request(app)
      .get("/api/sard/teacher/student-stage-profile/BDR-901")
      .set("Authorization", `Bearer ${tokenFor(teacher)}`);
    expect(profile.body.eligibleNextStage).toBe(2);
    expect(profile.body.manualQualifications[0]).toMatchObject({
      qualifiedStage: 2,
      reason: "إعادة تسميع أمام اللجنة",
      active: true,
    });
  });

  it("reports Stage 3-qualified and tested states for the admin results filters", async () => {
    const admin = await createUser("SuperAdmin");
    const teacher = await createUser("Teacher");
    const qualified = await createUser("Student", {
      competitionCode: "BDR-910",
    });
    const tested = await createUser("Student", {
      competitionCode: "BDR-911",
    });
    const manuallyQualified = await createUser("Student", {
      competitionCode: "BDR-912",
    });
    const config = await SardCompetitionConfig.create({
      _id: "sard-competition",
      stage1MaxScore: 100,
      stage1PassScore: 50,
      manualQualifications: [
        {
          studentId: manuallyQualified._id,
          qualifiedStage: 3,
          reason: "قرار اللجنة",
        },
      ],
    });
    await Promise.all([
      createStage1Evaluation(qualified, teacher, 90),
      createStage1Evaluation(tested, teacher, 90),
    ]);
    const stage2Evaluation = (studentId) =>
      SardAdvancedEvaluation.create({
        studentId,
        stage: 2,
        evaluatedBy: { teacherId: teacher._id, name: "Teacher Tester" },
        finalScore: 18,
        maxScore: 20,
        passed: true,
      });
    await Promise.all([
      stage2Evaluation(qualified._id),
      stage2Evaluation(tested._id),
      SardAdvancedEvaluation.create({
        studentId: tested._id,
        stage: 3,
        evaluatedBy: { teacherId: teacher._id, name: "Teacher Tester" },
        finalScore: 8,
        maxScore: 10,
        passed: true,
      }),
    ]);

    const response = await request(app)
      .get("/api/admin/sard/leaderboard")
      .set("Authorization", `Bearer ${tokenFor(admin)}`);
    expect(response.status).toBe(200);
    const resultsByCode = new Map(
      response.body.students.map((student) => [
        student.competitionCode,
        student,
      ]),
    );
    expect(resultsByCode.get("BDR-910")).toMatchObject({
      eligibleNextStage: 3,
      manualQualifications: [],
      stage1: { finalScore: 90, maxScore: 100, passed: true },
      stage2: { finalScore: 18, maxScore: 20, passed: true },
      stage3: null,
      stageProgress: {
        stage3Qualified: true,
        stage3: { evaluated: false },
      },
    });
    expect(resultsByCode.get("BDR-911")).toMatchObject({
      eligibleNextStage: "completed",
      stage3: { finalScore: 8, maxScore: 10, passed: true },
      stageProgress: {
        stage3Qualified: true,
        stage3: { evaluated: true, finalScore: 8 },
      },
    });
    expect(resultsByCode.get("BDR-912")).toMatchObject({
      eligibleNextStage: 3,
      manualQualifications: [
        expect.objectContaining({
          qualifiedStage: 3,
          reason: "قرار اللجنة",
        }),
      ],
      stageProgress: { stage3Qualified: true },
    });
    await config.deleteOne();
  });

  it("converts an incomplete Stage 1 evaluation without overwriting its encouragement history", async () => {
    const admin = await createUser("SuperAdmin");
    const teacher = await createUser("Teacher");
    const student = await createUser("Student", {
      competitionCode: "BDR-902",
    });
    const encouragementEvaluation = await SardEvaluation.create({
      studentId: student._id,
      teacherId: teacher._id,
      evaluatedBy: { teacherId: teacher._id, name: "Teacher Tester" },
      completionStatus: "incomplete",
      encouragementGrade: "ممتاز",
    });

    const response = await request(app)
      .put("/api/sard/admin/override-result")
      .set("Authorization", `Bearer ${tokenFor(admin)}`)
      .send({
        studentId: student._id,
        scores: { 1: 520 },
        reason: "إعادة تسميع كاملة",
      });

    expect(response.status).toBe(200);
    const evaluations = await SardEvaluation.find({ studentId: student._id })
      .sort({ createdAt: 1 })
      .lean();
    expect(evaluations).toHaveLength(2);
    expect(evaluations[0]).toMatchObject({
      _id: encouragementEvaluation._id,
      completionStatus: "incomplete",
      finalScore: null,
      maxScore: null,
      encouragementGrade: "ممتاز",
    });
    expect(evaluations[1]).toMatchObject({
      completionStatus: "completed",
      finalScore: 520,
      maxScore: 560,
    });
    expect(evaluations[1].adminOverrides[0]).toMatchObject({
      previousScore: null,
      previousCompletionStatus: "incomplete",
      previousEncouragementGrade: "ممتاز",
      newScore: 520,
      reason: "إعادة تسميع كاملة",
    });
  });
});
