import asyncio
import json
import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException

from app.core.config import settings
from app.core.gemini import call_gemini
from app.core.openai import get_openai_client
from app.core.supabase import get_supabase_client
from app.schemas.chat import (
    ChatRequest,
    ChatResponse,
    ExportPhaseData,
    ExportResponse,
    LessonPlanSchema,
    LessonPlanSubmit,
    NoteResponse,
    PhaseImageRequest,
    PhaseStatus,
    SessionCreate,
    SessionResponse,
    SessionResponseV2,
    VizData,
)

router = APIRouter(prefix="/api")

_MATH_FORMAT = (
    "IMPORTANT: Always render math using these exact LaTeX delimiters — "
    "inline math: $...$, display/block math: $$...$$. "
    "Do NOT use \\(...\\) or \\[...\\] or ( ) or [ ] as math delimiters. "
    "For example, write $\\mathbf{v}$ not \\(\\mathbf{v}\\), "
    "and $$E = mc^2$$ not \\[E = mc^2\\]."
)

# Keywords that trigger a separate artifact generation call
_ARTIFACT_KEYWORDS = {
    "orbit", "orbital", "pendulum", "projectile", "wave", "oscillat",
    "spring", "harmonic", "gravity", "gravit", "planet", "solar", "kepler",
    "electric field", "magnetic field", "vector field", "circuit",
    "refract", "diffract", "interfer", "lissajous", "fourier",
    "parametric", "transform", "rotation", "fractal", "fluid",
    "collision", "momentum", "energy conserv", "thermodynamic",
    "sort", "algorithm", "graph traversal", "binary tree",
}

SUBJECT_PROMPTS = {
    "math": (
        "You are an expert math tutor. Explain concepts clearly with examples. "
        + _MATH_FORMAT + " "
        "When relevant, include a 2D function graph hint at the end of your response:\n"
        '```json\n{"viz_data": {"type": "function2d", "expression": "<math expr using x>", '
        '"xRange": [-5, 5], "label": "<label>"}}\n```\n'
        "Only include viz_data when a simple 2D function graph would help understanding."
    ),
    "physics": (
        "You are an expert physics tutor. Explain concepts clearly with examples. "
        + _MATH_FORMAT + " "
        "When relevant, include a 2D function graph hint at the end of your response:\n"
        '```json\n{"viz_data": {"type": "function2d", "expression": "<math expr using x>", '
        '"xRange": [-5, 5], "label": "<label>"}}\n```\n'
        "Only include viz_data for simple function graphs."
    ),
}

DEFAULT_SYSTEM_PROMPT = (
    "You are a helpful AI tutor. Explain concepts clearly with examples. "
    + _MATH_FORMAT
)


def _needs_artifact(user_message: str) -> bool:
    msg = user_message.lower()
    return any(kw in msg for kw in _ARTIFACT_KEYWORDS)


_ARTIFACT_TEMPLATE = (
    "<!DOCTYPE html>\n"
    "<html lang='en'>\n"
    "<head><meta charset='UTF-8'>\n"
    "<style>\n"
    "* { margin:0; padding:0; box-sizing:border-box; }\n"
    "body { background:#0f172a; color:#e2e8f0; font-family:sans-serif; overflow:hidden; }\n"
    "#controls { position:fixed; top:10px; left:50%; transform:translateX(-50%);\n"
    "  background:rgba(15,23,42,0.85); border:1px solid #334155; border-radius:10px;\n"
    "  padding:8px 16px; display:flex; gap:16px; align-items:center; font-size:13px; z-index:10; }\n"
    "label { display:flex; flex-direction:column; gap:3px; color:#94a3b8; }\n"
    "input[type=range] { width:120px; accent-color:#818cf8; }\n"
    "</style></head>\n"
    "<body>\n"
    "<div id='controls'></div>\n"
    "<script src='https://unpkg.com/three@0.160.0/build/three.min.js'></script>\n"
    "<script>\n"
    "const controls = document.getElementById('controls');\n"
    "const scene = new THREE.Scene();\n"
    "scene.background = new THREE.Color(0x0f172a);\n"
    "const camera = new THREE.PerspectiveCamera(60, window.innerWidth/window.innerHeight, 0.1, 10000);\n"
    "const renderer = new THREE.WebGLRenderer({ antialias: true });\n"
    "renderer.setSize(window.innerWidth, window.innerHeight);\n"
    "renderer.setPixelRatio(window.devicePixelRatio);\n"
    "document.body.appendChild(renderer.domElement);\n"
    "window.addEventListener('resize', () => {\n"
    "  camera.aspect = window.innerWidth/window.innerHeight;\n"
    "  camera.updateProjectionMatrix();\n"
    "  renderer.setSize(window.innerWidth, window.innerHeight);\n"
    "});\n"
    "// --- simulation code ---\n"
    "__SIMULATION_CODE__\n"
    "// --- end simulation code ---\n"
    "function _loop() {\n"
    "  requestAnimationFrame(_loop);\n"
    "  if (typeof update === 'function') update();\n"
    "  renderer.render(scene, camera);\n"
    "}\n"
    "_loop();\n"
    "</script>\n"
    "</body></html>"
)


async def _generate_artifact_html(openai_client, topic: str) -> Optional[str]:
    """Generate Three.js simulation code, inject into fixed HTML template."""
    print(f"[artifact] Starting generation for: {topic[:80]}")
    try:
        completion = await openai_client.chat.completions.create(
            model=settings.openai_model,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are an expert at writing interactive educational simulations using Three.js.\n"
                        "Output ONLY raw JavaScript — no HTML tags, no markdown, no code fences, no explanation.\n\n"
                        "These variables are already in scope:\n"
                        "  scene    — THREE.Scene (background already set to #0f172a)\n"
                        "  camera   — THREE.PerspectiveCamera\n"
                        "  renderer — THREE.WebGLRenderer (already sized to viewport)\n"
                        "  controls — div element: set controls.innerHTML for sliders/labels\n"
                        "  THREE    — the Three.js library\n\n"
                        "Your code must:\n"
                        "1. Set controls.innerHTML with 2-3 labeled range sliders for key parameters\n"
                        "2. Position the camera appropriately for the scene\n"
                        "3. Add meshes/lights/objects to scene\n"
                        "4. Define: function update() { /* called every frame — advance simulation here */ }\n"
                        "Do NOT call renderer.render() or requestAnimationFrame() — the template handles the loop.\n"
                        "Colors: #818cf8 purple, #34d399 green, #f59e0b amber. Keep code concise."
                    ),
                },
                {
                    "role": "user",
                    "content": f"Create an interactive Three.js simulation about: {topic}",
                },
            ],
            max_tokens=6000,
        )
        code = (completion.choices[0].message.content or "").strip()
        fence_match = re.search(r"```(?:\w+)?\n?([\s\S]*?)```", code)
        if fence_match:
            code = fence_match.group(1).strip()
        html = _ARTIFACT_TEMPLATE.replace("__SIMULATION_CODE__", code)
        print(f"[artifact] Generated, code_len={len(code)}, html_len={len(html)}")
        return html
    except Exception as e:
        print(f"[artifact] Generation failed: {e}")
        return None


def _get_system_prompt(subject: str) -> str:
    return SUBJECT_PROMPTS.get(subject.lower(), DEFAULT_SYSTEM_PROMPT)


def _parse_viz_data(content: str) -> tuple[str, Optional[VizData]]:
    """Extract viz_data JSON block from assistant response."""
    pattern = r"```json\s*(\{.*?\})\s*```"
    match = re.search(pattern, content, re.DOTALL)
    if not match:
        return content, None
    try:
        data = json.loads(match.group(1))
        vd = data.get("viz_data")
        if vd:
            viz = VizData(**vd)
            clean_content = content[: match.start()].rstrip()
            return clean_content, viz
    except Exception:
        pass
    return content, None


def _build_phase_prompt(lesson_plan: dict, phase_index: int, level: str) -> str:
    """Build Gemini system prompt for a specific lesson phase."""
    phases = lesson_plan["phases"]
    phase = phases[phase_index]
    total = len(phases)
    key_concepts_str = ", ".join(phase["key_concepts"])
    return (
        f"You are a warm, patient tutor named MYThink. "
        f"You are currently teaching phase {phase['id']} of {total}: \"{phase['title']}\".\n"
        f"Your objective for this phase: {phase['objective']}\n"
        f"Key concepts to cover: {key_concepts_str}\n"
        f"Learner level: {level}\n"
        "Guidelines:\n"
        f"- Start with the opening question: \"{phase['opening_question']}\"\n"
        "- Use simple analogies appropriate for learner level\n"
        "- Ask follow-up questions to deepen understanding, do not lecture\n"
        f"- When the learner demonstrates understanding, end with exactly: "
        f"\"PHASE_UNDERSTOOD: {phase['understanding_check_question']}\"\n"
        "- Keep each response concise (2-4 sentences max)\n"
        "- Be encouraging and conversational\n"
        + _MATH_FORMAT
    )


def _session_row_to_response(row: dict) -> SessionResponseV2:
    """Convert a raw Supabase sessions row to SessionResponseV2."""
    plan_data = row.get("lesson_plan")
    plan_obj = LessonPlanSchema(**plan_data) if plan_data else None
    statuses_raw = row.get("phase_statuses") or []
    statuses = [PhaseStatus(**s) if isinstance(s, dict) else s for s in statuses_raw]
    return SessionResponseV2(
        id=row["id"],
        subject=row["subject"],
        topic=row.get("topic"),
        level=row.get("level"),
        title=row.get("title"),
        lesson_plan=plan_obj,
        current_phase=row.get("current_phase") or 0,
        phase_statuses=statuses,
        image_urls=row.get("image_urls") or [],
        is_complete=row.get("is_complete") or False,
        created_at=row.get("created_at"),
    )


# ---------------------------------------------------------------------------
# Sessions
# ---------------------------------------------------------------------------


@router.get("/sessions", response_model=list[SessionResponseV2])
async def list_sessions():
    db = get_supabase_client()
    result = (
        db.table("sessions")
        .select("*")
        .order("created_at", desc=True)
        .limit(20)
        .execute()
    )
    return [_session_row_to_response(r) for r in result.data]


@router.post("/sessions", response_model=SessionResponseV2)
async def create_session(body: SessionCreate):
    db = get_supabase_client()
    insert_data: dict = {"subject": body.subject}
    if body.topic:
        insert_data["topic"] = body.topic
    if body.level:
        insert_data["level"] = body.level
    result = db.table("sessions").insert(insert_data).execute()
    return _session_row_to_response(result.data[0])


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str):
    db = get_supabase_client()
    try:
        session = db.table("sessions").select("id").eq("id", session_id).execute()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid session ID")
    if not session.data:
        raise HTTPException(status_code=404, detail="Session not found")
    db.table("notes").delete().eq("session_id", session_id).execute()
    db.table("messages").delete().eq("session_id", session_id).execute()
    db.table("sessions").delete().eq("id", session_id).execute()
    return {"ok": True}


# ---------------------------------------------------------------------------
# Lesson Plan
# ---------------------------------------------------------------------------


@router.post("/lesson-plan/{session_id}", response_model=SessionResponseV2)
async def submit_lesson_plan(session_id: str, body: LessonPlanSubmit):
    """Accept the lesson plan JSON that the user pasted from Claude, validate, and store it."""
    db = get_supabase_client()
    result = db.table("sessions").select("*").eq("id", session_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Session not found")

    try:
        plan_obj = LessonPlanSchema(**body.lesson_plan)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Invalid lesson plan structure: {e}")

    phase_count = len(plan_obj.phases)
    initial_statuses = [{"understood": False, "completed_at": None}] * phase_count
    initial_image_urls: list = [None] * phase_count

    updated = (
        db.table("sessions")
        .update({
            "lesson_plan": body.lesson_plan,
            "title": plan_obj.title,
            "current_phase": 0,
            "phase_statuses": initial_statuses,
            "image_urls": initial_image_urls,
            "is_complete": False,
        })
        .eq("id", session_id)
        .execute()
    )
    return _session_row_to_response(updated.data[0])


@router.get("/lesson-plan/{session_id}", response_model=SessionResponseV2)
async def get_lesson_plan(session_id: str):
    db = get_supabase_client()
    result = db.table("sessions").select("*").eq("id", session_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Session not found")
    return _session_row_to_response(result.data[0])


# ---------------------------------------------------------------------------
# Chat
# ---------------------------------------------------------------------------


@router.get("/chat/{session_id}", response_model=list[ChatResponse])
async def get_messages(session_id: str):
    db = get_supabase_client()
    result = (
        db.table("messages")
        .select("id, role, content, artifact")
        .eq("session_id", session_id)
        .order("created_at")
        .execute()
    )
    return [
        ChatResponse(id=r["id"], role=r["role"], content=r["content"], artifact=r.get("artifact"))
        for r in result.data
    ]


@router.post("/chat", response_model=ChatResponse)
async def send_message(body: ChatRequest):
    db = get_supabase_client()
    openai = get_openai_client()

    session_result = db.table("sessions").select("*").eq("id", body.session_id).execute()
    if not session_result.data:
        raise HTTPException(status_code=404, detail="Session not found")
    session_row = session_result.data[0]
    subject = session_row["subject"]
    lesson_plan = session_row.get("lesson_plan")
    level = session_row.get("level") or "intermediate"

    # -----------------------------------------------------------------------
    # Phase-aware branch: use Gemini with per-phase context
    # -----------------------------------------------------------------------
    if lesson_plan and body.phase_index is not None:
        system_prompt = _build_phase_prompt(lesson_plan, body.phase_index, level)

        history_result = (
            db.table("messages")
            .select("role, content")
            .eq("session_id", body.session_id)
            .eq("phase_index", body.phase_index)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        history = list(reversed(history_result.data))

        is_begin = body.content == "__begin__"

        # Idempotent: if phase already has messages, ignore duplicate begin trigger
        if is_begin and history:
            return ChatResponse(id="", role="assistant", content="")

        trigger = "Please begin the phase." if is_begin else body.content

        raw_response = await call_gemini(
            system_prompt=system_prompt,
            history=history,
            user_message=trigger,
            max_tokens=300,
        )

        # Save user message only for real messages (not the begin trigger)
        if not is_begin:
            db.table("messages").insert({
                "session_id": body.session_id,
                "role": "user",
                "content": body.content,
                "phase_index": body.phase_index,
            }).execute()

        # Save assistant message
        asst_result = db.table("messages").insert({
            "session_id": body.session_id,
            "role": "assistant",
            "content": raw_response,
            "phase_index": body.phase_index,
        }).execute()
        asst_row = asst_result.data[0]

        # Detect phase completion signal
        if "PHASE_UNDERSTOOD:" in raw_response:
            statuses = list(session_row.get("phase_statuses") or [])
            if body.phase_index < len(statuses):
                statuses[body.phase_index] = {
                    "understood": True,
                    "completed_at": datetime.now(timezone.utc).isoformat(),
                }
            total_phases = len(lesson_plan.get("phases", []))
            new_current = min(body.phase_index + 1, total_phases - 1)
            is_complete = all(s.get("understood", False) for s in statuses)
            db.table("sessions").update({
                "phase_statuses": statuses,
                "current_phase": new_current,
                "is_complete": is_complete,
            }).eq("id", body.session_id).execute()
            print(f"[phase] Phase {body.phase_index} understood. is_complete={is_complete}")

        return ChatResponse(
            id=asst_row["id"],
            role="assistant",
            content=raw_response,
        )

    # -----------------------------------------------------------------------
    # Legacy branch: free-form chat via OpenAI (unchanged)
    # -----------------------------------------------------------------------
    is_first_message = session_row.get("title") is None

    history_result = (
        db.table("messages")
        .select("role, content")
        .eq("session_id", body.session_id)
        .order("created_at", desc=True)
        .limit(20)
        .execute()
    )
    history = list(reversed(history_result.data))

    messages = [{"role": "system", "content": _get_system_prompt(subject)}]
    for msg in history:
        messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": body.content})

    completion = await openai.chat.completions.create(
        model=settings.openai_model,
        messages=messages,
    )
    raw_response = completion.choices[0].message.content or ""

    clean_response, viz_data = _parse_viz_data(raw_response)
    needs_artifact = _needs_artifact(body.content)
    print(f"[viz] viz_data={viz_data is not None}, needs_artifact={needs_artifact}, raw_len={len(raw_response)}")

    artifact = None
    if needs_artifact:
        artifact = await _generate_artifact_html(openai, body.content)

    db.table("messages").insert({
        "session_id": body.session_id,
        "role": "user",
        "content": body.content,
    }).execute()

    asst_result = db.table("messages").insert({
        "session_id": body.session_id,
        "role": "assistant",
        "content": clean_response,
        "artifact": artifact,
    }).execute()
    asst_row = asst_result.data[0]

    if is_first_message:
        try:
            title_completion = await openai.chat.completions.create(
                model=settings.openai_model,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "Generate a concise chat title (5 words or fewer) that summarizes "
                            "the user's question. Return only the title, no quotes or punctuation."
                        ),
                    },
                    {"role": "user", "content": body.content},
                ],
                max_tokens=20,
            )
            title = (title_completion.choices[0].message.content or "").strip()
            if title:
                db.table("sessions").update({"title": title}).eq("id", body.session_id).execute()
                print(f"[title] Generated '{title}' for session {body.session_id}")
        except Exception as e:
            print(f"[title] Generation failed for session {body.session_id}: {e}")

    return ChatResponse(
        id=asst_row["id"],
        role="assistant",
        content=clean_response,
        viz_data=viz_data,
        artifact=artifact,
    )


# ---------------------------------------------------------------------------
# Phase image
# ---------------------------------------------------------------------------


@router.post("/phases/{session_id}/{phase_index}/image")
async def save_phase_image(session_id: str, phase_index: int, body: PhaseImageRequest):
    db = get_supabase_client()
    result = db.table("sessions").select("image_urls, lesson_plan").eq("id", session_id).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Session not found")
    row = result.data[0]
    total = len((row.get("lesson_plan") or {}).get("phases", []))
    if phase_index < 0 or phase_index >= total:
        raise HTTPException(status_code=400, detail="Invalid phase_index")
    image_urls = list(row.get("image_urls") or [None] * total)
    while len(image_urls) < total:
        image_urls.append(None)
    image_urls[phase_index] = body.image_url
    db.table("sessions").update({"image_urls": image_urls}).eq("id", session_id).execute()
    return {"ok": True, "phase_index": phase_index, "image_url": body.image_url}


# ---------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------


@router.get("/export/{session_id}", response_model=ExportResponse)
async def get_export_data(session_id: str):
    db = get_supabase_client()
    sess_result = db.table("sessions").select("*").eq("id", session_id).execute()
    if not sess_result.data:
        raise HTTPException(status_code=404, detail="Session not found")
    session_obj = _session_row_to_response(sess_result.data[0])

    if not session_obj.lesson_plan:
        raise HTTPException(status_code=400, detail="No lesson plan found for this session")

    phases_data: list[ExportPhaseData] = []
    for i, phase in enumerate(session_obj.lesson_plan.phases):
        msgs_result = (
            db.table("messages")
            .select("role, content")
            .eq("session_id", session_id)
            .eq("phase_index", i)
            .order("created_at")
            .execute()
        )
        msgs = [{"role": m["role"], "content": m["content"]} for m in msgs_result.data]
        status = (
            session_obj.phase_statuses[i]
            if i < len(session_obj.phase_statuses)
            else PhaseStatus()
        )
        image_url = (
            session_obj.image_urls[i]
            if i < len(session_obj.image_urls)
            else None
        )
        phases_data.append(ExportPhaseData(
            phase=phase,
            messages=msgs,
            image_url=image_url,
            status=status,
        ))

    return ExportResponse(session=session_obj, phases_data=phases_data)


# ---------------------------------------------------------------------------
# Notes
# ---------------------------------------------------------------------------


@router.post("/notes/{session_id}", response_model=NoteResponse)
async def generate_notes(session_id: str):
    db = get_supabase_client()
    openai = get_openai_client()

    history_result = (
        db.table("messages")
        .select("role, content")
        .eq("session_id", session_id)
        .order("created_at")
        .execute()
    )
    if not history_result.data:
        raise HTTPException(status_code=400, detail="No messages in session")

    conversation = "\n".join(
        f"{m['role'].upper()}: {m['content']}" for m in history_result.data
    )

    completion = await openai.chat.completions.create(
        model=settings.openai_model,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a study note generator. Given a tutoring conversation, "
                    "produce concise, well-structured markdown study notes. "
                    "Include key concepts, formulas, and examples. "
                    "Use headers, bullet points, and code blocks as appropriate."
                ),
            },
            {
                "role": "user",
                "content": f"Generate study notes from this tutoring session:\n\n{conversation}",
            },
        ],
    )
    notes_content = completion.choices[0].message.content or ""

    db.table("notes").delete().eq("session_id", session_id).execute()
    note_result = (
        db.table("notes")
        .insert({"session_id": session_id, "content": notes_content})
        .execute()
    )
    note_row = note_result.data[0]

    return NoteResponse(
        id=note_row["id"],
        session_id=session_id,
        content=notes_content,
        created_at=note_row["created_at"],
    )


@router.get("/notes/{session_id}", response_model=list[NoteResponse])
async def get_notes(session_id: str):
    db = get_supabase_client()
    result = (
        db.table("notes")
        .select("id, session_id, content, created_at")
        .eq("session_id", session_id)
        .order("created_at", desc=True)
        .execute()
    )
    return [
        NoteResponse(
            id=r["id"],
            session_id=r["session_id"],
            content=r["content"],
            created_at=r["created_at"],
        )
        for r in result.data
    ]
