import json
from typing import List
from openai import AsyncOpenAI
from app.schema.models import QuizOutput
from app.config import settings

client = AsyncOpenAI(
    base_url="https://api.groq.com/openai/v1",
    api_key=settings.GROQ_API_KEY,
)

MODEL_NAME = "openai/gpt-oss-120b"


def _normalize_quiz_payload(raw_json: object) -> dict:
    """Accept {"quiz": [...]}, a bare list [...], or a dict containing a list value."""
    if isinstance(raw_json, list):
        return {"quiz": raw_json}
    if isinstance(raw_json, dict):
        if isinstance(raw_json.get("quiz"), list):
            return {"quiz": raw_json["quiz"]}
        for value in raw_json.values():
            if isinstance(value, list):
                return {"quiz": value}
    raise ValueError("LLM did not return a valid quiz question list.")


async def call_llm(prompt: str) -> QuizOutput:
    try:
        response = await client.chat.completions.create(
            model=MODEL_NAME,
            messages=[{"role": "user", "content": prompt}],
            response_format={"type": "json_object"},
            temperature=0.4,
        )

        json_string = response.choices[0].message.content or ""
        quiz_data = json.loads(json_string)
        wrapped_data = _normalize_quiz_payload(quiz_data)
        return QuizOutput.model_validate(wrapped_data)

    except Exception as e:
        print(f"Error calling Groq LLM: {e}")
        raise e


async def evaluate_interview_transcript(
    job_role: str,
    level: str,
    transcript: str,
) -> dict:
    prompt = f"""
You are a senior hiring manager evaluating a mock interview transcript.
Role: {job_role}
Difficulty: {level}

Transcript:
{transcript[:8000]}

Return ONLY a valid JSON object matching this exact shape (integers 0-100):
{{
  "scores": {{
    "confidence": 75,
    "clarity": 80,
    "technical_depth": 70,
    "communication": 82
  }},
  "summary": "2-sentence concise overall evaluation.",
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["specific improvement 1", "specific improvement 2"]
}}
"""
    response = await client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
        response_format={"type": "json_object"},
        temperature=0.3,
    )
    raw = response.choices[0].message.content or "{}"
    data = json.loads(raw)
    scores = data.get("scores", {})
    return {
        "scores": {
            "confidence": int(max(0, min(100, scores.get("confidence", 70)))),
            "clarity": int(max(0, min(100, scores.get("clarity", 70)))),
            "technical_depth": int(max(0, min(100, scores.get("technical_depth", 70)))),
            "communication": int(max(0, min(100, scores.get("communication", 70)))),
        },
        "summary": str(data.get("summary", "Evaluation completed.")),
        "strengths": [str(x) for x in data.get("strengths", [])][:4],
        "improvements": [str(x) for x in data.get("improvements", [])][:4],
    }


async def stream_chat(messages: List[dict], context: str, retrieved_docs: str | None):
    system_instruction = {
        "role": "system",
        "content": (
            "You are a helpful AI assistant. Answer the user's question clearly and concisely "
            "based on the provided context and retrieved documents."
        ),
    }

    conversation_history = [msg.copy() for msg in messages]

    if conversation_history and conversation_history[-1]["role"] == "user":
        last_user_msg = conversation_history[-1]
        original_question = last_user_msg["content"]

        augmented_content = ""
        if context:
            augmented_content += (
                f"Here is the context/notes you must use:\n"
                f"---------------------\n"
                f"{context}\n"
                f"---------------------\n\n"
            )
        if retrieved_docs:
            augmented_content += (
                f"Here is background information/retrieved documents:\n"
                f"---------------------\n"
                f"{retrieved_docs}\n"
                f"---------------------\n\n"
            )
        augmented_content += f"User Question: {original_question}"
        last_user_msg["content"] = augmented_content
    else:
        combined_context = f"{context}\n\n{retrieved_docs or ''}"
        conversation_history.append({
            "role": "user",
            "content": f"Context:\n{combined_context}\n\nPlease analyze this.",
        })

    full_history = [system_instruction] + conversation_history

    try:
        stream = await client.chat.completions.create(
            model=MODEL_NAME,
            messages=full_history,
            temperature=0.7,
            stream=True,
        )

        async for chunk in stream:
            if chunk.choices and chunk.choices[0].delta and chunk.choices[0].delta.content:
                yield chunk.choices[0].delta.content

    except Exception as e:
        print(f"Error in chat stream: {e}")
        yield f"Error: {str(e)}"
