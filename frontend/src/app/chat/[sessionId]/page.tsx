"use client";

import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Chat from "@/components/Chat";
import LessonPlanPrompt from "@/components/LessonPlanPrompt";
import LessonPlanView from "@/components/LessonPlanView";
import PhaseImagePrompt from "@/components/PhaseImagePrompt";
import CompletionScreen from "@/components/CompletionScreen";
import { apiFetch } from "@/lib/api";
import type { ExportResponse, SessionV2 } from "@/types";

type Stage = "loading" | "plan_prompt" | "plan_review" | "tutoring" | "phase_image" | "complete";

export default function ChatPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = use(params);
  const router = useRouter();

  const [stage, setStage] = useState<Stage>("loading");
  const [sessionData, setSessionData] = useState<SessionV2 | null>(null);
  const [pendingPhaseIndex, setPendingPhaseIndex] = useState<number | null>(null);
  const [exportData, setExportData] = useState<ExportResponse | null>(null);

  // Lock page scroll for full-screen chat
  useEffect(() => {
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  const resolveStage = useCallback(async (session: SessionV2) => {
    setSessionData(session);
    if (!session.lesson_plan) {
      setStage("plan_prompt");
      return;
    }
    if (session.is_complete) {
      try {
        const exp = await apiFetch<ExportResponse>(`/api/export/${session.id}`);
        setExportData(exp);
        setStage("complete");
      } catch {
        setStage("tutoring");
      }
      return;
    }
    // Check if any messages exist for phase 0
    setStage("plan_review");
  }, []);

  // Initial load
  useEffect(() => {
    apiFetch<SessionV2>(`/api/lesson-plan/${sessionId}`)
      .then(resolveStage)
      .catch(console.error);
  }, [sessionId, resolveStage]);

  // Called by Chat when Gemini returns PHASE_UNDERSTOOD
  const onPhaseUnderstood = useCallback((phaseIndex: number) => {
    setPendingPhaseIndex(phaseIndex);
    setStage("phase_image");
  }, []);

  // Called after PhaseImagePrompt finishes (save or skip)
  const onImageDone = useCallback(async () => {
    try {
      const updated = await apiFetch<SessionV2>(`/api/lesson-plan/${sessionId}`);
      setSessionData(updated);
      if (updated.is_complete) {
        const exp = await apiFetch<ExportResponse>(`/api/export/${sessionId}`);
        setExportData(exp);
        setStage("complete");
      } else {
        setStage("tutoring");
      }
    } catch (e) {
      console.error(e);
      setStage("tutoring");
    }
    setPendingPhaseIndex(null);
  }, [sessionId]);

  if (stage === "loading") {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#0d1b2a]">
        <div className="flex flex-col items-center gap-3 text-slate-400">
          <span className="animate-spin material-symbols-outlined text-indigo-400" style={{ fontSize: "36px" }}>
            progress_activity
          </span>
          <p className="text-sm">Loading session…</p>
        </div>
      </div>
    );
  }

  if (stage === "plan_prompt" && sessionData) {
    return (
      <LessonPlanPrompt
        session={sessionData}
        onPlanReady={(updated) => {
          setSessionData(updated);
          setStage("plan_review");
        }}
      />
    );
  }

  if (stage === "plan_review" && sessionData?.lesson_plan) {
    return (
      <LessonPlanView
        lessonPlan={sessionData.lesson_plan}
        onStart={() => setStage("tutoring")}
      />
    );
  }

  if (stage === "phase_image" && sessionData?.lesson_plan && pendingPhaseIndex !== null) {
    return (
      <PhaseImagePrompt
        phase={sessionData.lesson_plan.phases[pendingPhaseIndex]}
        sessionId={sessionId}
        phaseIndex={pendingPhaseIndex}
        onDone={onImageDone}
      />
    );
  }

  if (stage === "complete" && exportData) {
    return (
      <CompletionScreen
        exportData={exportData}
        onNewTopic={() => router.push("/")}
      />
    );
  }

  // Default: tutoring stage (or fallback for legacy sessions)
  return (
    <div className="fixed inset-0 flex">
      <Chat
        sessionId={sessionId}
        sessionData={sessionData ?? undefined}
        onPhaseUnderstood={onPhaseUnderstood}
      />
    </div>
  );
}
