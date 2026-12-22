import React, { useEffect, useState } from "react";
import api from "../api/axios";

export default function AdminCampPage() {
  const [section, setSection] = useState("overview");
  const [config, setConfig] = useState(null);
  const [days, setDays] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [status, setStatus] = useState("");
  const [attendanceForm, setAttendanceForm] = useState({ dayId: "", competitionCode: "", status: "present", recitationPoints: 0, effortPoints: 0, note: "" });
  const [rewardForm, setRewardForm] = useState({ title: "", description: "", pointsCost: 0, stock: "" });

  const load = async () => {
    const [c, d, r, l, rw, rd] = await Promise.all([
      api.get("/admin/camp/config"), api.get("/admin/camp/days"), api.get("/admin/camp/registrations"),
      api.get("/admin/camp/leaderboard"), api.get("/admin/camp/rewards"), api.get("/admin/camp/redemptions"),
    ]);
    setConfig(c.data.config); setDays(d.data.days); setRegistrations(r.data.registrations); setLeaderboard(l.data.leaderboard); setRewards(rw.data.rewards); setRedemptions(rd.data.redemptions);
  };
  useEffect(() => { load().catch(() => setStatus("تعذر تحميل بيانات الكامب")); }, []);
  const saveConfig = async () => { await api.put("/admin/camp/config", config); setStatus("تم حفظ الإعدادات"); };
  const addDay = async () => { await api.post("/admin/camp/days", { dayNumber: days.length + 1, title: `اليوم ${days.length + 1}` }); await load(); };
  const exportCsv = async () => {
    const response = await api.get("/admin/camp/registrations/export", { responseType: "blob" });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = "camp-registrations.csv";
    link.click();
    URL.revokeObjectURL(url);
  };
  const editDayTopics = async (day) => {
    const hadithTopic = window.prompt("موضوع الحديث", day.hadithTopic || "");
    if (hadithTopic === null) return;
    const quranTopic = window.prompt("موضوع جزء تبارك", day.quranTopic || "");
    if (quranTopic === null) return;
    const aiTopic = window.prompt("موضوع الذكاء الاصطناعي", day.aiTopic || "");
    if (aiTopic === null) return;
    await api.put(`/admin/camp/days/${day._id}`, { hadithTopic, quranTopic, aiTopic });
    await load();
  };
  const editQuiz = async (day) => {
    const raw = window.prompt("أسئلة الاختبار بصيغة JSON", JSON.stringify(day.quizQuestions || [], null, 2));
    if (raw === null) return;
    try { await api.put(`/admin/camp/days/${day._id}`, { quizQuestions: JSON.parse(raw) }); await load(); }
    catch { setStatus("صيغة JSON للأسئلة غير صحيحة"); }
  };
  const saveAttendance = async () => {
    try { await api.post("/admin/camp/attendance", attendanceForm); setStatus("تم حفظ الحضور والنقاط"); }
    catch (e) { setStatus(e.response?.data?.message || "تعذر حفظ الحضور"); }
  };
  const createReward = async () => {
    await api.post("/admin/camp/rewards", { ...rewardForm, stock: rewardForm.stock === "" ? null : Number(rewardForm.stock), pointsCost: Number(rewardForm.pointsCost) });
    setRewardForm({ title: "", description: "", pointsCost: 0, stock: "" });
    await load();
  };

  return (
    <main dir="rtl" className="min-h-screen bg-slate-50 p-6">
      <h1 className="mb-4 text-3xl font-bold text-emerald-800">كامب نص السنة</h1>
      <nav className="mb-6 flex flex-wrap gap-2">
        {[["overview","الإعدادات والنظرة العامة"],["days","الأيام والاختبارات"],["attendance","الحضور والنقاط"],["people","المسجلون والشرف"],["rewards","جوائز الرحلة"]].map(([key,label]) => <button key={key} onClick={() => setSection(key)} className={`rounded-lg px-4 py-2 ${section === key ? "bg-emerald-700 text-white" : "bg-white"}`}>{label}</button>)}
      </nav>
      {status && <p className="mb-3 font-bold">{status}</p>}
      {section === "overview" && config && <section className="rounded-xl bg-white p-5">
        <div className="grid gap-3 md:grid-cols-2">
          <label>العنوان<input className="block w-full rounded border p-2" value={config.title} onChange={(e)=>setConfig({...config,title:e.target.value})}/></label>
          <label>السعة القصوى<input type="number" className="block w-full rounded border p-2" value={config.maxCapacity} onChange={(e)=>setConfig({...config,maxCapacity:Number(e.target.value)})}/></label>
          <label><input type="checkbox" checked={config.isRegistrationOpen} onChange={(e)=>setConfig({...config,isRegistrationOpen:e.target.checked})}/> التسجيل مفتوح</label>
        </div>
        <p className="mt-4">المسجلون: {registrations.length} / {config.maxCapacity}</p>
        <button onClick={saveConfig} className="mt-3 rounded bg-emerald-700 p-2 text-white">حفظ الإعدادات</button>
        <button onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/camp/register`)} className="mr-2 rounded border p-2">نسخ رابط التسجيل</button>
      </section>}
      {section === "days" && <section className="rounded-xl bg-white p-5">
        <button onClick={addDay} className="rounded bg-emerald-700 p-2 text-white">إضافة يوم جديد</button>
        {days.map((day) => <div key={day._id} className="mt-3 rounded border p-3"><b>اليوم {day.dayNumber}: {day.title}</b><div className="mt-2 flex flex-wrap gap-2"><button onClick={()=>editDayTopics(day)} className="rounded border px-2">تعديل المواضيع</button><button onClick={()=>editQuiz(day)} className="rounded border px-2">إدارة أسئلة الاختبار</button><button onClick={async()=>{await api.put(`/admin/camp/days/${day._id}`,{isQuizOpen:!day.isQuizOpen}); await load();}} className="rounded border px-2">{day.isQuizOpen?"إغلاق الاختبار":"فتح الاختبار"}</button></div></div>)}
      </section>}
      {section === "people" && <section className="overflow-auto rounded-xl bg-white p-5"><table className="w-full"><thead><tr><th>الطالب</th><th>الكود</th><th>النقاط</th></tr></thead><tbody>{leaderboard.map((r)=><tr key={r._id}><td>{r.studentId?.firstName} {r.studentId?.lastName}</td><td>{r.studentId?.competitionCode}</td><td>{r.totalCampPoints}</td></tr>)}</tbody></table><button onClick={exportCsv} className="mt-3 rounded border p-2">تصدير CSV</button></section>}
      {section === "rewards" && <section className="rounded-xl bg-white p-5">
        <div className="grid gap-2 md:grid-cols-4"><input className="rounded border p-2" placeholder="اسم الجائزة" value={rewardForm.title} onChange={(e)=>setRewardForm({...rewardForm,title:e.target.value})}/><input className="rounded border p-2" type="number" placeholder="النقاط" value={rewardForm.pointsCost} onChange={(e)=>setRewardForm({...rewardForm,pointsCost:e.target.value})}/><input className="rounded border p-2" type="number" placeholder="المخزون (فارغ = غير محدود)" value={rewardForm.stock} onChange={(e)=>setRewardForm({...rewardForm,stock:e.target.value})}/><button onClick={createReward} className="rounded bg-emerald-700 p-2 text-white">إضافة جائزة</button></div>
        {rewards.map((r)=><div key={r._id} className="mt-2 flex justify-between border-b p-2"><span>{r.title} - {r.pointsCost} نقطة</span><button onClick={async()=>{await api.delete(`/admin/camp/rewards/${r._id}`);await load();}} className="border px-2">حذف</button></div>)}
        <h3 className="mt-4 font-bold">الاستبدالات</h3>{redemptions.map((r)=><div key={r._id} className="border-b p-2">{r.voucherCode} — {r.status}<button onClick={async()=>{await api.put(`/admin/camp/redemptions/${r._id}`,{status:"approved"}); await load();}} className="mr-2 border px-2">اعتماد</button><button onClick={async()=>{await api.put(`/admin/camp/redemptions/${r._id}`,{status:"cancelled"}); await load();}} className="mr-2 border px-2">إلغاء واسترداد</button></div>)}
      </section>}
      {section === "attendance" && <section className="rounded-xl bg-white p-5">
        <div className="grid gap-2 md:grid-cols-3">
          <select className="rounded border p-2" value={attendanceForm.dayId} onChange={(e)=>setAttendanceForm({...attendanceForm,dayId:e.target.value})}><option value="">اختر اليوم</option>{days.map((d)=><option key={d._id} value={d._id}>اليوم {d.dayNumber}</option>)}</select>
          <input className="rounded border p-2" placeholder="كود BDR" value={attendanceForm.competitionCode} onChange={(e)=>setAttendanceForm({...attendanceForm,competitionCode:e.target.value})}/>
          <select className="rounded border p-2" value={attendanceForm.status} onChange={(e)=>setAttendanceForm({...attendanceForm,status:e.target.value})}><option value="present">حضر</option><option value="late">متأخر</option><option value="absent">غائب</option></select>
          <input className="rounded border p-2" type="number" placeholder="نقاط التسميع" value={attendanceForm.recitationPoints} onChange={(e)=>setAttendanceForm({...attendanceForm,recitationPoints:Number(e.target.value)})}/>
          <input className="rounded border p-2" type="number" placeholder="نقاط الاجتهاد / AI" value={attendanceForm.effortPoints} onChange={(e)=>setAttendanceForm({...attendanceForm,effortPoints:Number(e.target.value)})}/>
          <input className="rounded border p-2" placeholder="ملاحظة" value={attendanceForm.note} onChange={(e)=>setAttendanceForm({...attendanceForm,note:e.target.value})}/>
        </div><button onClick={saveAttendance} className="mt-3 rounded bg-emerald-700 p-2 text-white">حفظ الحضور والنقاط</button>
      </section>}
    </main>
  );
}
