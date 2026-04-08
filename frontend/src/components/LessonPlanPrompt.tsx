"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import type { SessionV2 } from "@/types";

interface Props {
  session: SessionV2;
  onPlanReady: (updated: SessionV2) => void;
}

function buildClaudePrompt(topic: string, subject: string, level: string): string {
  return `You are an expert learning designer. Given a topic and learner level, create a structured lesson plan as a JSON object.

TOPIC: "${topic}"
SUBJECT CONTEXT: "${subject}"
LEARNER LEVEL: "${level}"

Return ONLY a valid JSON object with this exact structure, no markdown, no explanation:

{
  "title": "Lesson title",
  "overview": "One sentence overview of what will be covered",
  "phases": [
    {
      "id": 1,
      "title": "Phase title",
      "objective": "What the learner should understand by end of this phase",
      "key_concepts": ["concept1", "concept2", "concept3"],
      "opening_question": "The first question the tutor should ask to start this phase",
      "understanding_check_question": "A question to confirm the learner understands this phase"
    }
  ],
  "eval_questions": [
    "Overall evaluation question 1",
    "Overall evaluation question 2"
  ]
}

Generate 3 to 5 phases appropriate for the learner level. Keep language accessible to a ${level} student.`;
}

export default function LessonPlanPrompt({ session, onPlanReady }: Props) {
  const [pastedJson, setPastedJson] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const prompt = buildClaudePrompt(
    session.topic ?? "",
    session.subject,
    session.level ?? "intermediate"
  );

  async function handleSubmit() {
    setError("");
    let parsed: unknown;
    try {
      parsed = JSON.parse(pastedJson.trim());
    } catch {
      setError("Invalid JSON — make sure you pasted Claude's full response.");
      return;
    }
    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.phases) || obj.phases.length === 0) {
      setError('JSON must contain a "phases" array.');
      return;
    }

    setLoading(true);
    try {
      const updated = await apiFetch<SessionV2>(`/api/lesson-plan/${session.id}`, {
        method: "POST",
        body: JSON.stringify({ lesson_plan: parsed }),
      });
      onPlanReady(updated);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-screen overflow-y-auto bg-[#0d1b2a] text-slate-200">
      <div className="flex flex-col items-center px-6 py-10 min-h-full justify-center">
      <div className="w-full max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">Step 1 — Generate Your Lesson Plan</h1>
          <p className="text-slate-400 mt-1 text-sm">
            Copy the prompt below, paste it into Claude, then paste Claude&apos;s JSON response back here.
          </p>
        </div>

        {/* Generated prompt */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            Claude Prompt
          </label>
          <textarea
            readOnly
            value={prompt}
            rows={14}
            className="w-full bg-[#1e2d3d] border border-slate-700 rounded-lg p-3 text-sm font-mono text-slate-300 resize-none focus:outline-none"
          />
          <div className="flex gap-3">
            <button
              onClick={() => navigator.clipboard.writeText(prompt)}
              className="px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors"
            >
              Copy Prompt
            </button>
            <a
              href="https://claude.ai"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 text-sm bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors flex items-center gap-1"
            >
              Open claude.ai →
            </a>
          </div>
        </div>

        {/* Paste area */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            Paste Claude&apos;s JSON Response
          </label>
          <textarea
            value={pastedJson}
            onChange={(e) => setPastedJson(e.target.value)}
            rows={8}
            placeholder='{ "title": "...", "phases": [...] }'
            className="w-full bg-[#1e2d3d] border border-slate-700 rounded-lg p-3 text-sm font-mono text-slate-300 resize-none focus:outline-none focus:border-indigo-500"
          />
          {error && <p className="text-red-400 text-sm">{error}</p>}
        </div>

        <button
          onClick={handleSubmit}
          disabled={loading || !pastedJson.trim()}
          className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
        >
          {loading ? "Saving…" : "Generate Lesson Plan"}
        </button>
      </div>
      </div>
    </div>
  );
}
