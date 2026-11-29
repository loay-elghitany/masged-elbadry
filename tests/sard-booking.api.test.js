process.env.JWT_SECRET = process.env.JWT_SECRET || "sard-booking-test-secret";

const request = require("supertest");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { MongoMemoryServer } = require("mongodb-memory-server");
const app = require("../src/app");
const User = require("../src/models/user.model");
const SardSession = require("../src/models/sardSession.model");
const SardEvaluation = require("../src/models/sardEvaluation.model");

let mongoServer;

const tokenFor = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET);

const createUser = (role, overrides = {}) =>
  User.create({
    firstName: role,
    lastName: "Test",
    email: `${role.toLowerCase()}-${new mongoose.Types.ObjectId()}@example.com`,
    password: "password123",
    role,
    ...(role === "Student" ? { competitionCode: "BDR-901" } : {}),
    ...overrides,
  });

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

describe("Sard Friday session booking", () => {
  it("protects admin session management and atomically enforces gender capacity", async () => {
    const admin = await createUser("SuperAdmin");
    const student = await createUser("Student");
    const session = await SardSession.create({
      title: "الجمعة 4 ديسمبر 2026",
      date: "2026-12-04",
      maxBoys: 1,
      maxGirls: 0,
    });

    expect((await request(app).get("/api/sard/sessions")).status).toBe(401);
    const first = await request(app)
      .post("/api/sard/book-session")
      .set("Authorization", `Bearer ${tokenFor(student)}`)
      .send({ studentId: student._id, sessionId: session._id, gender: "male" });
    expect(first.status).toBe(200);
    expect(first.body.student.bookedSessionId).toBe(String(session._id));

    const second = await createUser("Student", {
      competitionCode: "BDR-902",
    });
    const full = await request(app)
      .post("/api/sard/book-session")
      .set("Authorization", `Bearer ${tokenFor(second)}`)
      .send({ studentId: second._id, sessionId: session._id, gender: "male" });
    expect(full.status).toBe(409);
    expect(full.body.message).toMatch(/اكتمل عدد المقاعد/);

    const sessions = await request(app)
      .get("/api/sard/sessions")
      .set("Authorization", `Bearer ${tokenFor(admin)}`);
    expect(sessions.status).toBe(200);
    expect(sessions.body.sessions[0]).toMatchObject({
      bookedBoysCount: 1,
      bookedGirlsCount: 0,
      totalBookedCount: 1,
      checkedInCount: 0,
    });
  });

  it("allows a parent to book only their child and cancel to free capacity", async () => {
    const child = await createUser("Student", { competitionCode: "BDR-903" });
    const otherChild = await createUser("Student", { competitionCode: "BDR-904" });
    const parent = await createUser("Parent", { childrenIds: [child._id] });
    const session = await SardSession.create({
      title: "الجمعة",
      date: "2026-12-11",
      maxBoys: 1,
    });
    const parentToken = `Bearer ${tokenFor(parent)}`;

    const denied = await request(app)
      .post("/api/sard/book-session")
      .set("Authorization", parentToken)
      .send({ studentId: otherChild._id, sessionId: session._id, gender: "male" });
    expect(denied.status).toBe(403);

    const booked = await request(app)
      .post("/api/sard/book-session")
      .set("Authorization", parentToken)
      .send({ studentId: child._id, sessionId: session._id, gender: "male" });
    expect(booked.status).toBe(200);

    const cancelled = await request(app)
      .delete(`/api/sard/book-session/${child._id}`)
      .set("Authorization", parentToken);
    expect(cancelled.status).toBe(200);
    expect(await User.findById(child._id)).toMatchObject({
      bookedSessionId: null,
      bookedAt: null,
      checkedIn: false,
    });
  });

  it("unlinks bookings when an admin deletes a session without touching evaluations", async () => {
    const admin = await createUser("SuperAdmin");
    const teacher = await createUser("Teacher");
    const student = await createUser("Student");
    const evaluation = await SardEvaluation.create({
      studentId: student._id,
      teacherId: teacher._id,
      evaluatedBy: { teacherId: teacher._id, name: "Teacher Test" },
      maxScore: 100,
      hesitationCount: 0,
      alertCount: 0,
      correctionCount: 0,
      teacherNote: "يجب أن تبقى نتيجة التقييم كما هي.",
    });
    const session = await SardSession.create({
      title: "الجمعة",
      date: "2026-12-18",
    });
    await User.updateOne(
      { _id: student._id },
      {
        $set: {
          bookedSessionId: session._id,
          bookedAt: new Date(),
          gender: "male",
          checkedIn: true,
        },
      },
    );

    const response = await request(app)
      .delete(`/api/sard/sessions/${session._id}`)
      .set("Authorization", `Bearer ${tokenFor(admin)}`);
    expect(response.status).toBe(200);
    const updatedStudent = await User.findById(student._id);
    expect(updatedStudent.bookedSessionId).toBeNull();
    expect(updatedStudent.bookedAt).toBeNull();
    expect(updatedStudent.checkedIn).toBe(false);
    expect(updatedStudent.competitionCode).toBe("BDR-901");
    expect(await SardSession.findById(session._id)).toBeNull();
    expect(await SardEvaluation.findById(evaluation._id)).toMatchObject({
      teacherNote: "يجب أن تبقى نتيجة التقييم كما هي.",
      finalScore: 100,
    });
  });

  it("allows only one concurrent booking for the final capacity slot", async () => {
    const first = await createUser("Student", { competitionCode: "BDR-905" });
    const second = await createUser("Student", { competitionCode: "BDR-906" });
    const session = await SardSession.create({
      title: "الجمعة",
      date: "2026-12-25",
      maxBoys: 1,
    });

    const responses = await Promise.all(
      [first, second].map((student) =>
        request(app)
          .post("/api/sard/book-session")
          .set("Authorization", `Bearer ${tokenFor(student)}`)
          .send({
            studentId: student._id,
            sessionId: session._id,
            gender: "male",
          }),
      ),
    );
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(await User.countDocuments({ bookedSessionId: session._id })).toBe(1);
    expect(
      responses.find((response) => response.status === 200).body.student.password,
    ).toBeUndefined();
  });

  it("supports admin session, attendee, and door check-in operations", async () => {
    const admin = await createUser("SuperAdmin");
    const student = await createUser("Student", { competitionCode: "BDR-908" });
    const parent = await createUser("Parent", {
      firstName: "Parent",
      lastName: "Name",
      childrenIds: [student._id],
    });
    await User.updateOne({ _id: student._id }, { $set: { parentId: parent._id } });
    const adminToken = `Bearer ${tokenFor(admin)}`;

    const created = await request(app)
      .post("/api/sard/sessions")
      .set("Authorization", adminToken)
      .send({ title: "الجمعة 1 يناير 2027", date: "2027-01-01" });
    expect(created.status).toBe(201);
    expect(created.body.session.maxBoys).toBe(150);
    const sessionId = created.body.session._id;

    const assigned = await request(app)
      .patch(`/api/sard/students/${student._id}/booking`)
      .set("Authorization", adminToken)
      .send({ bookedSessionId: sessionId, gender: "male" });
    expect(assigned.status).toBe(200);
    expect(assigned.body.student.password).toBeUndefined();

    const checkIn = await request(app)
      .patch(`/api/sard/students/${student._id}/booking`)
      .set("Authorization", adminToken)
      .send({ checkedIn: true });
    expect(checkIn.status).toBe(200);

    const attendees = await request(app)
      .get(`/api/sard/sessions/${sessionId}/attendees`)
      .set("Authorization", adminToken);
    expect(attendees.body.attendees[0]).toMatchObject({
      competitionCode: "BDR-908",
      parentName: "Parent Name",
      checkedIn: true,
    });

    const updated = await request(app)
      .patch(`/api/sard/sessions/${sessionId}`)
      .set("Authorization", adminToken)
      .send({ isOpen: false, maxBoys: 200 });
    expect(updated.body.session.isOpen).toBe(false);
    const available = await request(app)
      .get("/api/sard/available-sessions")
      .set("Authorization", `Bearer ${tokenFor(student)}`);
    expect(available.body.sessions).toHaveLength(0);
  });

  it("returns existing evaluation notes in both student and parent dashboards", async () => {
    const teacher = await createUser("Teacher");
    const student = await createUser("Student", {
      competitionCode: "BDR-907",
      sardEvaluated: true,
    });
    const parent = await createUser("Parent", { childrenIds: [student._id] });
    await SardEvaluation.create({
      studentId: student._id,
      teacherId: teacher._id,
      evaluatedBy: { teacherId: teacher._id, name: "Teacher Test" },
      maxScore: 100,
      hesitationCount: 0,
      alertCount: 0,
      correctionCount: 0,
      teacherNote: "ملاحظة محفوظة للاختبار.",
    });

    const studentResponse = await request(app)
      .get("/api/student/dashboard")
      .set("Authorization", `Bearer ${tokenFor(student)}`);
    const parentResponse = await request(app)
      .get("/api/parent/dashboard")
      .set("Authorization", `Bearer ${tokenFor(parent)}`);

    expect(studentResponse.body.sardEvaluation.teacherNote).toBe(
      "ملاحظة محفوظة للاختبار.",
    );
    expect(parentResponse.body.children[0].sardEvaluation.teacherNote).toBe(
      "ملاحظة محفوظة للاختبار.",
    );
  });
});
