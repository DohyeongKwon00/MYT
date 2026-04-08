from typing import Optional
from pydantic import BaseModel


class SessionCreate(BaseModel):
    subject: str
    topic: Optional[str] = None
    level: Optional[str] = None


class SessionResponse(BaseModel):
    id: str
    subject: str
    title: Optional[str] = None
    created_at: Optional[str] = None


class VizData(BaseModel):
    type: str
    expression: str
    xRange: list[float]
    label: str


class ChatRequest(BaseModel):
    session_id: str
    content: str
    phase_index: Optional[int] = None


class ChatResponse(BaseModel):
    id: str
    role: str
    content: str
    viz_data: Optional[VizData] = None
    artifact: Optional[str] = None


class NoteResponse(BaseModel):
    id: str
    session_id: str
    content: str
    created_at: str


# ---------------------------------------------------------------------------
# Lesson flow models
# ---------------------------------------------------------------------------


class PhaseSchema(BaseModel):
    id: int
    title: str
    objective: str
    key_concepts: list[str]
    opening_question: str
    understanding_check_question: str


class LessonPlanSchema(BaseModel):
    title: str
    overview: str
    phases: list[PhaseSchema]
    eval_questions: list[str]


class LessonPlanSubmit(BaseModel):
    lesson_plan: dict  # raw dict from user paste; validated server-side via LessonPlanSchema


class PhaseStatus(BaseModel):
    understood: bool = False
    completed_at: Optional[str] = None


class SessionResponseV2(BaseModel):
    id: str
    subject: str
    topic: Optional[str] = None
    level: Optional[str] = None
    title: Optional[str] = None
    lesson_plan: Optional[LessonPlanSchema] = None
    current_phase: int = 0
    phase_statuses: list[PhaseStatus] = []
    image_urls: list[Optional[str]] = []
    is_complete: bool = False
    created_at: Optional[str] = None


class PhaseImageRequest(BaseModel):
    image_url: str


class ExportPhaseData(BaseModel):
    phase: PhaseSchema
    messages: list[dict]
    image_url: Optional[str] = None
    status: PhaseStatus


class ExportResponse(BaseModel):
    session: SessionResponseV2
    phases_data: list[ExportPhaseData]
