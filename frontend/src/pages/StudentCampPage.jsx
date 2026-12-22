import React, { useEffect, useState } from "react";
import api from "../api/axios";

export default function StudentCampPage() {
  const [data, setData] = useState(null);
  const [activeDay, setActiveDay] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const load = () => api.get("/student/camp/dashboard").then((r) => setData(r.data)).catch((e) => setError(e.response?.data?.message || "تعذر تحميل الكامب"));
  useEffect(() => { load(); }, []);
  const submitQuiz = async () => {
    try { const r = await api.post(`/student/camp/days/${activeDay._id}/quiz`, { answers }); setResult(r.data.submission); setActiveDay(null); await load(); }
    catch (e) { setError(e.response?.data?.message || "تعذر تقديم الاختبار"); }
  };
  const redeem = async (reward) => {
    try { await api.post(`/student/camp/rewards/${reward._id}/redeem`); await load(); } catch (e) { setError(e.response?.data?.message || "تعذر الاستبدال"); }
  };
  if (!data) return <main dir="rtl" className="p-6">{error || "جارٍ التحميل..."}</main>;
  const reg = data.registration;
  const submittedIds = new Set(data.quizResults.map((q) => String(q.dayId)));
  return (
    <main dir="rtl" className="min-h-screen bg-emerald-50 p-6">
      <h1 className="text-3xl font-bold text-emerald-800">كامب نص السنة</h1>
      {error && <p className="mt-2 text-red-600">{error}</p>}
      <section className="mt-5 grid gap-3 md:grid-cols-4">
        <Card label="مجموع النقاط (للترتيب)" value={reg.totalCampPoints} />
        <Card label="الرصيد المتاح للمتجر" value={reg.availablePoints} />
        <Card label="النقاط المستهلكة" value={reg.spentCampPoints} />
        <Card label="الترتيب الفردي" value={`#${data.rank || "-"}`} />
      </section>
      {result && <div className="mt-5 rounded-xl bg-white p-4">النتيجة: {result.score} / {result.maxScore} — مكتسب: {result.awardedPoints}</div>}
      <section className="mt-6 rounded-xl bg-white p-5">
        <h2 className="text-xl font-bold">جدول الأيام والاختبارات</h2>
        {data.days.map((day) => <div key={day._id} className="mt-3 flex items-center justify-between border-b pb-3"><div><b>اليوم {day.dayNumber}: {day.title}</b><p>{day.hadithTopic} | {day.quranTopic} | {day.aiTopic}</p></div>{day.isQuizOpen && !submittedIds.has(String(day._id)) && <button onClick={() => { setActiveDay(day); setAnswers([]); setResult(null); }} className="rounded bg-emerald-700 p-2 text-white">ابدأ الاختبار اليومي</button>}</div>)}
      </section>
      {activeDay && <section className="mt-6 rounded-xl bg-white p-5">
        <h2 className="text-xl font-bold">{activeDay.title}</h2>
        {activeDay.quizQuestions.map((q,i)=><fieldset key={i} className="mt-4"><legend>{q.questionText}</legend>{q.options.map((o,j)=><label key={j} className="mr-4"><input type="radio" name={`q${i}`} onChange={()=>setAnswers((a)=>{const n=[...a];n[i]=j;return n;})}/> {o}</label>)}</fieldset>)}
        <button onClick={submitQuiz} className="mt-5 rounded bg-emerald-700 p-3 text-white">تقديم الاختبار</button>
      </section>}
      <section className="mt-6 rounded-xl bg-white p-5">
        <h2 className="text-xl font-bold">متجر جوائز الرحلة</h2>
        <div className="grid gap-3 md:grid-cols-3">{data.rewards.map((r)=><div key={r._id} className="rounded border p-3"><b>{r.title}</b><p>{r.pointsCost} نقطة</p><button disabled={reg.availablePoints < r.pointsCost || (r.stock !== null && r.stock <= 0)} onClick={()=>redeem(r)} className="mt-2 rounded bg-amber-500 p-2 disabled:opacity-40">استبدال النقاط</button></div>)}</div>
        <h3 className="mt-5 font-bold">قسائمك</h3>{data.redemptions.map((r)=><p key={r._id}>{r.voucherCode} — {r.status}</p>)}
      </section>
    </main>
  );
}
function Card({label,value}) { return <div className="rounded-xl bg-white p-4 text-center"><p>{label}</p><b className="text-2xl text-emerald-700">{value}</b></div>; }
