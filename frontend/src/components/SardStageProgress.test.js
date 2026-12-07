import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import SardStageProgress from "./SardStageProgress";
import { downloadPdfFile } from "../utils/studyMaterials";

jest.mock("../utils/studyMaterials", () => ({
  downloadPdfFile: jest.fn(),
  getPdfViewUrl: jest.fn((url) => url),
}));

afterEach(() => jest.clearAllMocks());

test("shows each advanced-stage study file and connects its open and download actions", () => {
  render(
    <SardStageProgress
      student={{
        competitionCode: "BDR-101",
        stageProgress: {
          stage1: { evaluated: true, passed: true },
          stage2: { evaluated: false, passed: false },
          stage3: { evaluated: false, passed: false },
        },
        competitionConfig: {
          studyMaterials: [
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
              title: "تفسير جزء عمّ الميسّر",
              url: "https://example.com/tafsir.pdf",
            },
          ],
        },
      }}
    />,
  );

  expect(
    screen.getByRole("region", {
      name: "حقيبة المذاكرة للمراحل المتقدمة (ملفات PDF)",
    }),
  ).toBeInTheDocument();
  expect(screen.getByText("ملفات المرحلة الثانية")).toBeInTheDocument();
  expect(screen.getByText("ملفات المرحلة الثالثة")).toBeInTheDocument();
  expect(screen.getByText("معاني كلمات جزء عمّ")).toBeInTheDocument();
  expect(screen.getByText("متشابهات جزء عمّ")).toBeInTheDocument();

  const openLinks = screen.getAllByRole("link", { name: "فتح وقراءة" });
  expect(openLinks).toHaveLength(3);
  expect(openLinks[0]).toHaveAttribute("target", "_blank");
  fireEvent.click(screen.getAllByRole("button", { name: "تحميل PDF" })[1]);
  expect(downloadPdfFile).toHaveBeenCalledWith(
    "https://example.com/mutashabihat.pdf",
    "متشابهات جزء عمّ",
  );
});

test("labels a manually qualified next stage as an exceptional qualification", () => {
  render(
    <SardStageProgress
      student={{
        competitionCode: "BDR-102",
        stageProgress: {
          stage1: { evaluated: true, passed: false },
          stage2: {
            evaluated: false,
            passed: false,
            manuallyQualified: true,
          },
          stage3: { evaluated: false, passed: false },
        },
        competitionConfig: {},
      }}
    />,
  );

  expect(screen.getByText("مؤهل استثنائياً")).toBeInTheDocument();
});
