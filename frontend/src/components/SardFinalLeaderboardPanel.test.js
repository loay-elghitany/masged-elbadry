import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import SardFinalLeaderboardPanel from "./SardFinalLeaderboardPanel";
import api from "../api/axios";

jest.mock("../api/axios", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    put: jest.fn(),
  },
}));

const contestants = [
  {
    _id: "qualified",
    competitionCode: "BDR-910",
    firstName: "Amina",
    lastName: "Ali",
    eligibleNextStage: 3,
    stage1: { finalScore: 90, maxScore: 100, passed: true },
    stage2: { finalScore: 18, maxScore: 20, passed: true },
    stage3: null,
    manualQualifications: [],
    stageProgress: {
      stage1: { normalizedScore: 90 },
      stage2: { finalScore: 18 },
      stage3: { evaluated: false },
      stage3Qualified: true,
    },
  },
  {
    _id: "tested",
    competitionCode: "BDR-911",
    firstName: "Yusuf",
    lastName: "Omar",
    eligibleNextStage: "completed",
    stage1: { finalScore: 92, maxScore: 100, passed: true },
    stage2: { finalScore: 19, maxScore: 20, passed: true },
    stage3: { finalScore: 9, maxScore: 10, passed: true },
    manualQualifications: [{ qualifiedStage: 3, reason: "قرار اللجنة" }],
    stageProgress: {
      stage1: { normalizedScore: 92 },
      stage2: { finalScore: 19 },
      stage3: { evaluated: true, finalScore: 9 },
      stage3Qualified: true,
    },
  },
  {
    _id: "not-qualified",
    competitionCode: "BDR-912",
    firstName: "Sara",
    lastName: "Hassan",
    eligibleNextStage: "eliminated",
    stage1: { finalScore: 30, maxScore: 100, passed: false },
    stage2: null,
    stage3: null,
    manualQualifications: [],
    stageProgress: {
      stage1: { normalizedScore: 30 },
      stage2: { evaluated: false },
      stage3: { evaluated: false },
      stage3Qualified: false,
    },
  },
];

beforeEach(() => {
  api.get.mockImplementation((url) => {
    if (url === "/sard/final-leaderboard") {
      return Promise.resolve({
        data: {
          students: [
            {
              _id: "tested",
              rank: 1,
              stage1Score: 92,
              stage2Score: 19,
              stage3Score: 9,
              totalScore: 28,
              isHonored: true,
            },
          ],
        },
      });
    }
    if (url === "/admin/sard/leaderboard") {
      return Promise.resolve({ data: { students: contestants } });
    }
    return Promise.resolve({ data: {} });
  });
});

afterEach(() => {
  jest.clearAllMocks();
});

test("tracks all stages and filters qualification and honoring status", async () => {
  render(<SardFinalLeaderboardPanel active />);

  const table = await screen.findByRole("table");
  await waitFor(() => expect(within(table).getByText("BDR-912")).toBeInTheDocument());
  expect(within(table).getByText("BDR-910")).toBeInTheDocument();

  fireEvent.click(
    screen.getByRole("button", { name: "المرحلة الثانية (المعاني والمتشابهات)" }),
  );
  expect(within(table).getByText("BDR-910")).toBeInTheDocument();
  expect(within(table).getByText("BDR-911")).toBeInTheDocument();
  expect(within(table).queryByText("BDR-912")).not.toBeInTheDocument();

  fireEvent.click(
    screen.getByRole("button", { name: "المرحلة الثالثة (الاختبار الشامل)" }),
  );
  expect(within(table).getByText("BDR-910")).toBeInTheDocument();
  expect(within(table).getByText("BDR-911")).toBeInTheDocument();
  expect(within(table).queryByText("BDR-912")).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "لم يختبر بعد" }));
  expect(within(table).getByText("BDR-910")).toBeInTheDocument();
  expect(within(table).queryByText("BDR-911")).not.toBeInTheDocument();

  fireEvent.click(
    screen.getByRole("button", { name: "الترتيب النهائي والتكريم" }),
  );
  expect(within(table).getByText("BDR-911")).toBeInTheDocument();
  expect(within(table).queryByText("BDR-910")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "المكرمون" }));
  expect(within(table).getByText("BDR-911")).toBeInTheDocument();
  expect(within(table).queryByText("BDR-910")).not.toBeInTheDocument();
  expect(
    within(table).getByRole("button", { name: "إدارة النتيجة والتأهل" }),
  ).toBeInTheDocument();
});
