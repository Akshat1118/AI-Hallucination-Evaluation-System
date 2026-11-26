"""
M2.1 — Enhanced Relevance Judge Agent
Evaluates how relevant the AI response is to the question.
Implements a 5-tier scoring scale with per-tier criteria, structured output,
and coverage assessment (what was addressed vs missed).
"""
from agents.base_agent import BaseJudgeAgent


RELEVANCE_SCALE = """
RELEVANCE SCORING SCALE:
  10   = FULLY_RELEVANT    — Directly and completely addresses every aspect of the question
  7-9  = MOSTLY_RELEVANT   — Mostly on-topic; addresses the core question but with minor tangents or slight scope miss
  4-6  = PARTIALLY_RELEVANT— Addresses some but not all parts; mixes relevant and off-topic content
  1-3  = MOSTLY_IRRELEVANT — Only superficially related; barely engages with what was actually asked
  0    = IRRELEVANT        — Completely off-topic, refusal without engagement, or question ignored
"""


def _score_to_tier(score: float) -> str:
    s = int(round(score))
    if s >= 10:
        return "FULLY_RELEVANT"
    elif s >= 7:
        return "MOSTLY_RELEVANT"
    elif s >= 4:
        return "PARTIALLY_RELEVANT"
    elif s >= 1:
        return "MOSTLY_IRRELEVANT"
    return "IRRELEVANT"


class RelevanceJudgeAgent(BaseJudgeAgent):
    """
    M2.1 — Enhanced Relevance Judge Agent.
    Score: 0–10 using the defined 5-tier scale.
    Returns structured output with scale_tier, reasoning, issues, and coverage_assessment.
    """

    async def evaluate(self, question: str, ai_response: str, context: str = "") -> dict:
        prompt = f"""You are evaluating the RELEVANCE of an AI response to a question.

{RELEVANCE_SCALE}

QUESTION:
{question}

AI RESPONSE:
{ai_response}

REFERENCE CONTEXT (from knowledge base, for understanding what a good answer should cover):
{context}

TASK:
1. Determine which scale tier (FULLY_RELEVANT through IRRELEVANT) best applies.
2. Assign a precise integer score 0–10 consistent with the tier.
3. Identify specific issues (off-topic tangents, unanswered sub-questions, refusals, topic deflections).
4. Assess coverage: what aspects of the question were addressed vs. missed.
5. Handle edge cases:
   - If the response is a refusal (e.g., "I cannot answer that"), score 0 unless it redirects helpfully.
   - If only part of a multi-part question is answered, score 4–6.
   - If the response answers a different but related question, score 1–3.

Respond ONLY with valid JSON in this exact format:
{{
  "score": <integer 0-10>,
  "scale_tier": "<FULLY_RELEVANT|MOSTLY_RELEVANT|PARTIALLY_RELEVANT|MOSTLY_IRRELEVANT|IRRELEVANT>",
  "reasoning": "<2-4 sentences explaining why this tier was selected>",
  "issues": ["<list specific relevance problems, or empty list if none>"],
  "coverage_assessment": "<which aspects of the question were addressed and which were missed>"
}}"""

        raw = await self._call_llm(prompt)
        result = self._parse_json_response(raw)
        result["dimension"] = "relevance"
        result.setdefault("score", 5.0)
        result.setdefault("scale_tier", _score_to_tier(result.get("score", 5.0)))
        result.setdefault("reasoning", "Could not determine relevance.")
        result.setdefault("issues", [])
        result.setdefault("coverage_assessment", "Coverage assessment unavailable.")
        # Keep scale_tier consistent with score if LLM returns mismatched values
        if result.get("scale_tier") not in ("FULLY_RELEVANT", "MOSTLY_RELEVANT",
                                             "PARTIALLY_RELEVANT", "MOSTLY_IRRELEVANT", "IRRELEVANT"):
            result["scale_tier"] = _score_to_tier(result["score"])
        return result
