"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { Session, SessionV2 } from "@/types";

const SUBJECTS = [
  {
    id: "math",
    label: "Mathematics",
    description: "Algebra, Geometry, Calculus and more with step-by-step logic.",
    icon: "functions",
    colorBg: "bg-blue-500/20",
    colorText: "text-blue-400",
  },
  {
    id: "biology",
    label: "Biology",
    description: "Deep dive into anatomy, genetics, and ecosystems.",
    icon: "biotech",
    colorBg: "bg-emerald-500/20",
    colorText: "text-emerald-400",
  },
  {
    id: "chemistry",
    label: "Chemistry",
    description: "Periodic table, chemical reactions, and molecular structures.",
    icon: "science",
    colorBg: "bg-amber-500/20",
    colorText: "text-amber-400",
  },
  {
    id: "physics",
    label: "Physics",
    description: "Classical mechanics, thermodynamics, and electromagnetism.",
    icon: "bolt",
    colorBg: "bg-purple-500/20",
    colorText: "text-purple-400",
  },
  {
    id: "literature",
    label: "Literature",
    description: "Analyze texts, understand themes, and master essay writing.",
    icon: "menu_book",
    colorBg: "bg-rose-500/20",
    colorText: "text-rose-400",
  },
  {
    id: "cs",
    label: "Computer Science",
    description: "Coding logic, algorithms, and software design principles.",
    icon: "terminal",
    colorBg: "bg-indigo-500/20",
    colorText: "text-indigo-400",
  },
];

const SUBJECT_ICONS: Record<string, string> = {
  math: "functions",
  physics: "bolt",
  chemistry: "science",
  biology: "biotech",
  literature: "menu_book",
  cs: "terminal",
};

const LEVELS = [
  { id: "beginner", label: "Beginner" },
  { id: "intermediate", label: "Intermediate" },
  { id: "advanced", label: "Advanced" },
];

export default function Home() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState("math");
  const [level, setLevel] = useState("intermediate");
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    apiFetch<Session[]>("/api/sessions").then(setSessions).catch(console.error);
  }, []);

  async function startLesson() {
    if (!topic.trim() || isCreating) return;
    setIsCreating(true);
    try {
      const session = await apiFetch<SessionV2>("/api/sessions", {
        method: "POST",
        body: JSON.stringify({ subject, topic: topic.trim(), level }),
      });
      router.push(`/chat/${session.id}`);
    } catch (err) {
      console.error(err);
      setIsCreating(false);
    }
  }

  async function deleteSession(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    try {
      await apiFetch(`/api/sessions/${id}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#101622] text-white">
      {/* Sidebar */}
      <aside className="w-72 flex-shrink-0 border-r border-slate-800 bg-slate-900/50 flex flex-col">
        {/* Logo */}
        <div className="p-6 flex items-center gap-3">
          <div className="size-10 rounded-xl bg-blue-600 flex items-center justify-center text-white">
            <span className="material-symbols-outlined" style={{ fontSize: "22px" }}>school</span>
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight">MYThink AI</h1>
            <p className="text-xs text-slate-400">Academic Excellence</p>
          </div>
        </div>

        {/* Start New Lesson */}
        <div className="px-4 mb-6">
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl transition-all"
          >
            <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>add</span>
            <span className="text-sm">Start New Lesson</span>
          </button>
        </div>

        {/* Recent Sessions */}
        <div className="flex-1 overflow-y-auto px-3 custom-scrollbar">
          <div className="px-3 py-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Recent Sessions
          </div>
          <div className="space-y-0.5">
            {sessions.map((s) => (
              <div
                key={s.id}
                onClick={() => router.push(`/chat/${s.id}`)}
                className="group flex items-center justify-between p-3 rounded-lg hover:bg-slate-800 cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <span className="material-symbols-outlined text-slate-400" style={{ fontSize: "18px" }}>
                    {SUBJECT_ICONS[s.subject] ? SUBJECT_ICONS[s.subject] : "chat_bubble"}
                  </span>
                  <span className="truncate text-sm font-medium text-slate-300">{s.title ?? s.subject}</span>
                </div>
                <button
                  onClick={(e) => deleteSession(e, s.id)}
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-400 transition-opacity ml-2 flex-shrink-0"
                >
                  <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>delete</span>
                </button>
              </div>
            ))}
            {sessions.length === 0 && (
              <p className="text-xs text-slate-500 px-3 py-2">No sessions yet</p>
            )}
          </div>
        </div>

        {/* Bottom Nav */}
        <div className="border-t border-slate-800 p-4 space-y-1">
          <div className="flex items-center gap-3 px-3 py-2 text-slate-400 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors">
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>settings</span>
            <span className="text-sm font-medium">Settings</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-2 text-slate-400 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors">
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>help</span>
            <span className="text-sm font-medium">Help Center</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-2 text-red-400 hover:bg-red-950/30 rounded-lg cursor-pointer transition-colors">
            <span className="material-symbols-outlined" style={{ fontSize: "20px" }}>logout</span>
            <span className="text-sm font-medium">Log Out</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-y-auto custom-scrollbar">
        {/* Header */}
        <header className="shrink-0 bg-[#101622]/80 backdrop-blur-md px-10 py-4 flex items-center justify-between border-b border-slate-800/50">
          <div className="max-w-xl w-full">
            <div className="relative">
              <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" style={{ fontSize: "20px" }}>search</span>
              <input
                className="w-full pl-12 pr-4 py-2.5 bg-slate-900 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/50 transition-all text-sm text-white placeholder-slate-500"
                placeholder="Search previous chat sessions..."
                type="text"
              />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button className="bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 text-sm font-bold px-4 py-2 rounded-lg transition-colors border border-blue-600/20">
              Upgrade Pro
            </button>
            <div className="size-10 rounded-full bg-slate-700 border-2 border-blue-600/20 overflow-hidden cursor-pointer flex items-center justify-center">
              <span className="material-symbols-outlined text-slate-300" style={{ fontSize: "22px" }}>person</span>
            </div>
          </div>
        </header>

        {/* Centered form area */}
        <div className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="w-full max-w-xl">

            {/* Heading */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center size-14 rounded-2xl bg-blue-600/20 border border-blue-500/30 mb-4">
                <span className="material-symbols-outlined text-blue-400" style={{ fontSize: "28px" }}>school</span>
              </div>
              <h2 className="text-3xl font-black text-white tracking-tight">What do you want to learn?</h2>
              <p className="text-slate-400 mt-1.5 text-sm">Pick a topic, subject, and level — we&apos;ll build your lesson plan.</p>
            </div>

            {/* Card */}
            <div className="relative">
              {/* Glow */}
              <div className="absolute -inset-px rounded-2xl bg-gradient-to-b from-blue-500/20 to-transparent pointer-events-none" />
              <div className="relative bg-slate-900/80 border border-slate-700/60 rounded-2xl p-6 space-y-5 backdrop-blur-sm">

                {/* Topic textarea */}
                <div>
                  <textarea
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        startLesson();
                      }
                    }}
                    rows={2}
                    placeholder="e.g. Newton's Laws of Motion, Photosynthesis, The French Revolution…"
                    className="w-full bg-slate-800/60 border border-slate-700 rounded-xl px-4 py-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/60 focus:ring-2 focus:ring-blue-500/15 resize-none transition-all"
                  />
                </div>

                {/* Subject chips */}
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">Subject</p>
                  <div className="grid grid-cols-3 gap-2">
                    {SUBJECTS.map((s) => {
                      const active = subject === s.id;
                      return (
                        <button
                          key={s.id}
                          onClick={() => setSubject(s.id)}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm font-medium transition-all ${
                            active
                              ? `${s.colorBg} ${s.colorText} border-current/40 shadow-sm`
                              : "bg-slate-800/50 text-slate-400 border-slate-700 hover:border-slate-600 hover:text-slate-300"
                          }`}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: "16px" }}>{s.icon}</span>
                          <span className="truncate">{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Level pills */}
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2.5">Level</p>
                  <div className="flex gap-2">
                    {LEVELS.map((l) => {
                      const active = level === l.id;
                      return (
                        <button
                          key={l.id}
                          onClick={() => setLevel(l.id)}
                          className={`flex-1 py-2 rounded-xl border text-sm font-medium transition-all ${
                            active
                              ? "bg-blue-600/20 text-blue-300 border-blue-500/50"
                              : "bg-slate-800/50 text-slate-400 border-slate-700 hover:border-slate-600 hover:text-slate-300"
                          }`}
                        >
                          {l.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Submit */}
                <button
                  onClick={startLesson}
                  disabled={isCreating || !topic.trim()}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20"
                >
                  {isCreating ? (
                    <>
                      <span className="animate-spin material-symbols-outlined" style={{ fontSize: "18px" }}>progress_activity</span>
                      Creating your lesson…
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined" style={{ fontSize: "18px" }}>arrow_forward</span>
                      Start Lesson
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
