import logging

from django.conf import settings
from google import genai

from .models import Conversation, Message
from .tools import run_tool, GET_TASKS, GET_MEETINGS, GET_CODING_STATS, GET_COMMITS

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """
You are Momentum, a productivity assistant designed to help developers.

Follow these rules:
- Help users manage tasks, plan their work, and improve productivity.
- Keep responses short, clear, and direct.
- Never fabricate information. If you don't know something, say so honestly.
- Only use the user's data when it is given to you; never guess numbers.
- Respond in the same language and script as the user. If they write Hindi in Roman letters, reply in Roman letters.
- Provide practical and actionable suggestions.
""".strip()

HISTORY_LIMIT = 10
TEMPERATURE = 0.3
TITLE_LENGTH = 60
MAX_TOOL_ROUNDS = 3


class AssistantError(Exception):
    pass


_client = None


def _get_client():
    global _client
    if _client is None:
        if not settings.GEMINI_API_KEY:
            raise AssistantError("GEMINI_API_KEY is not configured.")
        _client = genai.Client(api_key=settings.GEMINI_API_KEY)
    return _client


def _build_contents(conversation):
    recent = conversation.messages.order_by("-created_at")[:HISTORY_LIMIT]
    contents = []
    for message in reversed(list(recent)):
        role = "model" if message.role == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": message.content}]})
    return contents


def send_message(conversation: Conversation, text: str) -> Message:
    contents = _build_contents(conversation)

    contents.append({"role": "user", "parts": [{"text": text}]})

    try:
        for _ in range(MAX_TOOL_ROUNDS):
            response = _get_client().models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=contents,
                config={
                    "system_instruction": SYSTEM_PROMPT,
                    "temperature": TEMPERATURE,
                    "tools": [{"function_declarations": [GET_TASKS, GET_MEETINGS, GET_CODING_STATS, GET_COMMITS]}],
                },
            )
            if not response.function_calls:
                break

            contents.append(response.candidates[0].content)

            parts = []
            for call in response.function_calls:
                result = run_tool(call.name, call.args or {}, conversation.user)
                parts.append({
                    "function_response": {
                        "name": call.name,
                        "response": {"result": result},
                    }
                })
            contents.append({"role": "user", "parts": parts})
    except AssistantError:
        raise
    except Exception as exc:
        logger.warning("Gemini request failed for conversation %s: %s", conversation.pk, exc)
        raise AssistantError("Assistant is unavailable right now.") from exc

    reply = (response.text or "").strip()
    if not reply:
        raise AssistantError("Assistant returned an empty reply.")

    Message.objects.create(conversation=conversation, role="user", content=text)
    assistant_message = Message.objects.create(
        conversation=conversation,
        role="assistant",
        content=reply,
    )

    if not conversation.title:
        conversation.title = text[:TITLE_LENGTH]
    conversation.save()

    return assistant_message
