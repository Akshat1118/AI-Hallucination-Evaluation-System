"""
Evaluation Orchestrator — coordinates all judge agents and aggregates scores.
M1.2 / M2 — Sequential agent execution to avoid Windows TCP-reset crashes.
Each agent runs sequentially with retry logic built into BaseJudgeAgent._call_llm.
"""
from typing import Optional
import asyncio
import logging

from agents.relevance_agent import RelevanceJudgeAgent
from agents.accuracy_agent import AccuracyJudgeAgent
from agents.hallucination_agent import HallucinationDetectionAgent
from agents.completeness_agent import CompletenessJudgeAgent
from agents.verdict_agent import VerdictAgent
from core.config import settings

logger = logging.getLogger(__name__)


class EvaluationOrchestrator:
    """
    Orchestrates the multi-agent evaluation pipeline.

    Flow:
      1. RAG retrieval — fetch relevant context from knowledge base
      2. Run judge agents SEQUENTIALLY (avoids Windows TCP-reset on parallel Gemini calls)
      3. Aggregate scores via Verdict Agent
      4. Return structured evaluation result

    Each agent is called one at a time with a short inter-agent delay to let the
    HTTP connection pool drain between requests, preventing WinError 10053.
    """

    INTER_AGENT_DELAY = 0.5  # seconds between agent calls

    def __init__(self):
        self.relevance_agent = RelevanceJudgeAgent()
        self.accuracy_agent = AccuracyJudgeAgent()
        self.hallucination_agent = HallucinationDetectionAgent()
        self.completeness_agent = CompletenessJudgeAgent()
        self.verdict_agent = VerdictAgent()

    async def _run_agent(self, name: str, coro) -> dict:
        """Run a single agent coroutine with error handling."""
        try:
            logger.info(f"[Orchestrator] Running {name} agent...")
            result = await coro
            logger.info(f"[Orchestrator] {name} done — score={result.get('score', '?')}")
            return result
        except Exception as e:
            logger.error(f"[Orchestrator] {name} agent failed: {e}")
            return {
                "dimension": name.lower(),
                "score": 0.0,
                "reasoning": f"Agent failed: {str(e)[:200]}",
                "error": str(e),
            }

    async def evaluate(
        self,
        question: str,
        ai_response: str,
        reference_answer: Optional[str] = None,
        source_document: Optional[str] = None,
        retrieved_context: Optional[list] = None,
    ) -> dict:
        """
        Run the full evaluation pipeline sequentially.

        Args:
            question: The original question
            ai_response: The AI response to evaluate
            reference_answer: Optional ground-truth answer
            source_document: Optional reference material
            retrieved_context: Pre-fetched RAG context chunks

        Returns:
            dict with per-dimension scores, reasoning, and overall verdict
        """
        ctx = retrieved_context or []
        ctx_text = "\n\n".join(ctx) if ctx else "No reference context available."

        # --- Sequential execution (prevents WinError 10053 TCP reset) ---
        relevance_result = await self._run_agent(
            "Relevance",
            self.relevance_agent.evaluate(
                question=question,
                ai_response=ai_response,
                context=ctx_text,
            ),
        )
        await asyncio.sleep(self.INTER_AGENT_DELAY)

        accuracy_result = await self._run_agent(
            "Accuracy",
            self.accuracy_agent.evaluate(
                question=question,
                ai_response=ai_response,
                reference_answer=reference_answer,
                context=ctx_text,
            ),
        )
        await asyncio.sleep(self.INTER_AGENT_DELAY)

        hallucination_result = await self._run_agent(
            "Hallucination",
            self.hallucination_agent.evaluate(
                question=question,
                ai_response=ai_response,
                reference_answer=reference_answer,
                context=ctx_text,
            ),
        )
        await asyncio.sleep(self.INTER_AGENT_DELAY)

        completeness_result = await self._run_agent(
            "Completeness",
            self.completeness_agent.evaluate(
                question=question,
                ai_response=ai_response,
                reference_answer=reference_answer,
                context=ctx_text,
            ),
        )

        # Compute weighted overall score via Verdict Agent
        verdict_result = self.verdict_agent.compute_verdict(
            relevance=relevance_result,
            accuracy=accuracy_result,
            hallucination=hallucination_result,
            completeness=completeness_result,
        )

        return {
            "relevance": relevance_result,
            "accuracy": accuracy_result,
            "hallucination": hallucination_result,
            "completeness": completeness_result,
            "overall_score": verdict_result["overall_score"],
            "verdict": verdict_result["verdict"],
            "major_issues": verdict_result.get("major_issues", []),
            "consolidated_reasoning": verdict_result.get("consolidated_reasoning", ""),
        }
