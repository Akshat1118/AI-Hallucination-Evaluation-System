"""
M3.2 — Verdict Agent & Weighted Evaluation
Aggregates all dimension scores (Relevance, Accuracy, Hallucination, Completeness)
using a deterministic weighted scoring model, applies critical failure overrides,
and produces a consolidated reasoning summary with Pass / Needs Improvement / Fail verdicts.
"""

VERDICT_THRESHOLDS = [
    (7.5, "Pass"),
    (5.0, "Needs Improvement"),
    (0.0, "Fail"),
]


class VerdictAgent:
    """
    M3.2 — Verdict Agent.
    Computes the weighted overall evaluation score, applies critical failure rules
    (e.g., severe hallucinations or factual contradictions), and generates a
    consolidated reasoning summary.
    Does not call the LLM — pure deterministic computation.
    """

    WEIGHTS = {
        "relevance": 0.25,
        "accuracy": 0.30,
        "hallucination": 0.30,
        "completeness": 0.15,
    }

    @staticmethod
    def _clamp_score(val) -> float:
        try:
            return max(0.0, min(10.0, float(val)))
        except (TypeError, ValueError):
            return 5.0

    def compute_verdict(
        self,
        relevance: dict,
        accuracy: dict,
        hallucination: dict,
        completeness: dict,
    ) -> dict:
        """
        Compute weighted overall score, final verdict (Pass / Needs Improvement / Fail),
        major issues, and consolidated reasoning summary.

        Returns:
            dict with overall_score, verdict, dimension_scores, weights_used,
            major_issues, and consolidated_reasoning.
        """
        scores = {
            "relevance": self._clamp_score(relevance.get("score", 5.0)),
            "accuracy": self._clamp_score(accuracy.get("score", 5.0)),
            "hallucination": self._clamp_score(hallucination.get("score", 5.0)),
            "completeness": self._clamp_score(completeness.get("score", 5.0)),
        }

        overall = sum(scores[dim] * self.WEIGHTS[dim] for dim in self.WEIGHTS)
        overall = round(overall, 2)

        # Base verdict from weighted score
        verdict = "Fail"
        for threshold, label in VERDICT_THRESHOLDS:
            if overall >= threshold:
                verdict = label
                break

        # Identify major issues & apply critical failure overrides
        major_issues = []
        severity = str(hallucination.get("severity", "")).upper()
        contradictory_claims = accuracy.get("contradictory_claims") or []
        incorrect_claims = accuracy.get("incorrect_claims") or []
        hallucinated_segments = hallucination.get("hallucinated_segments") or []
        missing_aspects = completeness.get("missing_aspects") or []
        relevance_issues = relevance.get("issues") or []

        if scores["hallucination"] <= 3.0 or severity in ("SEVERE", "CRITICAL"):
            major_issues.append(
                f"Critical hallucination detected (Hallucination score: {scores['hallucination']}/10, severity: {severity or 'SEVERE'})."
            )
            verdict = "Fail"
        elif scores["hallucination"] < 7.0 or hallucinated_segments:
            major_issues.append(
                f"Unsupported or hallucinated claims present ({len(hallucinated_segments)} segment(s) flagged)."
            )
            if verdict == "Pass":
                verdict = "Needs Improvement"

        if scores["accuracy"] <= 3.0 or contradictory_claims:
            if contradictory_claims:
                major_issues.append(
                    f"Factual contradiction(s) with reference ({len(contradictory_claims)} contradictory claim(s))."
                )
            else:
                major_issues.append(f"Low factual accuracy (Accuracy score: {scores['accuracy']}/10).")
            if scores["accuracy"] <= 3.0:
                verdict = "Fail"
            elif verdict == "Pass":
                verdict = "Needs Improvement"
        elif incorrect_claims:
            major_issues.append(f"{len(incorrect_claims)} incorrect claim(s) identified.")
            if verdict == "Pass" and scores["accuracy"] < 7.0:
                verdict = "Needs Improvement"

        if scores["relevance"] <= 3.0:
            major_issues.append(f"Response is off-topic or irrelevant (Relevance score: {scores['relevance']}/10).")
            verdict = "Fail"
        elif relevance_issues and scores["relevance"] < 7.0:
            major_issues.append(f"Relevance issues: {relevance_issues[0]}")

        if scores["completeness"] < 5.0 and missing_aspects:
            major_issues.append(f"Substantial omissions ({len(missing_aspects)} missing aspect(s)).")

        # Build consolidated reasoning summary
        strengths = []
        weaknesses = []

        if scores["relevance"] >= 8.0:
            strengths.append(f"highly relevant ({scores['relevance']}/10)")
        elif scores["relevance"] < 6.0:
            weaknesses.append(f"low relevance ({scores['relevance']}/10)")

        if scores["accuracy"] >= 8.0:
            strengths.append(f"factually accurate ({scores['accuracy']}/10)")
        elif scores["accuracy"] < 6.0:
            weaknesses.append(f"factual inaccuracies ({scores['accuracy']}/10)")

        if scores["hallucination"] >= 8.0:
            strengths.append(f"well-grounded with minimal/no hallucinations ({scores['hallucination']}/10)")
        elif scores["hallucination"] < 6.0:
            weaknesses.append(f"hallucination/grounding issues ({scores['hallucination']}/10)")

        if scores["completeness"] >= 8.0:
            strengths.append(f"comprehensive coverage ({scores['completeness']}/10)")
        elif scores["completeness"] < 6.0:
            weaknesses.append(f"incomplete coverage ({scores['completeness']}/10)")

        parts = [f"Overall weighted score is {overall}/10 ({verdict})."]
        if strengths:
            parts.append("Strengths: " + ", ".join(strengths) + ".")
        if weaknesses:
            parts.append("Weaknesses: " + ", ".join(weaknesses) + ".")
        if major_issues:
            parts.append("Key issues: " + " ".join(major_issues[:2]))

        consolidated_reasoning = " ".join(parts)

        return {
            "overall_score": overall,
            "verdict": verdict,
            "dimension_scores": scores,
            "weights_used": self.WEIGHTS,
            "major_issues": major_issues,
            "consolidated_reasoning": consolidated_reasoning,
        }
