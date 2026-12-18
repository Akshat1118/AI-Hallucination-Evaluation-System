"""
M4.2 — Evaluation Report Export Service (PDF)
Generates structured, professional PDF reports from stored evaluation results
using fpdf2, including summary metrics, per-dimension breakdowns, flagged
hallucinations, missing aspects, and improvement recommendations.
"""
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from fpdf import FPDF


def _safe_text(text: Any) -> str:
    """Sanitize text for FPDF core fonts (latin-1 safe)."""
    if text is None:
        return ""
    s = str(text)
    replacements = {
        "—": "-",
        "–": "-",
        "’": "'",
        "‘": "'",
        "“": '"',
        "”": '"',
        "•": "*",
        "✓": "[OK]",
        "✗": "[X]",
        "⚡": "[!]",
        "→": "->",
        "≥": ">=",
        "≤": "<=",
    }
    for k, v in replacements.items():
        s = s.replace(k, v)
    return s.encode("latin-1", errors="replace").decode("latin-1")


class EvaluationPDF(FPDF):
    def header(self):
        self.set_font("Helvetica", "B", 11)
        self.set_text_color(67, 56, 202)  # Indigo
        self.cell(0, 8, "AI Hallucination Evaluation System - Report", ln=True, align="L")
        self.set_draw_color(226, 232, 240)
        self.line(10, self.get_y(), 200, self.get_y())
        self.ln(4)

    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(100, 116, 139)
        self.cell(0, 10, f"Page {self.page_no()} | Generated {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}", align="C")


def generate_recommendations(records: List[Dict[str, Any]]) -> List[str]:
    """Generate actionable improvement recommendations based on recurring weaknesses."""
    if not records:
        return ["No evaluation records available to generate recommendations."]

    n = len(records)
    low_rel = sum(1 for r in records if (r.get("relevance_score") or 0) < 7.0)
    low_acc = sum(1 for r in records if (r.get("accuracy_score") or 0) < 7.0)
    low_hal = sum(1 for r in records if (r.get("hallucination_score") or 0) < 7.0)
    low_comp = sum(1 for r in records if (r.get("completeness_score") or 0) < 7.0)

    recs = []
    if low_hal > 0:
        recs.append(
            f"Grounding & Hallucination Control ({low_hal}/{n} responses flagged): "
            "Enforce stricter RAG context adherence and instruct the model to abstain when evidence is missing."
        )
    if low_acc > 0:
        recs.append(
            f"Factual Accuracy ({low_acc}/{n} responses below 7.0): "
            "Verify factual claims against authoritative knowledge bases and reduce temperature for factual queries."
        )
    if low_comp > 0:
        recs.append(
            f"Response Completeness ({low_comp}/{n} responses incomplete): "
            "Use structured prompt templates to ensure all sub-questions and required aspects are addressed."
        )
    if low_rel > 0:
        recs.append(
            f"Prompt Alignment & Relevance ({low_rel}/{n} responses off-topic): "
            "Tighten system instructions to prevent topic drift and tangential commentary."
        )
    if not recs:
        recs.append("All evaluated responses meet quality thresholds. Continue monitoring with periodic benchmark checks.")
    return recs


def build_evaluation_pdf(
    title: str,
    subtitle: str,
    records: List[Dict[str, Any]],
    stats: Optional[Dict[str, Any]] = None,
) -> bytes:
    """Build a complete PDF report and return raw PDF bytes."""
    pdf = EvaluationPDF()
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.add_page()

    # Title Block
    pdf.set_font("Helvetica", "B", 18)
    pdf.set_text_color(15, 23, 42)
    pdf.cell(0, 10, _safe_text(title), ln=True)
    pdf.set_font("Helvetica", "", 10)
    pdf.set_text_color(71, 85, 105)
    pdf.cell(0, 6, _safe_text(subtitle), ln=True)
    pdf.ln(4)

    # Summary Statistics Table
    n = len(records)
    if stats:
        avg_rel = stats.get("avg_relevance", 0.0)
        avg_acc = stats.get("avg_accuracy", 0.0)
        avg_hal = stats.get("avg_hallucination", 0.0)
        avg_comp = stats.get("avg_completeness", 0.0)
        avg_all = stats.get("avg_overall_score", 0.0)
        vc = stats.get("verdict_counts", {})
        hal_freq = stats.get("hallucination_frequency_pct", 0.0)
    else:
        avg_rel = round(sum(r.get("relevance_score") or 0 for r in records) / n, 2) if n else 0.0
        avg_acc = round(sum(r.get("accuracy_score") or 0 for r in records) / n, 2) if n else 0.0
        avg_hal = round(sum(r.get("hallucination_score") or 0 for r in records) / n, 2) if n else 0.0
        avg_comp = round(sum(r.get("completeness_score") or 0 for r in records) / n, 2) if n else 0.0
        avg_all = round(sum(r.get("overall_score") or 0 for r in records) / n, 2) if n else 0.0
        vc = {
            "Pass": sum(1 for r in records if r.get("verdict") == "Pass"),
            "Needs Improvement": sum(1 for r in records if r.get("verdict") == "Needs Improvement"),
            "Fail": sum(1 for r in records if r.get("verdict") == "Fail"),
        }
        hal_cnt = sum(1 for r in records if (r.get("hallucination_score") or 0) < 7.0)
        hal_freq = round((hal_cnt / n) * 100, 1) if n else 0.0

    pdf.set_font("Helvetica", "B", 12)
    pdf.set_text_color(30, 41, 59)
    pdf.cell(0, 8, "1. Executive Summary & Overall Statistics", ln=True)

    pdf.set_font("Helvetica", "", 10)
    summary_lines = [
        f"Total Responses Evaluated: {n}",
        f"Average Overall Score: {avg_all}/10",
        f"Verdicts -> Pass: {vc.get('Pass', 0)} | Needs Improvement: {vc.get('Needs Improvement', 0)} | Fail: {vc.get('Fail', 0)}",
        f"Hallucination Frequency: {hal_freq}%",
        f"Dimension Averages -> Relevance: {avg_rel}/10 | Accuracy: {avg_acc}/10 | Hallucination: {avg_hal}/10 | Completeness: {avg_comp}/10",
    ]
    for line in summary_lines:
        pdf.cell(0, 6, _safe_text(line), ln=True)
    pdf.ln(3)

    # Recommendations
    pdf.set_font("Helvetica", "B", 12)
    pdf.cell(0, 8, "2. Improvement Recommendations", ln=True)
    pdf.set_font("Helvetica", "", 9.5)
    for rec in generate_recommendations(records):
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(pdf.epw, 5.5, _safe_text(f"* {rec}"))
        pdf.ln(1)
    pdf.ln(3)

    # Detailed Per-Record Breakdown
    pdf.set_font("Helvetica", "B", 12)
    pdf.cell(0, 8, "3. Detailed Evaluation Breakdown", ln=True)
    pdf.ln(2)

    for idx, r in enumerate(records, start=1):
        pdf.set_fill_color(241, 245, 249)
        pdf.set_font("Helvetica", "B", 10)
        pdf.set_text_color(15, 23, 42)
        verdict = r.get("verdict") or "N/A"
        overall = r.get("overall_score")
        overall_str = f"{overall:.1f}/10" if overall is not None else "N/A"
        pdf.cell(0, 7, _safe_text(f"Record #{idx} | Verdict: {verdict} | Overall: {overall_str}"), ln=True, fill=True)

        pdf.set_font("Helvetica", "B", 9)
        pdf.set_text_color(51, 65, 85)
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(pdf.epw, 5, _safe_text(f"Question: {r.get('question', '')}"))

        pdf.set_font("Helvetica", "", 9)
        pdf.set_x(pdf.l_margin)
        pdf.multi_cell(pdf.epw, 5, _safe_text(f"AI Response: {r.get('ai_response', '')}"))

        scores = r.get("scores") or {}
        rel = scores.get("relevance", {})
        acc = scores.get("accuracy", {})
        hal = scores.get("hallucination", {})
        comp = scores.get("completeness", {})

        pdf.set_font("Helvetica", "B", 9)
        pdf.cell(
            0,
            5.5,
            _safe_text(
                f"Scores -> Rel: {rel.get('score', '-')}/10 | Acc: {acc.get('score', '-')}/10 | "
                f"Hal: {hal.get('score', '-')}/10 ({hal.get('severity', '-')}) | Comp: {comp.get('score', '-')}/10"
            ),
            ln=True,
        )

        pdf.set_font("Helvetica", "", 8.5)
        if rel.get("reasoning"):
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 4.5, _safe_text(f"Relevance Reasoning: {rel.get('reasoning')}"))
        if acc.get("reasoning"):
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 4.5, _safe_text(f"Accuracy Reasoning: {acc.get('reasoning')}"))
        if acc.get("supporting_evidence") and acc.get("supporting_evidence") != "No supporting evidence extracted.":
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 4.5, _safe_text(f"Supporting Evidence: {acc.get('supporting_evidence')}"))
        if hal.get("reasoning"):
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 4.5, _safe_text(f"Hallucination Reasoning: {hal.get('reasoning')}"))
        if hal.get("hallucinated_segments"):
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 4.5, _safe_text(f"Flagged Hallucinations: {', '.join(hal.get('hallucinated_segments'))}"))
        if comp.get("reasoning"):
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 4.5, _safe_text(f"Completeness Reasoning: {comp.get('reasoning')}"))
        if comp.get("missing_aspects"):
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 4.5, _safe_text(f"Missing Aspects: {', '.join(comp.get('missing_aspects'))}"))

        pdf.ln(3)

    return bytes(pdf.output())
