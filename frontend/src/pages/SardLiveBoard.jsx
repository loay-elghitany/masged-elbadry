import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import api from "../api/axios";
import { getApiErrorMessage } from "../utils/apiError";

const ageTrackLabels = {
  under10: "أقل من 10",
  age10to20: "10–20",
  over20: "فوق 20",
};

export default function SardLiveBoard() {
  const [contestants, setContestants] = useState([]);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState("medium");
  const [standby, setStandby] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const trackRef = useRef(null);
  const setRef = useRef(null);
  const offsetRef = useRef(0);
  const setHeightRef = useRef(0);
  const hideTimerRef = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get("/sard/admin/live-board");
      setContestants(data.contestants || []);
      setError("");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "تعذر تحميل نتائج العرض المباشر."));
    }
  }, []);

  useEffect(() => {
    refresh();
    const refreshTimer = window.setInterval(refresh, 17000);
    const clockTimer = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      window.clearInterval(refreshTimer);
      window.clearInterval(clockTimer);
    };
  }, [refresh]);

  useLayoutEffect(() => {
    if (!setRef.current) return;
    setHeightRef.current = setRef.current.getBoundingClientRect().height;
  }, [contestants]);

  useEffect(() => {
    let frameId;
    let previousTime = performance.now();
    const pixelsPerSecond = speed === "slow" ? 24 : 42;

    const animate = (time) => {
      const elapsed = Math.min(time - previousTime, 50);
      previousTime = time;
      if (!paused && !standby && setHeightRef.current > 0) {
        offsetRef.current -= (pixelsPerSecond * elapsed) / 1000;
        if (offsetRef.current <= -setHeightRef.current) {
          offsetRef.current += setHeightRef.current;
        }
        if (trackRef.current) {
          trackRef.current.style.transform = `translateY(${offsetRef.current}px)`;
        }
      }
      frameId = window.requestAnimationFrame(animate);
    };
    frameId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frameId);
  }, [paused, standby, speed]);

  useEffect(() => {
    const revealControls = () => {
      setControlsVisible(true);
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => setControlsVisible(false), 5000);
    };
    revealControls();
    window.addEventListener("mousemove", revealControls);
    window.addEventListener("touchstart", revealControls);
    return () => {
      window.clearTimeout(hideTimerRef.current);
      window.removeEventListener("mousemove", revealControls);
      window.removeEventListener("touchstart", revealControls);
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (fullscreenError) {
      setError(getApiErrorMessage(fullscreenError, "تعذر تفعيل وضع ملء الشاشة."));
    }
  };

  const contestantRows = (setKey) =>
    contestants.map((contestant) => (
      <article
        key={`${setKey}-${contestant._id}`}
        className="mx-5 my-3 grid grid-cols-[1fr_1.7fr_1fr_.7fr] items-center gap-5 rounded-2xl border border-amber-200/25 bg-white/[0.09] px-7 py-5 text-right shadow-xl backdrop-blur-sm"
      >
        <span className="font-mono text-2xl font-black text-amber-200">
          {contestant.competitionCode}
        </span>
        <h3 className="text-3xl font-black text-white">
          {contestant.firstName} {contestant.lastName}
        </h3>
        <span className="text-xl font-bold text-emerald-50">
          {ageTrackLabels[contestant.ageTrack] || contestant.ageTrack}
        </span>
        <span className="text-3xl font-black text-amber-200">
          {contestant.stage3Score}
          <span className="mr-1 text-lg text-emerald-100">/ {contestant.maxScore}</span>
        </span>
      </article>
    ));

  return (
    <main
      dir="rtl"
      className="relative h-screen overflow-hidden bg-[#052e25] text-white"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at top, rgba(201,164,92,.22), transparent 55%), linear-gradient(145deg,#04281f,#064638 58%,#052e25)",
      }}
    >
      <header className="relative z-10 h-[17vh] border-b border-amber-300/35 px-8 py-4 text-center">
        <p className="text-lg font-black tracking-[.18em] text-amber-200">
          مسجد البدري — النتائج المباشرة للمرحلة الثالثة
        </p>
        <div className="mt-2 flex items-center justify-center gap-5">
          <span className="flex items-center gap-2 text-sm font-bold text-emerald-50">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-300" />
            مباشر • يتجدد تلقائياً
          </span>
          <time className="font-mono text-xl font-black text-amber-100">
            {now.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </time>
          <span className="text-lg font-bold text-white">
            {contestants.length} متسابقاً تم تقييمه
          </span>
        </div>
      </header>

      {standby ? (
        <section className="flex h-[83vh] flex-col items-center justify-center px-10 text-center">
          <div className="animate-pulse text-8xl text-amber-300">✦</div>
          <h1 className="mt-8 text-7xl font-black leading-relaxed">انتظروا إعلان الأوائل</h1>
          <p className="mt-6 text-3xl font-bold text-amber-100">مسجد البدري — النسخة المباشرة للنتائج</p>
        </section>
      ) : (
        <section className="h-[83vh] overflow-hidden" aria-label="نتائج المرحلة الثالثة">
          <div className="grid grid-cols-[1fr_1.7fr_1fr_.7fr] gap-5 px-12 pb-2 pt-4 text-center text-lg font-black text-amber-200">
            <span>كود المتسابق</span><span>اسم الطالب</span><span>الفئة العمرية</span><span>الدرجة</span>
          </div>
          {contestants.length ? (
            <div ref={trackRef}>
              <div ref={setRef}>{contestantRows("first")}</div>
              <div>{contestantRows("second")}</div>
            </div>
          ) : (
            <p className="mt-20 text-center text-3xl font-bold text-emerald-100">
              {error || "لا توجد نتائج معتمدة للمرحلة الثالثة حتى الآن."}
            </p>
          )}
        </section>
      )}

      {error && contestants.length > 0 && (
        <p role="alert" className="absolute bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-lg bg-rose-950/90 px-4 py-2 text-sm">
          {error}
        </p>
      )}

      <nav
        aria-label="عناصر تحكم شاشة العرض"
        className={`absolute bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-amber-200/30 bg-[#052e25]/95 p-2 shadow-2xl transition-opacity duration-500 ${
          controlsVisible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <button type="button" onClick={toggleFullscreen} className="rounded-xl border border-white/20 px-3 py-2 text-sm font-bold">
          ملء الشاشة
        </button>
        <button type="button" onClick={() => setPaused((current) => !current)} className="rounded-xl border border-white/20 px-3 py-2 text-sm font-bold">
          {paused ? "استئناف التمرير" : "إيقاف التمرير"}
        </button>
        <button type="button" onClick={() => setSpeed((current) => (current === "slow" ? "medium" : "slow"))} className="rounded-xl border border-white/20 px-3 py-2 text-sm font-bold">
          سرعة التمرير: {speed === "slow" ? "بطيئة" : "متوسطة"}
        </button>
        <button type="button" onClick={() => setStandby((current) => !current)} className="rounded-xl border border-amber-300/50 px-3 py-2 text-sm font-bold text-amber-100">
          انتظروا إعلان الأوائل
        </button>
        <a href="/admin" className="rounded-xl border border-white/20 px-3 py-2 text-sm font-bold">
          العودة للوحة الإدارة
        </a>
      </nav>
    </main>
  );
}
