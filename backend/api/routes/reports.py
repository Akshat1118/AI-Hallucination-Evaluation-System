"""
M4.2 — Evaluation Report Export API Routes
Generates downloadable PDF reports for batch jobs, single evaluations, or overall summary.
"""
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from db.models import (
    get_db,
    BatchEvaluationJob,
    BatchEvaluationItem,
    EvaluationSubmission,
    EvaluationResult,
)
from services.report_service import build_evaluation_pdf

router = APIRouter()


def _format_record(ev: EvaluationResult, sub: EvaluationSubmission) -> dict:
    raw = ev.raw_details if isinstance(ev.raw_details, dict) else {}
    scores = raw if raw else {
        "relevance": {"score": ev.relevance_score, "reasoning": ev.relevance_reasoning},
        "accuracy": {"score": ev.accuracy_score, "reasoning": ev.accuracy_reasoning},
        "hallucination": {
            "score": ev.hallucination_score,
            "severity": ev.hallucination_severity,
            "reasoning": ev.hallucination_reasoning,
            "hallucinated_segments": ev.hallucinated_segments,
        },
        "completeness": {"score": ev.completeness_score, "reasoning": ev.completeness_reasoning},
    }
    return {
        "evaluation_id": sub.id,
        "question": sub.question,
        "ai_response": sub.ai_response,
        "relevance_score": ev.relevance_score,
        "accuracy_score": ev.accuracy_score,
        "hallucination_score": ev.hallucination_score,
        "completeness_score": ev.completeness_score,
        "overall_score": ev.overall_score,
        "verdict": ev.verdict,
        "scores": scores,
    }


@router.get("/reports/batch/{batch_id}/pdf")
async def export_batch_pdf(batch_id: str, db: AsyncSession = Depends(get_db)):
    """Export a structured PDF report for a specific batch evaluation job."""
    job_res = await db.execute(select(BatchEvaluationJob).where(BatchEvaluationJob.id == batch_id))
    job = job_res.scalar_one_or_none()
    if not job:
        raise HTTPException(status_code=404, detail=f"Batch job {batch_id} not found.")

    items_res = await db.execute(
        select(BatchEvaluationItem)
        .where(BatchEvaluationItem.batch_id == batch_id)
        .order_by(BatchEvaluationItem.row_index)
    )
    items = items_res.scalars().all()

    records = []
    for item in items:
        if not item.submission_id:
            continue
        stmt = (
            select(EvaluationResult, EvaluationSubmission)
            .join(EvaluationSubmission, EvaluationResult.submission_id == EvaluationSubmission.id)
            .where(EvaluationSubmission.id == item.submission_id)
        )
        row = (await db.execute(stmt)).first()
        if row:
            records.append(_format_record(row[0], row[1]))

    pdf_bytes = build_evaluation_pdf(
        title=f"Batch Evaluation Report: {job.filename}",
        subtitle=f"Batch ID: {job.id} | Status: {job.status} | Valid Rows: {job.valid_rows}",
        records=records,
        stats=job.aggregated_stats or None,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="batch_report_{batch_id[:8]}.pdf"'},
    )


@router.get("/reports/evaluation/{evaluation_id}/pdf")
async def export_single_pdf(evaluation_id: str, db: AsyncSession = Depends(get_db)):
    """Export a structured PDF report for a single evaluation."""
    stmt = (
        select(EvaluationResult, EvaluationSubmission)
        .join(EvaluationSubmission, EvaluationResult.submission_id == EvaluationSubmission.id)
        .where(EvaluationSubmission.id == evaluation_id)
    )
    row = (await db.execute(stmt)).first()
    if not row:
        raise HTTPException(status_code=404, detail=f"Evaluation {evaluation_id} not found.")

    record = _format_record(row[0], row[1])
    pdf_bytes = build_evaluation_pdf(
        title="Single Evaluation Report",
        subtitle=f"Evaluation ID: {evaluation_id}",
        records=[record],
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="evaluation_{evaluation_id[:8]}.pdf"'},
    )


@router.get("/reports/summary/pdf")
async def export_summary_pdf(db: AsyncSession = Depends(get_db)):
    """Export a consolidated PDF report across all evaluated responses."""
    stmt = (
        select(EvaluationResult, EvaluationSubmission)
        .join(EvaluationSubmission, EvaluationResult.submission_id == EvaluationSubmission.id)
        .order_by(EvaluationResult.created_at.desc())
    )
    rows = (await db.execute(stmt)).all()
    records = [_format_record(ev, sub) for ev, sub in rows]

    pdf_bytes = build_evaluation_pdf(
        title="Consolidated AI Evaluation Summary Report",
        subtitle=f"Total Evaluated Responses: {len(records)}",
        records=records,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="evaluation_summary_report.pdf"'},
    )
