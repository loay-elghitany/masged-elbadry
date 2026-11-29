import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SardBookingCard from "./SardBookingCard";
import api from "../api/axios";

jest.mock("../api/axios", () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    delete: jest.fn(),
  },
}));

const session = {
  _id: "session-1",
  title: "الجمعة 4 ديسمبر 2026",
  date: "2026-12-04",
  notes: "يرجى إحضار المصحف.",
  remainingBoys: 1,
  remainingGirls: 0,
};

beforeEach(() => {
  jest.clearAllMocks();
  api.post.mockResolvedValue({ data: {} });
  api.delete.mockResolvedValue({ data: {} });
});

test("books a Friday slot after the student selects a gender", async () => {
  const onRefresh = jest.fn();
  render(
    <SardBookingCard
      student={{
        _id: "student-1",
        firstName: "Yusuf",
        lastName: "Ahmed",
        competitionCode: "BDR-101",
        sardEvaluated: false,
        gender: "",
      }}
      sessions={[session]}
      onRefresh={onRefresh}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "ولد" }));
  fireEvent.click(
    screen.getByRole("radio", { name: /الجمعة 4 ديسمبر 2026/ }),
  );
  fireEvent.click(screen.getByRole("button", { name: "تأكيد حجز الموعد" }));

  await waitFor(() => {
    expect(api.post).toHaveBeenCalledWith("/sard/book-session", {
      studentId: "student-1",
      sessionId: "session-1",
      gender: "male",
    });
  });
  expect(onRefresh).toHaveBeenCalled();
  expect(await screen.findByText("تم تأكيد حجز موعد الجمعة بنجاح.")).toBeInTheDocument();
});

test("cancels the student's existing booking", async () => {
  render(
    <SardBookingCard
      student={{
        _id: "student-1",
        firstName: "Yusuf",
        lastName: "Ahmed",
        competitionCode: "BDR-101",
        sardEvaluated: false,
        gender: "male",
        bookedSessionId: session,
      }}
      sessions={[session]}
      onRefresh={jest.fn()}
    />,
  );

  fireEvent.click(
    screen.getByRole("button", { name: "تغيير الموعد أو إلغاء الحجز" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "إلغاء الحجز" }));

  await waitFor(() => {
    expect(api.delete).toHaveBeenCalledWith("/sard/book-session/student-1");
  });
});
