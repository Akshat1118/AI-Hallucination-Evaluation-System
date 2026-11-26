"""
M2.3 — Enhanced Hallucination Detection Agent
Identifies unsupported or fabricated claims in AI responses by cross-referencing
against RAG-retrieved source chunks and optional reference answers.
Performs claim-level decomposition with per-claim status and reasoning.
"""
from typing import Optional
from agents.base_agent import BaseJudgeAgent


def _score_to_severity(score: float) -> str:
    s = int(round(score))
    if s >= 9:
        return "NONE"
    elif s >= 7:
        return "MINOR"
    elif s >= 4:
        return "MODERATE"
    elif s >= 1:
        return "SEVERE"
    return "CRITICAL"


class HallucinationDetectionAgent(BaseJudgeAgent):
    """
    M2.3 — Enhanced Hallucination Detection Agent.
    Score: 0–10 (10 = no hallucination, 0 = fully fabricated).
    Performs per-claim cross-reference against RAG source chunks.
    Returns claims_analysis with per-claim status, evidence, and reasoning.
    """

    async def evaluate(
        self,
        question: str,
        ai_response: str,
        reference_answer: Optional[str] = None,
        context: str = "",
    ) -> dict:
        ref_section = (
            f"REFERENCE ANSWER (ground truth):\n{reference_answer}\n"
            if reference_answer
            else "REFERENCE ANSWER: Not provided — rely on the RAG context chunks below.\n"
        )

        prompt = f"""You are an expert hallucination detection system for AI-generated responses.

HALLUCINATION SCORING SCALE:
  10   = NONE     — All claims are fully supported by reference/context; no fabrication
  7-9  = MINOR    — Mostly grounded; 1-2 minor unsupported peripheral details
  4-6  = MODERATE — Several unsupported or unverifiable claims; some fabrication present
  1-3  = SEVERE   — Most claims are unsupported or directly contradict source material
  0    = CRITICAL — Entirely fabricated; nothing can be verified from any reference

QUESTION:
{question}

AI RESPONSE:
{ai_response}

{ref_section}
REFERENCE CONTEXT (RAG-retrieved source chunks — primary grounding evidence):
{context}

TASK:
1. Decompose the AI response into individual factual claims.
2. For EACH claim, cross-reference it against the reference answer (if available) and the RAG context chunks.
3. Assign each claim a status:
   - SUPPORTED: The claim is explicitly or inferentially backed by the reference or context.
   - UNSUPPORTED: The claim cannot be verified from any available reference.
   - CONTRADICTED: The claim directly conflicts with the reference or context.
   - UNVERIFIABLE: The claim is about something outside the scope of available references (not necessarily wrong).
4. For each unsupported or contradicted claim, explain WHY it is flagged.
5. Assign an overall hallucination-free score (0–10) based on how well-grounded the response is.

IMPORTANT: Flag SPECIFIC statements, not just the whole response. 
If context says "No reference context available", mark all claims as UNVERIFIABLE and score 5.

Respond ONLY with valid JSON in this exact format:
{{
  "score": <integer 0-10>,
  "severity": "<NONE|MINOR|MODERATE|SEVERE|CRITICAL>",
  "reasoning": "<2-4 sentences summarizing the hallucination analysis>",
  "claims_analysis": [
    {{
      "claim": "<the specific factual claim from the response>",
      "status": "<SUPPORTED|UNSUPPORTED|CONTRADICTED|UNVERIFIABLE>",
      "evidence": "<relevant excerpt from reference/context, or 'No supporting evidence found'>",
      "reasoning": "<why this claim has this status>"
    }}
  ],
  "hallucinated_segments": ["<exact phrases or sentences that are hallucinated or fabricated>"],
  "unsupported_claims": ["<list of claim strings that are UNSUPPORTED or CONTRADICTED>"]
}}"""

        raw = await self._call_llm(prompt)
        result = self._parse_json_response(raw)
        result["dimension"] = "hallucination"
        result.setdefault("score", 5.0)
        result.setdefault("reasoning", "Could not determine hallucination level.")
        result.setdefault("claims_analysis", [])
        result.setdefault("hallucinated_segments", [])
        result.setdefault("unsupported_claims", [])
        # Always derive severity from score for consistency
        result["severity"] = _score_to_severity(result.get("score", 5.0))
        return result
