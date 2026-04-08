"use client";

import type { ExportResponse } from "@/types";

interface Props {
  exportData: ExportResponse;
  onNewTopic: () => void;
}

async function generatePDF(exportData: ExportResponse) {
  const { default: jsPDF } = await import("jspdf");
  const { session, phases_data } = exportData;
  const plan = session.lesson_plan!;

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentW = pageW - margin * 2;

  // --- Cover page ---
  doc.setFillColor(13, 27, 42);
  doc.rect(0, 0, pageW, pageH, "F");

  doc.setFontSize(28);
  doc.setTextColor(255, 255, 255);
  const titleLines = doc.splitTextToSize(plan.title, contentW);
  doc.text(titleLines, margin, 50);

  let y = 50 + titleLines.length * 10 + 8;
  doc.setFontSize(13);
  doc.setTextColor(148, 163, 184);
  const overviewLines = doc.splitTextToSize(plan.overview, contentW);
  doc.text(overviewLines, margin, y);
  y += overviewLines.length * 7 + 10;

  doc.setFontSize(11);
  doc.setTextColor(148, 163, 184);
  doc.text(`Subject: ${session.subject}`, margin, y);
  y += 7;
  if (session.level) { doc.text(`Level: ${session.level}`, margin, y); y += 7; }
  if (session.topic) { doc.text(`Topic: ${session.topic}`, margin, y); y += 7; }
  doc.text(`Date: ${new Date().toLocaleDateString()}`, margin, y);

  // MYThink branding
  doc.setFontSize(10);
  doc.setTextColor(99, 102, 241);
  doc.text("MYThink AI", margin, pageH - 15);

  // --- Phase pages ---
  phases_data.forEach((pd, i) => {
    doc.addPage();
    doc.setFillColor(13, 27, 42);
    doc.rect(0, 0, pageW, pageH, "F");

    let py = 20;

    // Phase header
    doc.setFontSize(11);
    doc.setTextColor(99, 102, 241);
    doc.text(`Phase ${i + 1} of ${phases_data.length}`, margin, py);
    py += 7;

    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    const phaseTitle = doc.splitTextToSize(pd.phase.title, contentW);
    doc.text(phaseTitle, margin, py);
    py += phaseTitle.length * 8 + 4;

    // Objective
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    const objLines = doc.splitTextToSize(`Objective: ${pd.phase.objective}`, contentW);
    doc.text(objLines, margin, py);
    py += objLines.length * 5 + 6;

    // Key concepts
    doc.setFontSize(10);
    doc.setTextColor(240, 165, 0);
    doc.text(`Key Concepts: ${pd.phase.key_concepts.join("  ·  ")}`, margin, py, { maxWidth: contentW });
    py += 8;

    // Divider
    doc.setDrawColor(51, 65, 85);
    doc.line(margin, py, pageW - margin, py);
    py += 6;

    // Conversation
    doc.setFontSize(9);
    pd.messages.forEach((m) => {
      const label = m.role === "user" ? "You" : "MYThink";
      doc.setTextColor(m.role === "user" ? 165 : 129, m.role === "user" ? 180 : 140, m.role === "user" ? 252 : 248);
      const lines = doc.splitTextToSize(`${label}: ${m.content}`, contentW);
      if (py + lines.length * 4.5 > pageH - 20) {
        doc.addPage();
        doc.setFillColor(13, 27, 42);
        doc.rect(0, 0, pageW, pageH, "F");
        py = 20;
      }
      doc.text(lines, margin, py);
      py += lines.length * 4.5 + 3;
    });

    // Image reference
    if (pd.image_url) {
      py += 4;
      doc.setFontSize(9);
      doc.setTextColor(148, 163, 184);
      const urlLines = doc.splitTextToSize(`Visual reference: ${pd.image_url}`, contentW);
      if (py + urlLines.length * 5 > pageH - 15) {
        doc.addPage();
        doc.setFillColor(13, 27, 42);
        doc.rect(0, 0, pageW, pageH, "F");
        py = 20;
      }
      doc.text(urlLines, margin, py);
    }
  });

  // --- Eval questions page ---
  doc.addPage();
  doc.setFillColor(13, 27, 42);
  doc.rect(0, 0, pageW, pageH, "F");

  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("Evaluation Questions", margin, 30);

  doc.setDrawColor(99, 102, 241);
  doc.line(margin, 36, pageW - margin, 36);

  let qy = 48;
  plan.eval_questions.forEach((q, i) => {
    doc.setFontSize(11);
    doc.setTextColor(148, 163, 184);
    const lines = doc.splitTextToSize(`${i + 1}. ${q}`, contentW);
    doc.text(lines, margin, qy);
    qy += lines.length * 6 + 8;
    // checkbox placeholder
    doc.setDrawColor(99, 102, 241);
    doc.rect(margin + contentW - 5, qy - lines.length * 6 - 4, 4, 4);
  });

  doc.save(`${plan.title.replace(/[^a-z0-9]/gi, "_")}.pdf`);
}

export default function CompletionScreen({ exportData, onNewTopic }: Props) {
  const { session } = exportData;

  return (
    <div className="h-screen overflow-y-auto bg-[#0d1b2a] text-slate-200">
      <div className="flex flex-col items-center px-6 py-10 min-h-full justify-center">
      <div className="w-full max-w-xl text-center space-y-6">
        {/* Icon */}
        <div className="text-6xl">🎓</div>

        <div>
          <h1 className="text-3xl font-bold text-white">Lesson Complete!</h1>
          <p className="text-slate-400 mt-2">
            You&apos;ve finished all {session.lesson_plan?.phases.length} phases of{" "}
            <span className="text-white font-medium">{session.lesson_plan?.title}</span>.
          </p>
        </div>

        {/* Phase summary */}
        <div className="text-left space-y-2">
          {exportData.phases_data.map((pd, i) => (
            <div
              key={i}
              className="flex items-center gap-3 bg-[#1e2d3d] border border-slate-700 rounded-lg px-4 py-3"
            >
              <span className="text-emerald-400 text-lg">✓</span>
              <span className="text-sm text-slate-300">{pd.phase.title}</span>
            </div>
          ))}
        </div>

        <div className="space-y-3 pt-2">
          <button
            onClick={() => generatePDF(exportData)}
            className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 rounded-lg font-medium transition-colors"
          >
            Download PDF Study Guide
          </button>
          <button
            onClick={onNewTopic}
            className="w-full py-3 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition-colors"
          >
            Start New Topic
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
