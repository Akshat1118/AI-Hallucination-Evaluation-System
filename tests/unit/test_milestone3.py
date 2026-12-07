"""
Unit tests for Milestone 3 components:
- M3.1 Completeness Judge Agent (5-tier scale, structured fields)
- M3.2 Verdict Agent (Pass / Needs Improvement / Fail, critical overrides, consolidated reasoning)
- M3.4 Batch Evaluation Service (CSV parsing, validation, aggregated stats)
"""
import sys
from pathlib import Path
from types import SimpleNamespace

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "backend"))
sys.path.insert(0, str(PROJECT_ROOT))

from agents.completeness_agent import _score_to_completeness_tier, CompletenessJudgeAgent
from agents.verdict_agent import VerdictAgent
from services.batch_service import parse_and_validate_csv, compute_aggregated_stats


class TestM3CompletenessAgent:
    """Test M3.1 — Completeness scale tiers and structured output parsing"""

    def test_score_to_completeness_tier(self):
        assert _score_to_completeness_tier(10.0) == "FULLY_COMPLETE"
        assert _score_to_completeness_tier(8.0) == "MOSTLY_COMPLETE"
        assert _score_to_completeness_tier(5.0) == "PARTIALLY_COMPLETE"
        assert _score_to_completeness_tier(2.0) == "SUBSTANTIALLY_INCOMPLETE"
        assert _score_to_completeness_tier(0.0) == "INCOMPLETE"

    def test_json_parsing_completeness_fields(self):
        agent = CompletenessJudgeAgent()
        raw = '''{
            "score": 6,
            "scale_tier": "PARTIALLY_COMPLETE",
            "reasoning": "Covers legislative branch but omits executive and judicial.",
            "addressed_aspects": ["Legislative branch"],
            "partially_addressed_aspects": [],
            "missing_aspects": ["Executive branch", "Judicial branch"]
        }'''
        parsed = agent._parse_json_response(raw)
        assert parsed["score"] == 6
        assert parsed["scale_tier"] == "PARTIALLY_COMPLETE"
        assert len(parsed["missing_aspects"]) == 2


class TestM3VerdictAgent:
    """Test M3.2 — Verdict thresholds, critical overrides, consolidated reasoning"""

    def test_pass_verdict(self):
        agent = VerdictAgent()
        res = agent.compute_verdict(
            relevance={"score": 9.0},
            accuracy={"score": 9.0},
            hallucination={"score": 9.0, "severity": "NONE"},
            completeness={"score": 8.0},
        )
        assert res["overall_score"] >= 7.5
        assert res["verdict"] == "Pass"
        assert "Strengths:" in res["consolidated_reasoning"]

    def test_needs_improvement_verdict(self):
        agent = VerdictAgent()
        res = agent.compute_verdict(
            relevance={"score": 8.0},
            accuracy={"score": 6.0},
            hallucination={"score": 6.0, "severity": "MODERATE"},
            completeness={"score": 5.0},
        )
        assert 5.0 <= res["overall_score"] < 7.5
        assert res["verdict"] == "Needs Improvement"

    def test_critical_hallucination_override_forces_fail(self):
        agent = VerdictAgent()
        # Even if relevance and completeness are high, severe hallucination forces Fail
        res = agent.compute_verdict(
            relevance={"score": 10.0},
            accuracy={"score": 8.0},
            hallucination={"score": 2.0, "severity": "SEVERE", "hallucinated_segments": ["fake fact"]},
            completeness={"score": 10.0},
        )
        assert res["verdict"] == "Fail"
        assert any("Critical hallucination" in issue for issue in res["major_issues"])


class TestM3BatchService:
    """Test M3.4 — CSV parsing, validation, and aggregated stats"""

    def test_csv_parsing_valid_and_invalid_rows(self):
        csv_content = (
            "question,ai_response,reference_answer\n"
            '"What is 2+2?","2+2 equals 4.","4"\n'
            '"Hi","No question",""\n'
            '"Explain gravity?","","Gravity is a force."\n'
        )
        valid, errors = parse_and_validate_csv(csv_content)
        assert len(valid) == 1
        assert valid[0]["question"] == "What is 2+2?"
        assert len(errors) == 2

    def test_compute_aggregated_stats(self):
        mock_results = [
            SimpleNamespace(
                relevance_score=9.0,
                accuracy_score=9.0,
                hallucination_score=9.0,
                completeness_score=9.0,
                overall_score=9.0,
                verdict="Pass",
                hallucinated_segments=[],
            ),
            SimpleNamespace(
                relevance_score=8.0,
                accuracy_score=3.0,
                hallucination_score=2.0,
                completeness_score=6.0,
                overall_score=4.4,
                verdict="Fail",
                hallucinated_segments=["wrong year"],
            ),
        ]
        stats = compute_aggregated_stats(mock_results)
        assert stats["evaluated_count"] == 2
        assert stats["verdict_counts"]["Pass"] == 1
        assert stats["verdict_counts"]["Fail"] == 1
        assert stats["hallucination_frequency_pct"] == 50.0
