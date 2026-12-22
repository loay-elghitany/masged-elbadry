process.env.JWT_SECRET = process.env.JWT_SECRET || "camp-test-secret";

const request = require("supertest");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { MongoMemoryServer } = require("mongodb-memory-server");
const app = require("../src/app");
const User = require("../src/models/user.model");
const CampRegistration = require("../src/models/campRegistration.model");

let mongoServer;
const tokenFor = (user) => jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "24h" });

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

describe("Mid-Year Camp", () => {
  it("registers existing and new students and creates a BDR code", async () => {
    const existing = await User.create({
      firstName: "Sara", lastName: "Ali", email: "sara@example.com", password: "password123",
      role: "Student", competitionCode: "BDR-700", ageOrGrade: "9",
    });
    const lookup = await request(app).post("/api/camp/lookup").send({ competitionCode: "BDR-700" });
    expect(lookup.status).toBe(200);
    expect(lookup.body.student.name).toContain("Sara");

    const existingRegistration = await request(app).post("/api/camp/register").send({ existingStudentId: existing._id });
    expect(existingRegistration.status).toBe(201);

    const newRegistration = await request(app).post("/api/camp/register").send({
      parentName: "Mona", parentPhone: "01012345678", studentName: "Omar Hassan",
      ageOrGrade: "10", notes: "New camp student",
    });
    expect(newRegistration.status).toBe(201);
    expect(newRegistration.body.student.competitionCode).toMatch(/^BDR-\d+$/);
  });

  it("creates Day 8, records attendance points, quizzes once, redeems and cancels", async () => {
    const admin = await User.create({ firstName: "Admin", lastName: "Camp", email: "admin-camp@example.com", password: "password123", role: "SuperAdmin" });
    const student = await User.create({
      firstName: "Khaled", lastName: "Omar", email: "khaled@example.com", password: "password123",
      role: "Student", competitionCode: "BDR-800",
    });
    await CampRegistration.create({ studentId: student._id, ageOrGrade: "11" });
    const adminToken = tokenFor(admin);
    const studentToken = tokenFor(student);

    let response = await request(app).post("/api/admin/camp/days").set("Authorization", `Bearer ${adminToken}`).send({ dayNumber: 8, title: "اليوم الثامن", isQuizOpen: false });
    expect(response.status).toBe(201);
    const day8 = response.body.day;

    response = await request(app).post("/api/admin/camp/attendance").set("Authorization", `Bearer ${adminToken}`).send({
      dayId: day8._id, competitionCode: "BDR-800", status: "present", recitationPoints: 6, effortPoints: 4,
    });
    expect(response.status).toBe(200);
    let registration = await CampRegistration.findOne({ studentId: student._id });
    expect(registration.totalCampPoints).toBe(25);

    await request(app).put(`/api/admin/camp/days/${day8._id}`).set("Authorization", `Bearer ${adminToken}`).send({
      isQuizOpen: true,
      quizQuestions: [{ questionText: "2+2?", options: ["3", "4"], correctIndex: 1, points: 5 }],
    });
    response = await request(app).post(`/api/student/camp/days/${day8._id}/quiz`).set("Authorization", `Bearer ${studentToken}`).send({ answers: [1] });
    expect(response.status).toBe(201);
    expect(response.body.submission.awardedPoints).toBe(5);
    response = await request(app).post(`/api/student/camp/days/${day8._id}/quiz`).set("Authorization", `Bearer ${studentToken}`).send({ answers: [1] });
    expect(response.status).toBe(409);

    const rewardResponse = await request(app).post("/api/admin/camp/rewards").set("Authorization", `Bearer ${adminToken}`).send({ title: "خصم الرحلة", pointsCost: 10, stock: 1, isActive: true });
    expect(rewardResponse.status).toBe(201);
    const reward = rewardResponse.body.reward;
    response = await request(app).post(`/api/student/camp/rewards/${reward._id}/redeem`).set("Authorization", `Bearer ${studentToken}`);
    expect(response.status).toBe(201);
    registration = await CampRegistration.findOne({ studentId: student._id });
    expect(registration.totalCampPoints).toBe(30);
    expect(registration.spentCampPoints).toBe(10);

    const redeemed = response.body.redemption;
    await request(app).put(`/api/admin/camp/redemptions/${redeemed._id}`).set("Authorization", `Bearer ${adminToken}`).send({ status: "cancelled" });
    registration = await CampRegistration.findOne({ studentId: student._id });
    expect(registration.spentCampPoints).toBe(0);
    const refundedReward = await require("../src/models/campReward.model").findById(reward._id);
    expect(refundedReward.stock).toBe(1);
  });
});
