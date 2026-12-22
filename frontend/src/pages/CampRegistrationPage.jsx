import React, { useEffect, useState } from "react";
import api from "../api/axios";

export default function CampRegistrationPage() {
  const [info, setInfo] = useState(null);
  const [tab, setTab] = useState("existing");
  const [lookup, setLookup] = useState("");
  const [found, setFound] = useState(null);
  const [form, setForm] = useState({ parentName: "", parentPhone: "", studentName: "", ageOrGrade: "", notes: "" });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => { api.get("/camp/public-info").then((r) => setInfo(r.data)).catch(() => setError("تعذر تحميل معلومات الكامب")); }, []);

  const doLookup = async () => {
    setError("");
    try {
      const payload = /^BDR-/i.test(lookup) ? { competitionCode: lookup } : { parentPhone: lookup };
      const r = await api.post("/camp/lookup", payload);
      setFound(r.data.student);
    } catch (e) { setFound(null); setError(e.response?.data?.message || "لم يتم العثور على الطالب"); }
  };
  const register = async (payload) => {
    setError("");
    try { const r = await api.post("/camp/register", payload); setResult(r.data.student); }
    catch (e) { setError(e.response?.data?.message || "تعذر التسجيل"); }
  };

  if (result) return (
    <main dir="rtl" className="min-h-screen bg-emerald-50 p-6">
      <section className="mx-auto max-w-xl rounded-3xl bg-white p-8 text-center shadow">
        <h1 className="text-3xl font-bold text-emerald-800">أهلاً بك في كامب نص السنة</h1>
        <p className="mt-4 text-lg">{result.name}</p>
        <p className="mt-2 text-2xl font-bold text-amber-600">{result.competitionCode}</p>
        <p className="mt-4 text-slate-600">تم تأكيد تسجيلك بنجاح.</p>
      </section>
    </main>
  );

  return (
    <main dir="rtl" className="min-h-screen bg-emerald-50 p-4">
      <section className="mx-auto max-w-2xl rounded-3xl bg-white p-6 shadow-lg">
        <h1 className="text-center text-3xl font-bold text-emerald-800">{info?.title || "كامب نص السنة"}</h1>
        <p className="mt-4 rounded-xl bg-amber-50 p-4 leading-8">
          لو كنت مشتركاً معنا في مسابقة السرد، اكتب كودك هنا للتسجيل السريع في الكامب — وإذا لم تكن مسجلاً من قبل، اختر «طالب جديد» وأدخل بياناتك.
        </p>
        {!info?.isRegistrationOpen && <p className="mt-4 text-center font-bold text-red-600">التسجيل مغلق حالياً</p>}
        <div className="mt-6 flex gap-2">
          <button onClick={() => setTab("existing")} className={`flex-1 rounded-lg p-3 ${tab === "existing" ? "bg-emerald-700 text-white" : "bg-slate-100"}`}>مشترك في السرد (بالكود)</button>
          <button onClick={() => setTab("new")} className={`flex-1 rounded-lg p-3 ${tab === "new" ? "bg-emerald-700 text-white" : "bg-slate-100"}`}>طالب جديد</button>
        </div>
        {tab === "existing" ? (
          <div className="mt-6 space-y-3">
            <input className="w-full rounded-lg border p-3" value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="BDR-XXXX أو رقم ولي الأمر" />
            <button onClick={doLookup} className="w-full rounded-lg bg-slate-800 p-3 text-white">بحث وتأكيد</button>
            {found && <div className="rounded-xl border p-4"><p className="font-bold">{found.name}</p><p>{found.competitionCode}</p><button onClick={() => register({ existingStudentId: found.id })} className="mt-3 w-full rounded-lg bg-emerald-700 p-3 text-white">تأكيد التسجيل في الكامب</button></div>}
          </div>
        ) : (
          <div className="mt-6 grid gap-3">
            {[["parentName","اسم ولي الأمر"],["parentPhone","رقم ولي الأمر"],["studentName","اسم الطالب"],["ageOrGrade","السن / الصف"],["notes","ملاحظات (اختياري)"]].map(([key,label]) => (
              <input key={key} className="rounded-lg border p-3" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} placeholder={label} />
            ))}
            <button onClick={() => register(form)} className="rounded-lg bg-emerald-700 p-3 text-white">تسجيل وإنشاء كود BDR</button>
          </div>
        )}
        {error && <p className="mt-4 text-center font-bold text-red-600">{error}</p>}
      </section>
    </main>
  );
}
