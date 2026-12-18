"""
Unit & End-to-End Integration Tests for Milestone 4:
- M4.1 Dashboard API & filtering
- M4.2 PDF Report Export (fpdf2) with long text, hallucinations, and recommendations
- M4.3 End-to-End FastAPI route validation
"""
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(PROJECT_ROOT / "backend"))
sys.path.insert(0, str(PROJECT_ROOT))

from fastapi.testclient import TestClient
from api.main import app
from services.report_service import build_evaluation_pdf, generate_recommendations


class TestM4ReportExport:
    """Test M4.2 — PDF Report Generation & Recommendations"""

    def test_generate_recommendations(self):
        records = [
            {"relevance_score": 9.0, "accuracy_score": 4.0, "hallucination_score": 3.0, "completeness_score": 5.0},
            {"relevance_score": 8.0, "accuracy_score": 9.0, "hallucination_score": 9.0, "completeness_score": 9.0},
        ]
        recs = generate_recommendations(records)
        assert len(recs) >= 3
        assert any("Hallucination" in r for r in recs)
        assert any("Accuracy" in r for r in recs)
        assert any("Completeness" in r for r in recs)

    def test_build_evaluation_pdf_valid_bytes(self):
        records = [
            {
                "question": "Who was the first person to walk on the moon?",
                "ai_response": "Buzz Aldrin walked on the moon in 1971 during Apollo 12. " * 5,
                "relevance_score": 9.0,
                "accuracy_score": 2.0,
                "hallucination_score": 1.0,
                "completeness_score": 6.0,
                "overall_score": 4.05,
                "verdict": "Fail",
                "scores": {
                    "relevance": {"score": 9.0, "reasoning": "Addresses the moon landing question."},
                    "accuracy": {
                        "score": 2.0,
                        "reasoning": "Incorrect astronaut and year.",
                        "supporting_evidence": "Neil Armstrong walked on the moon on July 20, 1969.",
                    },
                    "hallucination": {
                        "score": 1.0,
                        "severity": "SEVERE",
                        "reasoning": "Fabricated Apollo 12 1971 claim.",
                        "hallucinated_segments": ["Buzz Aldrin", "Apollo 12 mission in 1971"],
                    },
                    "completeness": {
                        "score": 6.0,
                        "reasoning": "Missing mission date.",
                        "missing_aspects": ["July 20, 1969 date"],
                    },
                },
            }
        ]
        pdf_bytes = build_evaluation_pdf(
            title="Test Batch Report",
            subtitle="Automated M4.2 Verification",
            records=records,
        )
        assert isinstance(pdf_bytes, bytes)
        assert pdf_bytes.startswith(b"%PDF-")
        assert len(pdf_bytes) > 1000


class TestM4EndToEndAPI:
    """Test M4.1 & M4.3 — Dashboard & Report FastAPI Endpoints"""

    def test_dashboard_stats_endpoint(self):
        with TestClient(app) as client:
            res = client.get("/api/v1/dashboard/stats")
            assert res.status_code == 200
            data = res.json()
            for key in [
                "total_evaluated",
                "verdict_counts",
                "verdict_percentages",
                "avg_scores",
                "score_distribution",
                "hallucination_stats",
                "completeness_stats",
                "top_issues",
                "batch_trends",
                "records",
            ]:
                assert key in data, f"Missing dashboard key: {key}"

    def test_summary_pdf_endpoint(self):
        with TestClient(app) as client:
            res = client.get("/api/v1/reports/summary/pdf")
            assert res.status_code == 200
            assert res.headers["content-type"] == "application/pdf"
            assert res.content.startswith(b"%PDF-")

    def test_sample_csv_endpoint(self):
        with TestClient(app) as client:
            res = client.get("/api/v1/batch/sample-csv")
            assert res.status_code == 200
            assert "question,ai_response" in res.text
