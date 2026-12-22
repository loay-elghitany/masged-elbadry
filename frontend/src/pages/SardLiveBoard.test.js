import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import SardLiveBoard from "./SardLiveBoard";
import api from "../api/axios";

jest.mock("../api/axios", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

const contestants = [
  {
    _id: "a1",
    firstName: "Ali",
    lastName: "One",
    competitionCode: "BDR-101",
    ageTrack: "under10",
    stage3Score: 90,
    maxScore: 100,
  },
  {
    _id: "b1",
    firstName: "Yusuf",
    lastName: "Four",
    competitionCode: "BDR-104",
    ageTrack: "age10to20",
    stage3Score: 95,
    maxScore: 100,
  },
];

beforeEach(() => {
  api.get.mockResolvedValue({ data: { contestants } });
  window.requestAnimationFrame = jest.fn(() => 1);
  window.cancelAnimationFrame = jest.fn();
});

afterEach(() => jest.clearAllMocks());

test("shows mixed Stage 3 results and live-board controls", async () => {
  render(<SardLiveBoard />);

  expect(await screen.findAllByText("Ali One")).not.toHaveLength(0);
  expect(screen.getAllByText("Yusuf Four").length).toBeGreaterThan(0);
  expect(screen.getAllByText("BDR-101").length).toBeGreaterThan(0);
  expect(screen.getByText(/مباشر • يتجدد تلقائياً/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "ملء الشاشة" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "إيقاف التمرير" }));
  expect(screen.getByRole("button", { name: "استئناف التمرير" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "انتظروا إعلان الأوائل" }));
  expect(screen.getByRole("heading", { name: "انتظروا إعلان الأوائل" })).toBeInTheDocument();
});
