import requests
import json
import re
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
import config


def check_availability() -> dict:
    try:
        response = requests.get(
            f"{config.OLLAMA_BASE_URL}/api/tags", timeout=3
        )
        if response.status_code == 200:
            data = response.json()
            models = [m.get("name") for m in data.get("models", [])]
            return {
                "available": True,
                "models": models,
                "base_url": config.OLLAMA_BASE_URL,
            }
    except Exception:
        pass
    return {
        "available": False,
        "models": [],
        "error": "Ollama is not running. Start with: ollama serve",
        "base_url": config.OLLAMA_BASE_URL,
    }


def generate(
    prompt: str,
    model: str = None,
    system_prompt: str = None,
    temperature: float = 0.3,
) -> str | None:
    model = model or config.OLLAMA_MODEL

    payload = {
        "model": model,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": temperature,
            "top_p": 0.9,
            "num_predict": 1024,
        },
    }
    if system_prompt:
        payload["system"] = system_prompt

    try:
        response = requests.post(
            f"{config.OLLAMA_BASE_URL}/api/generate",
            json=payload,
            timeout=120,
        )
        response.raise_for_status()
        return response.json().get("response", "")
    except requests.exceptions.ConnectionError:
        return None
    except requests.exceptions.Timeout:
        return None
    except Exception:
        return None


def generate_structured(
    prompt: str,
    model: str = None,
    system_prompt: str = None,
) -> dict | None:
    raw = generate(prompt, model=model, system_prompt=system_prompt)
    if not raw:
        return None

    # Try to extract JSON from markdown code blocks first
    code_block = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", raw, re.DOTALL)
    if code_block:
        try:
            return json.loads(code_block.group(1))
        except json.JSONDecodeError:
            pass

    # Try raw JSON object
    json_match = re.search(r"\{.*\}", raw, re.DOTALL)
    if json_match:
        try:
            return json.loads(json_match.group())
        except json.JSONDecodeError:
            pass

    return {"raw_response": raw}
