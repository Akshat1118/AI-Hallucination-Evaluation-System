"""
Unit tests for Milestone 2 components:
- M2.1 Relevance scale and tiers
- M2.2 Accuracy scoring and structured analysis
- M2.3 Hallucination detection, severity mapping, claim statuses
- Orchestrator sequential execution and fallback handling
"""
import pytest
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "backend"))
sys.path.insert(0, str(PROJECT_ROOT))

from agents.relevance_agent import _score_to_tier, RelevanceJudgeAgent
from agents.accuracy_agent import AccuracyJudgeAgent
from agents.hallucination_agent import _score_to_severity, HallucinationDetectionAgent
from agents.verdict_agent import VerdictAgent


class TestM2RelevanceAgent:
    """Test M2.1 — Relevance scale tiers and parsing"""

    def test_score_to_tier_mapping(self):
        assert _score_to_tier(10.0) == "FULLY_RELEVANT"
        assert _score_to_tier(9.0) == "MOSTLY_RELEVANT"
        assert _score_to_tier(7.0) == "MOSTLY_RELEVANT"
        assert _score_to_tier(6.0) == "PARTIALLY_RELEVANT"
        assert _score_to_tier(4.0) == "PARTIALLY_RELEVANT"
        assert _score_to_tier(3.0) == "MOSTLY_IRRELEVANT"
        assert _score_to_tier(1.0) == "MOSTLY_IRRELEVANT"
        assert _score_to_tier(0.0) == "IRRELEVANT"

    def test_json_parsing_with_tier_fallback(self):
        agent = RelevanceJudgeAgent()
        raw_json = '{"score": 8, "reasoning": "Direct response with minor extra detail.", "issues": [], "coverage_assessment": "Covers all key parts"}'
        parsed = agent._parse_json_response(raw_json)
        assert parsed["score"] == 8
        assert parsed["issues"] == []
        assert "coverage_assessment" in parsed


class TestM2AccuracyAgent:
    """Test M2.2 — Accuracy structured response fields"""

    def test_json_parsing_claim_fields(self):
        agent = AccuracyJudgeAgent()
        raw_json = '''{
            "score": 9,
            "reasoning": "Accurate factual claims.",
            "correct_claims": ["Paris is the capital of France."],
            "incorrect_claims": [],
            "partially_correct_claims": [],
            "contradictory_claims": [],
            "supporting_evidence": "Paris is the capital and largest city."
        }'''
        parsed = agent._parse_json_response(raw_json)
        assert parsed["score"] == 9
        assert len(parsed["correct_claims"]) == 1
        assert parsed["supporting_evidence"] != ""


class TestM2HallucinationAgent:
    """Test M2.3 — Hallucination severity mapping and claim decomposition"""

    def test_score_to_severity(self):
        assert _score_to_severity(10.0) == "NONE"
        assert _score_to_severity(9.0) == "NONE"
        assert _score_to_severity(8.0) == "MINOR"
        assert _score_to_severity(7.0) == "MINOR"
        assert _score_to_severity(6.0) == "MODERATE"
        assert _score_to_severity(4.0) == "MODERATE"
        assert _score_to_severity(3.0) == "SEVERE"
        assert _score_to_severity(1.0) == "SEVERE"
        assert _score_to_severity(0.0) == "CRITICAL"

    def test_json_parsing_claims_analysis(self):
        agent = HallucinationDetectionAgent()
        raw_json = '''{
            "score": 4,
            "severity": "MODERATE",
            "reasoning": "Contains unsupported claims.",
            "claims_analysis": [
                {
                    "claim": "Buzz Aldrin walked on the moon in 1971.",
                    "status": "CONTRADICTED",
                    "evidence": "Apollo 11 landed in 1969.",
                    "reasoning": "Wrong year and mission."
                }
            ],
            "hallucinated_segments": ["in 1971"],
            "unsupported_claims": ["Buzz Aldrin walked on the moon in 1971."]
        }'''
        parsed = agent._parse_json_response(raw_json)
        assert parsed["score"] == 4
        assert len(parsed["claims_analysis"]) == 1
        assert parsed["claims_analysis"][0]["status"] == "CONTRADICTED"
        assert len(parsed["hallucinated_segments"]) == 1


class TestM2VerdictAgentIntegration:
    """Test end-to-end verdict scoring with M2 enhanced dimensions"""

    def test_full_verdict_calculation(self):
        verdict_agent = VerdictAgent()
        rel = {"score": 9.0, "scale_tier": "MOSTLY_RELEVANT"}
        acc = {"score": 8.0, "correct_claims": ["A", "B"]}
        hal = {"score": 9.0, "severity": "NONE"}
        comp = {"score": 8.0}

        res = verdict_agent.compute_verdict(
            relevance=rel,
            accuracy=acc,
            hallucination=hal,
            completeness=comp
        )
        # 9*0.25 + 8*0.30 + 9*0.30 + 8*0.15 = 2.25 + 2.40 + 2.70 + 1.20 = 8.55 (GOOD tier: 7.0 - 8.99)
        assert abs(res["overall_score"] - 8.55) < 0.01
        assert res["verdict"] == "GOOD"

        # Test EXCELLENT tier (>= 9.0)
        res_excellent = verdict_agent.compute_verdict(
            relevance={"score": 9.5},
            accuracy={"score": 9.5},
            hallucination={"score": 9.5},
            completeness={"score": 9.0}
        )
        assert res_excellent["verdict"] == "EXCELLENT"
