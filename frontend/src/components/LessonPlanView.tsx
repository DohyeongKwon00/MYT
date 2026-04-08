"use client";

import type { LessonPlan } from "@/types";

interface Props {
  lessonPlan: LessonPlan;
  onStart: () => void;
}

export default function LessonPlanView({ lessonPlan, onStart }: Props) {
  return (
    <div className="h-screen overflow-y-auto bg-[#0d1b2a] text-slate-200">
      <div className="flex flex-col items-center px-6 py-10 min-h-full justify-center">
      <div className="w-full max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">{lessonPlan.title}</h1>
          <p className="text-slate-400 mt-1">{lessonPlan.overview}</p>
        </div>

        <div className="space-y-3">
          {lessonPlan.phases.map((phase, i) => (
            <div
              key={phase.id}
              className="bg-[#1e2d3d] border border-slate-700 rounded-xl p-4 space-y-2"
            >
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-sm font-bold shrink-0">
                  {i + 1}
                </span>
                <h2 className="font-medium text-white">{phase.title}</h2>
              </div>
              <p className="text-slate-400 text-sm pl-10">{phase.objective}</p>
              <div className="flex flex-wrap gap-1.5 pl-10">
                {phase.key_concepts.map((c) => (
                  <span
                    key={c}
                    className="px-2 py-0.5 bg-slate-700 text-slate-300 rounded-full text-xs"
                  >
                    {c}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={onStart}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium transition-colors"
        >
          Begin Lesson
        </button>
      </div>
      </div>
    </div>
  );
}
