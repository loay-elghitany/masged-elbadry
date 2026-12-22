import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SardAdminStagesPanel from "./SardAdminStagesPanel";
import api from "../api/axios";

jest.mock("../api/axios", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    put: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

const readiness = {
  under10: {
    meaning: { active: 5, required: 5, ready: true },
    mutashabih: { active: 1, required: 2, ready: false },
    tafsir: { active: 5, required: 5, ready: true },
  },
  age10to20: {
    meaning: { active: 2, required: 5, ready: false },
    mutashabih: { active: 2, required: 2, ready: true },
    tafsir: { active: 3, required: 5, ready: false },
  },
  over20: {
    meaning: { active: 5, required: 5, ready: true },
    mutashabih: { active: 2, required: 2, ready: true },
    tafsir: { active: 5, required: 5, ready: true },
  },
};

beforeEach(() => {
  api.get.mockImplementation((url) => {
    if (url === "/sard/config") {
      return Promise.resolve({ data: { config: {} } });
    }
    return Promise.resolve({ data: { questions: [], readiness } });
  });
});

afterEach(() => jest.clearAllMocks());

test("shows Stage 3 readiness for each age track and filters questions by track", async () => {
  render(<SardAdminStagesPanel active />);
  fireEvent.click(screen.getByRole("button", { name: "بنك الأسئلة" }));

  expect(await screen.findAllByText(/2\s*\/\s*5/)).not.toHaveLength(0);
  expect(screen.getAllByText(/1\s*\/\s*2/)).not.toHaveLength(0);
  expect(screen.getAllByText(/يحتاج أسئلة/).length).toBeGreaterThan(0);

  fireEvent.change(screen.getByLabelText("تصفية حسب المسار العمري"), {
    target: { value: "age10to20" },
  });
  await waitFor(() => {
    expect(api.get).toHaveBeenCalledWith(
      "/sard/questions",
      expect.objectContaining({
        params: {
          stage: 3,
          category: "tafsir",
          ageGroup: "age10to20",
        },
      }),
    );
  });
});
