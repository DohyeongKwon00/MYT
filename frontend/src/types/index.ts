// Shared TypeScript types

export interface Session {
  id: string;
  subject: string;
  title?: string;
  created_at?: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  viz_data?: VizData;
  artifact?: string;
}

export interface VizData {
  type: string;
  expression: string;
  xRange: [number, number];
  label: string;
}

export interface Note {
  id: string;
  session_id: string;
  content: string;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Lesson flow types
// ---------------------------------------------------------------------------

export interface Phase {
  id: number;
  title: string;
  objective: string;
  key_concepts: string[];
  opening_question: string;
  understanding_check_question: string;
}

export interface LessonPlan {
  title: string;
  overview: string;
  phases: Phase[];
  eval_questions: string[];
}

export interface PhaseStatus {
  understood: boolean;
  completed_at: string | null;
}

export interface SessionV2 extends Session {
  topic?: string;
  level?: string;
  lesson_plan?: LessonPlan;
  current_phase: number;
  phase_statuses: PhaseStatus[];
  image_urls: (string | null)[];
  is_complete: boolean;
}

export interface ExportPhaseData {
  phase: Phase;
  messages: { role: string; content: string }[];
  image_url: string | null;
  status: PhaseStatus;
}

export interface ExportResponse {
  session: SessionV2;
  phases_data: ExportPhaseData[];
}
