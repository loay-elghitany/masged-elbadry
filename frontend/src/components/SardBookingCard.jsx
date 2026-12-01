import React, { useEffect, useState } from "react";
import api from "../api/axios";
import { getApiErrorMessage } from "../utils/apiError";

const formatSessionDate = (date) =>
  new Intl.DateTimeFormat("ar-EG", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(date));

export default function SardBookingCard({
  student,
  sessions,
  onRefresh,
  onGenderChange,
}) {
  const eligibleStage =
    student.eligibleStage !== undefined
      ? student.eligibleStage
      : student.sardEvaluated
        ? null
        : 1;
  const stageSessions = student.availableSessions || sessions;
  const [gender, setGender] = useState(student.gender || "");
  const [sessionId, setSessionId] = useState("");
  const [changingBooking, setChangingBooking] = useState(false);
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState("");
  const [statusIsError, setStatusIsError] = useState(false);

  useEffect(() => {
    setGender(student.gender || "");
  }, [student.gender]);

  useEffect(() => {
    const firstAvailable = stageSessions.find((session) =>
      gender === "female"
        ? session.remainingGirls > 0
        : session.remainingBoys > 0,
    );
    const selected = stageSessions.find((session) => session._id === sessionId);
    const selectedRemaining =
      gender === "female"
        ? selected?.remainingGirls
        : selected?.remainingBoys;
    if (!selected || (gender && selectedRemaining === 0)) {
      setSessionId(firstAvailable?._id || "");
    }
  }, [gender, stageSessions, sessionId]);

  const bookedSession =
    student.bookedSessionId && typeof student.bookedSessionId === "object"
      ? student.bookedSessionId
      : null;
  const hasBooking = Boolean(student.bookedSessionId);
  const isBooked =
    hasBooking &&
    (eligibleStage === null ||
      (bookedSession?.stage || 1) === eligibleStage);

  const chooseGender = (value) => {
    setGender(value);
    onGenderChange?.(student._id, value);
  };

  const book = async (event) => {
    event.preventDefault();
    if (!gender || !sessionId) {
      setStatus("يرجى اختيار الجنس وموعد الجمعة أولاً.");
      setStatusIsError(true);
      return;
    }
    setWorking(true);
    setStatus("");
    try {
      await api.post("/sard/book-session", {
        studentId: student._id,
        sessionId,
        gender,
      });
      setStatus("تم تأكيد حجز موعد الجمعة بنجاح.");
      setStatusIsError(false);
      setChangingBooking(false);
      await onRefresh();
    } catch (error) {
      setStatus(getApiErrorMessage(error, "تعذر حجز الموعد. حاول مرة أخرى."));
      setStatusIsError(true);
    } finally {
      setWorking(false);
    }
  };

  const cancel = async () => {
    setWorking(true);
    setStatus("");
    try {
      await api.delete(`/sard/book-session/${student._id}`);
      setStatus("تم إلغاء الحجز بنجاح.");
      setStatusIsError(false);
      setChangingBooking(false);
      await onRefresh();
    } catch (error) {
      setStatus(getApiErrorMessage(error, "تعذر إلغاء الحجز."));
      setStatusIsError(true);
    } finally {
      setWorking(false);
    }
  };

  if (!eligibleStage || ![1, 2, 3].includes(eligibleStage)) return null;

  return (
    <section className="rounded-3xl border border-sky-200 bg-white p-5 shadow-sm" dir="rtl">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-lg font-extrabold text-slate-900">
            حجز موعد المرحلة {eligibleStage} — مسابقة سرد جزء عمّ
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {student.firstName} {student.lastName}
            {student.competitionCode ? ` — ${student.competitionCode}` : ""}
          </p>
        </div>
        {isBooked && !changingBooking && (
          <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-sm font-bold text-emerald-900">
            تم الحجز
          </span>
        )}
      </div>

      {isBooked && bookedSession && !changingBooking ? (
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
          <p className="text-lg font-black">{bookedSession.title}</p>
          <p className="mt-1 text-sm">{formatSessionDate(bookedSession.date)}</p>
          <p className="mt-3 text-sm leading-6">
            {bookedSession.notes || "يرجى الحضور قبل صلاة العصر بـ 30 دقيقة وإحضار المصحف."}
          </p>
          <button
            type="button"
            onClick={() => setChangingBooking(true)}
            className="mt-4 min-h-11 rounded-xl border border-emerald-700 px-4 py-2 text-sm font-bold text-emerald-900 hover:bg-emerald-100"
          >
            تغيير الموعد أو إلغاء الحجز
          </button>
        </div>
      ) : (
        <form onSubmit={book} className="mt-4 space-y-4">
          {!student.gender && (
            <fieldset>
              <legend className="mb-2 text-sm font-bold text-slate-700">اختر الجنس</legend>
              <div className="flex flex-wrap gap-2">
                {[
                  ["male", "ولد"],
                  ["female", "بنت"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={gender === value}
                    onClick={() => chooseGender(value)}
                    className={`min-h-11 rounded-xl border px-4 py-2 text-sm font-bold ${
                      gender === value
                        ? "border-quran-700 bg-quran-700 text-white"
                        : "border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {isBooked && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={cancel}
                disabled={working}
                className="min-h-11 rounded-xl border border-rose-300 px-4 py-2 text-sm font-bold text-rose-800 disabled:opacity-50"
              >
                إلغاء الحجز
              </button>
              <button
                type="button"
                onClick={() => setChangingBooking(false)}
                className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700"
              >
                رجوع
              </button>
            </div>
          )}

          {stageSessions.length ? (
            <fieldset>
              <legend className="mb-2 text-sm font-bold text-slate-700">المواعيد المتاحة</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {stageSessions.map((session) => {
                  const remaining =
                    gender === "female"
                      ? session.remainingGirls
                      : session.remainingBoys;
                  return (
                    <label
                      key={session._id}
                      className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-xl border p-3 ${
                        sessionId === session._id
                          ? "border-quran-600 bg-quran-50"
                          : "border-slate-200"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`session-${student._id}`}
                        value={session._id}
                        checked={sessionId === session._id}
                        onChange={() => setSessionId(session._id)}
                        disabled={!gender || remaining === 0}
                        className="h-4 w-4 accent-emerald-700"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold text-slate-900">{session.title}</span>
                        <span className="mt-1 block text-xs text-slate-600">
                          {formatSessionDate(session.date)}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${
                          remaining > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {remaining > 0
                          ? `متاح - متبقي ${remaining} مقعد`
                          : "مكتمل العدد"}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
              لا توجد مواعيد حجز مفتوحة حالياً.
            </p>
          )}

          <button
            type="submit"
            disabled={working || !gender || !sessionId}
            className="min-h-12 rounded-xl bg-emerald-700 px-5 py-3 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {working ? "جارٍ حفظ الحجز..." : "تأكيد حجز الموعد"}
          </button>
        </form>
      )}

      {status && (
        <p
          role={statusIsError ? "alert" : "status"}
          className={`mt-3 rounded-xl p-3 text-sm font-semibold ${
            statusIsError ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"
          }`}
        >
          {status}
        </p>
      )}
    </section>
  );
}
