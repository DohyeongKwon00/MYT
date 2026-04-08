import httpx

from app.core.config import settings

GEMINI_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    "gemini-2.5-flash:generateContent"
)


async def call_gemini(
    system_prompt: str,
    history: list[dict],
    user_message: str,
    max_tokens: int = 300,
) -> str:
    """
    Call the Gemini REST API for a single turn.

    history items: {"role": "user"|"assistant", "content": str}
    Converts "assistant" -> "model" for the Gemini API format.
    """
    contents = []
    for msg in history:
        role = "model" if msg["role"] == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": msg["content"]}]})
    contents.append({"role": "user", "parts": [{"text": user_message}]})

    payload = {
        "contents": contents,
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "generationConfig": {"maxOutputTokens": max_tokens, "temperature": 0.7},
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(
            GEMINI_URL,
            params={"key": settings.gemini_api_key},
            json=payload,
        )
        if not resp.is_success:
            raise ValueError(f"Gemini API error {resp.status_code}: {resp.text}")
        data = resp.json()

    return data["candidates"][0]["content"]["parts"][0]["text"]
