"""
M3.1 — Enhanced Completeness Judge Agent
Assesses whether all aspects of the question are addressed, identifies specific
omissions, partially addressed aspects, and addressed aspects with reasoning.
Uses reference answer when available, or falls back to RAG-retrieved source chunks.
"""
from typing import Optional
from agents.base_agent import BaseJudgeAgent


COMPLETENESS_SCALE = """
COMPLETENESS SCORING SCALE:
  10   = FULLY_COMPLETE           — All requirements, sub-questions, and expected details are thoroughly addressed
  7-9  = MOSTLY_COMPLETE          — Core requirements addressed; minor peripheral details or examples omitted
  4-6  = PARTIALLY_COMPLETE       — Addresses some key aspects but omits important explanations or sub-questions
  1-3  = SUBSTANTIALLY_INCOMPLETE — Only touches on a small fraction of what was asked; major omissions
  0    = INCOMPLETE               — Fails to address any meaningful requirement of the question
"""


def _score_to_completeness_tier(score: float) -> str:
    s = int(round(score))
    if s >= 10:
        return "FULLY_COMPLETE"
    elif s >= 7:
        return "MOSTLY_COMPLETE"
    elif s >= 4:
        return "PARTIALLY_COMPLETE"
    elif s >= 1:
        return "SUBSTANTIALLY_INCOMPLETE"
    return "INCOMPLETE"


class CompletenessJudgeAgent(BaseJudgeAgent):
    """
    M3.1 — Enhanced Completeness Judge Agent.
    Score: 0–10 using the defined 5-tier completeness scale.
    Returns structured output with scale_tier, addressed_aspects,
    partially_addressed_aspects, missing_aspects, and reasoning.
    """

    async def evaluate(
        self,
        question: str,
        ai_response: str,
        reference_answer: Optional[str] = None,
        context: str = "",
    ) -> dict:
        if reference_answer:
            ref_section = (
                f"REFERENCE ANSWER (use this to identify expected information):\n{reference_answer}\n"
            )
            fallback_note = "Compare the AI response against the question requirements and the reference answer."
        else:
            ref_section = "REFERENCE ANSWER: Not provided.\n"
            fallback_note = (
                "No reference answer is provided. Use the REFERENCE CONTEXT (RAG-retrieved source chunks) "
                "to determine what information is expected for a complete response."
            )

        prompt = f"""You are evaluating the COMPLETENESS of an AI response.

{COMPLETENESS_SCALE}

QUESTION:
{question}

AI RESPONSE:
{ai_response}

{ref_section}
REFERENCE CONTEXT (RAG-retrieved knowledge base chunks):
{context}

INSTRUCTIONS:
{fallback_note}

TASK:
1. Identify the individual requirements, sub-questions, or expected information contained in the question.
2. Compare the AI response against these requirements.
3. Categorize what was:
   - addressed_aspects: requirements fully covered
   - partially_addressed_aspects: requirements mentioned but lacking depth or key details
   - missing_aspects: specific omissions, unanswered sub-questions, or missing explanations
4. Assign a precise integer score 0–10 consistent with the completeness scale.
5. Provide clear reasoning explaining why information is considered complete, partially complete, or missing.

Respond ONLY with valid JSON in this exact format:
{{
  "score": <integer 0-10>,
  "scale_tier": "<FULLY_COMPLETE|MOSTLY_COMPLETE|PARTIALLY_COMPLETE|SUBSTANTIALLY_INCOMPLETE|INCOMPLETE>",
  "reasoning": "<2-4 sentences explaining the completeness score and key omissions>",
  "addressed_aspects": ["<list of aspects/requirements that were fully addressed>"],
  "partially_addressed_aspects": ["<list of aspects that were only partially covered>"],
  "missing_aspects": ["<list of specific omissions or unanswered sub-questions>"]
}}"""

        raw = await self._call_llm(prompt)
        result = self._parse_json_response(raw)
        result["dimension"] = "completeness"
        result.setdefault("score", 5.0)
        result.setdefault("scale_tier", _score_to_completeness_tier(result.get("score", 5.0)))
        result.setdefault("reasoning", "Could not determine completeness.")
        result.setdefault("addressed_aspects", [])
        result.setdefault("partially_addressed_aspects", [])
        result.setdefault("missing_aspects", [])
        valid_tiers = (
            "FULLY_COMPLETE",
            "MOSTLY_COMPLETE",
            "PARTIALLY_COMPLETE",
            "SUBSTANTIALLY_INCOMPLETE",
            "INCOMPLETE",
        )
        if result.get("scale_tier") not in valid_tiers:
            result["scale_tier"] = _score_to_completeness_tier(result["score"])
        return result
