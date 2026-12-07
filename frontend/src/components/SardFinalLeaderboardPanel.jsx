import React, { useEffect, useMemo, useState } from "react";
import api from "../api/axios";
import { getApiErrorMessage } from "../utils/apiError";
import SardResultManagementModal from "./SardResultManagementModal";

export default function SardFinalLeaderboardPanel({ active, onResultsChanged }) {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedHonoree, setSelectedHonoree] = useState(null);
  const [selectedResultStudent, setSelectedResultStudent] = useState(null);
  const [status, setStatus] = useState("");
  const [working, setWorking] = useState(false);

  const loadLeaderboard = async () => {
    const { data } = await api.get("/sard/final-leaderboard");
    setStudents(data.students || []);
  };

  useEffect(() => {
    if (!active) return undefined;
    let mounted = true;
    api
      .get("/sard/final-leaderboard")
      .then(({ data }) => {
        if (mounted) setStudents(data.students || []);
      })
      .catch((error) => {
        if (mounted) {
          setStatus(
            getApiErrorMessage(error, "تعذر تحميل الترتيب النهائي."),
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, [active]);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) =>
      `${student.competitionCode} ${student.firstName} ${student.lastName}`
        .toLowerCase()
        .includes(query),
    );
  }, [students, search]);

  const exportCsv = () => {
    const rows = [
      ["الترتيب", "الكود", "اسم الطالب", "المرحلة الأولى", "المرحلة الثانية", "المرحلة الثالثة", "المجموع", "التكريم"],
      ...filteredStudents.map((student) => [
        student.rank,
        student.competitionCode,
        `${student.firstName} ${student.lastName}`,
        student.stage1Score,
        student.stage2Score,
        student.stage3Score,
        student.totalScore,
        student.isHonored ? "مُكرّم" : "",
      ]),
    ];
    const csv = rows
      .map((row) =>
        row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "sard-final-honors.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const printCertificate = () => {
    document.body.classList.add("sard-certificate-printing");
    const cleanup = () => {
      document.body.classList.remove("sard-certificate-printing");
    };
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    window.setTimeout(cleanup, 1000);
  };

  const refresh = async () => {
    setWorking(true);
    setStatus("");
    try {
      await loadLeaderboard();
      setStatus("تم تحديث الترتيب النهائي.");
    } catch (error) {
      setStatus(
        getApiErrorMessage(error, "تعذر تحديث الترتيب النهائي."),
      );
    } finally {
      setWorking(false);
    }
  };

  return (
    <section
      hidden={!active}
      className="space-y-5 rounded-3xl border border-amber-200 bg-white p-5 shadow-sm sm:p-7"
      dir="rtl"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h3 className="text-2xl font-black text-slate-900">
            الترتيب النهائي والتكريم
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            يُرتّب المتأهلون حسب إعدادات المراحل، ويُحدد المكرّمون من أعلى القائمة.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="ابحث بالكود أو الاسم"
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm"
          />
          <button
            type="button"
            onClick={exportCsv}
            className="rounded-xl border border-emerald-700 px-4 py-2.5 text-sm font-bold text-emerald-800"
          >
            تصدير CSV
          </button>
          <button
            type="button"
            onClick={refresh}
            disabled={working}
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold disabled:opacity-50"
          >
            تحديث النتائج
          </button>
        </div>
      </div>
      {status && (
        <p role="status" className="rounded-xl bg-sky-50 p-3 text-sm font-bold text-sky-900">
          {status}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-right text-sm">
          <thead className="bg-amber-50 text-slate-700">
            <tr>
              {["الترتيب", "الكود", "اسم الطالب", "المرحلة الأولى", "المرحلة الثانية", "المرحلة الثالثة", "المجموع", "التكريم", "الشهادة", "إدارة النتيجة"].map((heading) => (
                <th key={heading} className="px-3 py-3 font-extrabold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredStudents.map((student) => (
              <tr key={student._id}>
                <td className="px-3 py-3 font-black">{student.rank}</td>
                <td className="px-3 py-3 font-extrabold text-emerald-800">{student.competitionCode}</td>
                <td className="px-3 py-3">{student.firstName} {student.lastName}</td>
                <td className="px-3 py-3">{Number(student.stage1Score.toFixed(2))}</td>
                <td className="px-3 py-3">{student.stage2Score}</td>
                <td className="px-3 py-3">{student.stage3Score}</td>
                <td className="px-3 py-3 font-black">{student.totalScore}</td>
                <td className="px-3 py-3">
                  {student.isHonored && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 font-extrabold text-amber-950">
                      مُكرّم
                    </span>
                  )}
                </td>
                <td className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() => setSelectedResultStudent(student)}
                    className="rounded-lg bg-amber-100 px-3 py-2 text-xs font-extrabold text-amber-950"
                  >
                    إدارة النتيجة والتأهيل
                  </button>
                </td>
                <td className="px-3 py-3">
                  {student.isHonored && (
                    <button
                      type="button"
                      onClick={() => setSelectedHonoree(student)}
                      className="rounded-lg border border-amber-400 px-3 py-2 text-xs font-bold text-amber-900"
                    >
                      طباعة شهادة تقدير
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!filteredStudents.length && (
              <tr>
                <td colSpan="10" className="px-4 py-8 text-center text-slate-500">
                  لا يوجد متأهلون نهائيون حتى الآن.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedHonoree && (
        <div className="sard-noprint fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-3xl rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-4 flex justify-between gap-3">
              <h3 className="text-lg font-extrabold">شهادة تقدير</h3>
              <button
                type="button"
                onClick={() => setSelectedHonoree(null)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold"
              >
                إغلاق
              </button>
            </div>
            <div className="sard-certificate-sheet mx-auto border-[10px] border-double border-amber-500 bg-gradient-to-br from-amber-50 to-white p-10 text-center text-slate-900">
              <p className="text-sm font-extrabold tracking-widest text-emerald-900">
                مسجد البدري
              </p>
              <h2 className="mt-5 text-4xl font-black text-amber-900">
                شهادة تقدير
              </h2>
              <p className="mt-4 text-lg">تُمنح هذه الشهادة إلى</p>
              <p className="mt-3 text-3xl font-black">
                {selectedHonoree.firstName} {selectedHonoree.lastName}
              </p>
              <p className="mt-3 text-lg">
                تقديراً لتميزه في مسابقة سرد جزء عمّ
              </p>
              <div className="mt-6 grid gap-2 text-lg font-bold sm:grid-cols-3">
                <p>الكود: {selectedHonoree.competitionCode}</p>
                <p>الترتيب: {selectedHonoree.rank}</p>
                <p>المجموع: {selectedHonoree.totalScore}</p>
              </div>
              <p className="mt-8 text-sm text-slate-600">
                مسجد البدري — الحفل الختامي لمسابقة سرد جزء عمّ
              </p>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={printCertificate}
                className="rounded-xl bg-amber-600 px-5 py-3 font-extrabold text-white"
              >
                طباعة الشهادة
              </button>
            </div>
          </div>
        </div>
      )}
      {selectedResultStudent && (
        <SardResultManagementModal
          student={selectedResultStudent}
          onClose={() => setSelectedResultStudent(null)}
          onSaved={async () => {
            await loadLeaderboard();
            await onResultsChanged?.();
          }}
        />
      )}
    </section>
  );
}
