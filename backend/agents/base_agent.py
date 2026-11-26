"""
Base Judge Agent — shared interface for all judge agents.
Each agent calls the Gemini API with a structured prompt and parses JSON output.
Includes sequential retry logic to avoid Windows TCP-reset errors from parallel HTTPS calls.
"""
import json
import re
import asyncio
import time
from abc import ABC, abstractmethod
from typing import Optional

from google import genai
from core.config import settings


class BaseJudgeAgent(ABC):
    """
    Abstract base for all LLM-as-a-Judge evaluation agents.
    Uses Gemini API with structured JSON output.
    Calls are made sequentially per agent with exponential backoff retries.
    """

    MODELS_TO_TRY = [
        "gemini-2.5-flash",
        "gemini-3.1-flash-lite",
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
    ]

    def __init__(self):
        self.client = genai.Client(api_key=settings.gemini_api_key)
        self.model = settings.llm_model

    def _build_system_prompt(self) -> str:
        return (
            "You are an expert AI evaluator. Your task is to evaluate AI-generated responses "
            "objectively and accurately. Always respond with valid JSON only. "
            "Do not include any text outside the JSON object. "
            "Use the exact field names specified in the prompt."
        )

    async def _call_llm(self, prompt: str, max_retries: int = 3) -> str:
        """
        Call Gemini API using generate_content with retry/backoff.
        Uses asyncio.to_thread to avoid blocking the event loop.
        Retries on transient errors (network resets, 503s, etc.)
        """
        last_error = None

        for attempt in range(max_retries):
            if attempt > 0:
                wait_sec = 2 ** attempt  # 2s, 4s, ...
                await asyncio.sleep(wait_sec)

            for model_name in self.MODELS_TO_TRY:
                try:
                    response = await asyncio.to_thread(
                        self.client.models.generate_content,
                        model=model_name,
                        contents=prompt,
                        config={
                            "system_instruction": self._build_system_prompt(),
                            "temperature": 0.0,
                        },
                    )
                    if response and response.text:
                        return response.text
                except Exception as e:
                    err_str = str(e).lower()
                    # Transient errors worth retrying
                    if any(x in err_str for x in ["10053", "10054", "readtimeout", "connectionreset", "503", "overloaded", "timeout"]):
                        last_error = e
                        continue
                    # Non-retryable model errors — try next model
                    last_error = e
                    continue

        if last_error:
            raise last_error
        return ""

    def _parse_json_response(self, text: str) -> dict:
        """Extract and parse JSON from LLM response."""
        # Try direct parse
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass
        # Try extracting from markdown code block
        match = re.search(r"```(?:json)?\s*(.*?)\s*```", text, re.DOTALL)
        if match:
            try:
                return json.loads(match.group(1))
            except json.JSONDecodeError:
                pass
        # Try finding the first {...} block
        match2 = re.search(r"\{.*\}", text, re.DOTALL)
        if match2:
            try:
                return json.loads(match2.group(0))
            except json.JSONDecodeError:
                pass
        # Fallback
        return {"error": "Could not parse response", "raw": text[:500]}

    @abstractmethod
    async def evaluate(self, **kwargs) -> dict:
        """Run evaluation and return a dict with score and reasoning."""
        ...
