"""
AI Insights for the dashboard, powered by Claude.

The Anthropic API key lives in backend/.env, a file git ignores (see
.gitignore), so it never ends up on GitHub. You can put it there yourself
(copy backend/.env.example to backend/.env), or paste it into the dashboard's
hidden AI settings (the key icon on the AI Insights panel), which writes the
same file. The key is never sent back to the browser.
"""

import json
import os
from pathlib import Path

import anthropic

ENV_FILE = Path(__file__).resolve().parents[1] / ".env"
KEY_NAME = "ANTHROPIC_API_KEY"
MODEL = "claude-opus-5-5"

# If Claude declines a request, the API re-runs it on Anthropic's recommended
# fallback model inside the same call.
FALLBACK_BETA = "server-side-fallback-2026-07-01"


# -- THE API KEY ------------------------------------------------------------


def read_env_file():
    """
    Reads backend/.env into a dictionary. Lines look like NAME=value.
    """
    values = {}
    if not ENV_FILE.exists():
        return values
    for line in ENV_FILE.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        values[name.strip()] = value.strip().strip("'\"")
    return values


def get_key():
    """
    The API key from backend/.env, or from the environment if it isn't there.
    """
    return read_env_file().get(KEY_NAME) or os.environ.get(KEY_NAME) or None


def save_key(key):
    """
    Writes the key to backend/.env (keeping any other lines in the file).
    Only this computer's user can read the file.
    """
    lines = []
    if ENV_FILE.exists():
        lines = [
            line
            for line in ENV_FILE.read_text().splitlines()
            if not line.strip().startswith(KEY_NAME + "=")
        ]
    if key:
        lines.append(f"{KEY_NAME}={key}")
    ENV_FILE.write_text("\n".join(lines) + "\n")
    os.chmod(ENV_FILE, 0o600)


def key_status():
    """
    Whether a key is set, and its last 4 characters so you can tell which one.
    """
    key = get_key()
    return {"configured": bool(key), "hint": key[-4:] if key else None}


class AIError(Exception):
    """
    An error with a message that's safe to show on the dashboard.
    """

    def __init__(self, message, code=502):
        super().__init__(message)
        self.message = message
        self.code = code


def client():
    key = get_key()
    if not key:
        raise AIError("Add an Anthropic API key in AI settings first", 400)
    return anthropic.Anthropic(api_key=key, timeout=120.0)


# -- PROMPTS ----------------------------------------------------------------

SYSTEM = """You help the leaders of Sightshare, a student-led nonprofit that \
supports the visually impaired community, understand feedback from their \
school chapters' events. Volunteers send anonymous reflections and chapter \
leaders send event reports; both are given to you as JSON.

Write for busy student leaders: plain words, short sentences, no jargon. \
Base everything on the feedback you are given and say so when it is too thin \
to support a conclusion. Never invent numbers, quotes or events."""

INSIGHTS_SCHEMA = {
    "type": "object",
    "properties": {
        "improvement": {
            "type": "array",
            "description": "Up to 3 recurring problems or things that could go better, most common first.",
            "items": {"type": "string"},
        },
        "learned": {
            "type": "array",
            "description": "Up to 4 things volunteers say they learned.",
            "items": {"type": "string"},
        },
        "suggestions": {
            "type": "array",
            "description": "Up to 3 concrete next steps for future events.",
            "items": {"type": "string"},
        },
        "themes": {
            "type": "array",
            "description": "8 to 12 one-to-three word themes or feelings from the comments, for a word cloud.",
            "items": {
                "type": "object",
                "properties": {
                    "text": {"type": "string"},
                    "weight": {
                        "type": "integer",
                        "description": "1 (mentioned once) to 5 (the most common theme).",
                    },
                },
                "required": ["text", "weight"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["improvement", "learned", "suggestions", "themes"],
    "additionalProperties": False,
}


def feedback_block(reports, reflections):
    """
    The feedback as a JSON block for the prompt. Drops the columns Claude
    doesn't need (ids and timestamps).
    """
    skip = {"id", "submitted_at", "photos"}
    data = {
        "chapter_leader_reports": [
            {k: v for k, v in r.items() if k not in skip and v is not None} for r in reports
        ],
        "volunteer_reflections": [
            {k: v for k, v in r.items() if k not in skip and v is not None} for r in reflections
        ],
    }
    return "<feedback>\n" + json.dumps(data, indent=1) + "\n</feedback>"


def create(**params):
    """
    Sends one request to Claude and returns the reply's text.
    Turns API errors into messages the dashboard can show.
    """
    try:
        response = client().beta.messages.create(
            model=MODEL,
            betas=[FALLBACK_BETA],
            fallbacks="default",
            system=SYSTEM,
            **params,
        )
    except anthropic.AuthenticationError:
        raise AIError("Anthropic didn’t accept that API key. Check it in AI settings", 400)
    except anthropic.PermissionDeniedError:
        raise AIError("That API key isn’t allowed to use this model", 400)
    except anthropic.RateLimitError:
        raise AIError("The AI is busy right now. Try again in a minute", 429)
    except anthropic.APIStatusError as e:
        raise AIError(f"The AI service returned an error ({e.status_code})")
    except anthropic.APIConnectionError:
        raise AIError("Couldn’t reach the AI service. Check your internet connection")

    if response.stop_reason == "refusal":
        raise AIError("The AI declined to answer that", 422)
    text = "".join(block.text for block in response.content if block.type == "text")
    if not text:
        raise AIError("The AI didn’t return an answer. Try again")
    return text


# -- WHAT THE ROUTES CALL ---------------------------------------------------


def insights(reports, reflections):
    """
    Summarizes the feedback into improvements, lessons, suggestions and
    word-cloud themes.
    """
    text = create(
        max_tokens=16000,
        output_config={
            "effort": "medium",
            "format": {"type": "json_schema", "schema": INSIGHTS_SCHEMA},
        },
        messages=[
            {
                "role": "user",
                "content": feedback_block(reports, reflections)
                + "\n\nSummarize this feedback for the dashboard. Keep each "
                "list item under 12 words.",
            }
        ],
    )
    return json.loads(text)


def ask(reports, reflections, question, history):
    """
    Answers a question about the feedback. `history` is the earlier chat,
    as a list of {"role": "user" | "assistant", "text": ...}.
    """
    messages = [
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": feedback_block(reports, reflections),
                    # The feedback repeats on every question, so cache it
                    "cache_control": {"type": "ephemeral"},
                },
                {"type": "text", "text": "Answer my questions about this feedback."},
            ],
        },
        {"role": "assistant", "content": "Sure. What would you like to know?"},
    ]
    for turn in history[-10:]:
        if turn.get("role") in ("user", "assistant") and turn.get("text"):
            messages.append({"role": turn["role"], "content": str(turn["text"])[:4000]})
    messages.append(
        {
            "role": "user",
            "content": question + "\n\n(Answer in at most 4 short sentences of plain text, no markdown.)",
        }
    )
    return create(max_tokens=8000, output_config={"effort": "low"}, messages=messages)
