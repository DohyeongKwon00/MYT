"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import type { Phase } from "@/types";

interface Props {
  phase: Phase;
  sessionId: string;
  phaseIndex: number;
  onDone: () => void;
}

function buildNanaBananaPrompt(phase: Phase): string {
  return `Create a beautiful educational infographic that visually explains: "${phase.title}"

Core concepts to illustrate: ${phase.key_concepts.join(", ")}
Learning objective: ${phase.objective}

Style requirements:
- Dark background (#0d1b2a)
- Clean node-and-connection diagram layout
- Each key concept as a distinct visual node
- Warm amber (#f0a500) as the accent color
- Clear sans-serif typography
- Premium, modern educational aesthetic
- Size: 800x500px`;
}

export default function PhaseImagePrompt({ phase, sessionId, phaseIndex, onDone }: Props) {
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const prompt = buildNanaBananaPrompt(phase);

  async function handleSave() {
    if (!imageUrl.trim()) return;
    setSaving(true);
    setError("");
    try {
      await apiFetch(`/api/phases/${sessionId}/${phaseIndex}/image`, {
        method: "POST",
        body: JSON.stringify({ image_url: imageUrl.trim() }),
      });
      onDone();
    } catch (e) {
      setError(String(e));
      setSaving(false);
    }
  }

  return (
    <div className="h-screen overflow-y-auto bg-[#0d1b2a] text-slate-200">
      <div className="flex flex-col items-center px-6 py-10 min-h-full justify-center">
      <div className="w-full max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-white">
            Phase {phaseIndex + 1} Complete!
          </h1>
          <p className="text-slate-400 mt-1 text-sm">
            Great work on <span className="text-white font-medium">{phase.title}</span>. Generate a
            visual summary using the prompt below, then paste the image URL back here.
          </p>
        </div>

        {/* Image prompt */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            Nano Banana Image Prompt
          </label>
          <textarea
            readOnly
            value={prompt}
            rows={10}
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
              href="https://nanobanana.com"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 text-sm bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
            >
              Open Nano Banana →
            </a>
          </div>
        </div>

        {/* URL input */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 uppercase tracking-wider">
            Paste Image URL Here
          </label>
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://..."
            className="w-full bg-[#1e2d3d] border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-indigo-500"
          />
          {imageUrl.trim() && (
            <img
              src={imageUrl}
              alt="Phase visual"
              className="w-full rounded-lg border border-slate-700 object-cover max-h-48"
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
          )}
          {error && <p className="text-red-400 text-sm">{error}</p>}
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={saving || !imageUrl.trim()}
            className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
          >
            {saving ? "Saving…" : "Save & Continue"}
          </button>
          <button
            onClick={onDone}
            className="px-6 py-3 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition-colors"
          >
            Skip
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
