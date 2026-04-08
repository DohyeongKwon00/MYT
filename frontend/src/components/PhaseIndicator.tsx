"use client";

import type { Phase, PhaseStatus } from "@/types";

interface Props {
  phases: Phase[];
  currentPhase: number;
  phaseStatuses: PhaseStatus[];
}

export default function PhaseIndicator({ phases, currentPhase, phaseStatuses }: Props) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto py-1">
      {phases.map((phase, i) => {
        const status = phaseStatuses[i];
        const understood = status?.understood ?? false;
        const isActive = i === currentPhase && !understood;

        return (
          <div key={phase.id} className="flex items-center gap-1 shrink-0">
            <div className="flex items-center gap-1.5">
              {/* Circle / checkmark */}
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  understood
                    ? "bg-emerald-500 text-white"
                    : isActive
                    ? "bg-indigo-500 text-white"
                    : "border border-slate-600 text-slate-500"
                }`}
              >
                {understood ? "✓" : i + 1}
              </div>
              {/* Label */}
              <span
                className={`text-xs hidden sm:inline truncate max-w-[80px] ${
                  understood
                    ? "text-emerald-400"
                    : isActive
                    ? "text-indigo-300 font-medium"
                    : "text-slate-500"
                }`}
              >
                {phase.title}
              </span>
            </div>

            {/* Connector line */}
            {i < phases.length - 1 && (
              <div
                className={`w-4 h-px mx-0.5 ${understood ? "bg-emerald-600" : "bg-slate-700"}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
