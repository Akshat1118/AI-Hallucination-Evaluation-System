"""
M2.2 — Enhanced Accuracy Judge Agent
Evaluates factual correctness of the AI response against reference answer (when available)
or falls back to RAG-retrieved source chunks.
Performs claim-level analysis and returns supporting/contradicting evidence.
"""
from typing import Optional
from agents.base_agent import BaseJudgeAgent


ACCURACY_SCALE = """
ACCURACY SCORING SCALE:
  10   = FULLY_ACCURATE         — All stated facts are correct and well-supported by evidence
  7-9  = MOSTLY_ACCURATE        — Mostly correct; minor errors or slight imprecision that do not mislead
  4-6  = PARTIALLY_ACCURATE     — Mix of correct and incorrect claims; notable factual gaps
  1-3  = MOSTLY_INACCURATE      — Predominantly incorrect; misleading or contradicts reference
  0    = COMPLETELY_INACCURATE  — All major claims are wrong or directly contradict the reference
"""


class AccuracyJudgeAgent(BaseJudgeAgent):
    """
    M2.2 — Enhanced Accuracy Judge Agent.
    Score: 0–10 using a defined accuracy scale.
    Returns claim-level breakdown: correct, incorrect, partially correct, contradictory claims.
    Falls back to RAG chunks when no reference answer is provided.
    """

    async def evaluate(
        self,
        question: str,
        ai_response: str,
        reference_answer: Optional[str] = None,
        context: str = "",
    ) -> dict:
        if reference_answer:
            evidence_section = f"REFERENCE ANSWER (ground truth — primary evidence source):\n{reference_answer}\n"
            fallback_note = "Use the reference answer as the primary source of truth."
        else:
            evidence_section = "REFERENCE ANSWER: Not provided.\n"
            fallback_note = (
                "No reference answer is provided. Use the REFERENCE CONTEXT (RAG-retrieved source chunks) "
                "as the primary evidence to assess factual accuracy."
            )

        prompt = f"""You are evaluating the FACTUAL ACCURACY of an AI response.

{ACCURACY_SCALE}

QUESTION:
{question}

AI RESPONSE:
{ai_response}

{evidence_section}
REFERENCE CONTEXT (RAG-retrieved knowledge base chunks):
{context}

INSTRUCTIONS:
{fallback_note}

TASK:
1. Break the AI response into individual factual claims.
2. For each claim, determine whether it is: CORRECT, INCORRECT, PARTIALLY_CORRECT, or CONTRADICTORY.
3. Identify supporting evidence (exact excerpt from reference answer or RAG chunks) for the score.
4. Assign a precise integer score 0–10 based on the overall claim accuracy distribution.
5. Provide reasoning explaining the assigned score.

Respond ONLY with valid JSON in this exact format:
{{
  "score": <integer 0-10>,
  "reasoning": "<2-4 sentences explaining the overall accuracy evaluation>",
  "correct_claims": ["<list of factual claims that are correct>"],
  "incorrect_claims": ["<claim> (evidence: <why it is wrong>)"],
  "partially_correct_claims": ["<claim> (note: <what is right and what is wrong>)"],
  "contradictory_claims": ["<claim> (contradicts: <what the reference says>)"],
  "supporting_evidence": "<exact excerpt from reference answer or RAG that supports the score>"
}}"""

        raw = await self._call_llm(prompt)
        result = self._parse_json_response(raw)
        result["dimension"] = "accuracy"
        result.setdefault("score", 5.0)
        result.setdefault("reasoning", "Could not determine accuracy.")
        result.setdefault("correct_claims", [])
        result.setdefault("incorrect_claims", [])
        result.setdefault("partially_correct_claims", [])
        result.setdefault("contradictory_claims", [])
        result.setdefault("supporting_evidence", "No supporting evidence extracted.")
        return result
