"""
M4.1 — Evaluation Scoring Dashboard API
Aggregates single and batch evaluation results from SQLite, supports filtering
by verdict, batch_id, and score range, and returns drill-down records.
"""
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from db.models import (
    get_db,
    EvaluationSubmission,
    EvaluationResult,
    BatchEvaluationJob,
    BatchEvaluationItem,
)

router = APIRouter()


def _bucket_score(score: Optional[float]) -> str:
    if score is None:
        return "0-2"
    if score >= 9.0:
        return "9-10"
    if score >= 7.0:
        return "7-8"
    if score >= 5.0:
        return "5-6"
    if score >= 3.0:
        return "3-4"
    return "0-2"


@router.get("/dashboard/stats")
async def get_dashboard_stats(
    verdict: Optional[str] = Query(default=None, description="Filter by verdict: Pass | Needs Improvement | Fail"),
    batch_id: Optional[str] = Query(default=None, description="Filter by batch_id"),
    min_score: Optional[float] = Query(default=None, ge=0.0, le=10.0),
    max_score: Optional[float] = Query(default=None, ge=0.0, le=10.0),
    db: AsyncSession = Depends(get_db),
):
    """Return aggregated dashboard statistics, trends, and drill-down records."""
    # Fetch all batch jobs for dropdown & trends
    batches_res = await db.execute(
        select(BatchEvaluationJob).order_by(BatchEvaluationJob.created_at.desc())
    )
    batches = batches_res.scalars().all()

    # If batch_id filter is set, get submission_ids in that batch
    allowed_sub_ids = None
    if batch_id:
        items_res = await db.execute(
            select(BatchEvaluationItem.submission_id).where(
                BatchEvaluationItem.batch_id == batch_id,
                BatchEvaluationItem.submission_id.isnot(None),
            )
        )
        allowed_sub_ids = {row[0] for row in items_res.all()}

    # Fetch all results joined with submissions
    stmt = (
        select(EvaluationResult, EvaluationSubmission)
        .join(EvaluationSubmission, EvaluationResult.submission_id == EvaluationSubmission.id)
        .order_by(EvaluationResult.created_at.desc())
    )
    rows = (await db.execute(stmt)).all()

    filtered = []
    for ev, sub in rows:
        if allowed_sub_ids is not None and sub.id not in allowed_sub_ids:
            continue
        if verdict and (ev.verdict or "") != verdict:
            continue
        if min_score is not None and (ev.overall_score or 0.0) < min_score:
            continue
        if max_score is not None and (ev.overall_score or 0.0) > max_score:
            continue
        filtered.append((ev, sub))

    total = len(filtered)
    verdict_counts = {"Pass": 0, "Needs Improvement": 0, "Fail": 0}
    buckets = ["0-2", "3-4", "5-6", "7-8", "9-10"]
    score_distribution = {
        dim: {b: 0 for b in buckets}
        for dim in ["relevance", "accuracy", "hallucination", "completeness"]
    }

    hallucinated_responses = 0
    total_hallucinated_segments = 0
    incomplete_responses = 0
    total_missing_aspects = 0
    issue_counts = {
        "Hallucinated / Unsupported Claims": 0,
        "Factual Inaccuracies": 0,
        "Low Relevance / Off-Topic": 0,
        "Incomplete / Missing Aspects": 0,
    }

    records = []
    for ev, sub in filtered:
        v = ev.verdict or "Fail"
        if v in verdict_counts:
            verdict_counts[v] += 1
        else:
            verdict_counts[v] = verdict_counts.get(v, 0) + 1

        score_distribution["relevance"][_bucket_score(ev.relevance_score)] += 1
        score_distribution["accuracy"][_bucket_score(ev.accuracy_score)] += 1
        score_distribution["hallucination"][_bucket_score(ev.hallucination_score)] += 1
        score_distribution["completeness"][_bucket_score(ev.completeness_score)] += 1

        segs = ev.hallucinated_segments or []
        if (ev.hallucination_score is not None and ev.hallucination_score < 7.0) or len(segs) > 0:
            hallucinated_responses += 1
            issue_counts["Hallucinated / Unsupported Claims"] += 1
        total_hallucinated_segments += len(segs)

        raw = ev.raw_details if isinstance(ev.raw_details, dict) else {}
        comp_details = raw.get("completeness", {}) if isinstance(raw, dict) else {}
        missing = comp_details.get("missing_aspects") or []
        if (ev.completeness_score is not None and ev.completeness_score < 7.0) or len(missing) > 0:
            incomplete_responses += 1
            issue_counts["Incomplete / Missing Aspects"] += 1
        total_missing_aspects += len(missing)

        if ev.accuracy_score is not None and ev.accuracy_score < 7.0:
            issue_counts["Factual Inaccuracies"] += 1
        if ev.relevance_score is not None and ev.relevance_score < 7.0:
            issue_counts["Low Relevance / Off-Topic"] += 1

        scores_payload = raw if raw else {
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

        records.append({
            "evaluation_id": sub.id,
            "question": sub.question,
            "ai_response": sub.ai_response,
            "dataset_source": sub.dataset_source,
            "overall_score": ev.overall_score,
            "verdict": ev.verdict,
            "relevance_score": ev.relevance_score,
            "accuracy_score": ev.accuracy_score,
            "hallucination_score": ev.hallucination_score,
            "completeness_score": ev.completeness_score,
            "created_at": ev.created_at.isoformat() if ev.created_at else None,
            "result": {
                "evaluation_id": sub.id,
                "submission_id": sub.id,
                "question": sub.question,
                "ai_response": sub.ai_response,
                "scores": scores_payload,
                "overall_score": ev.overall_score,
                "verdict": ev.verdict,
                "retrieved_context": ev.retrieved_context,
                "status": "completed",
            },
        })

    if total > 0:
        avg_scores = {
            "relevance": round(sum(ev.relevance_score or 0.0 for ev, _ in filtered) / total, 2),
            "accuracy": round(sum(ev.accuracy_score or 0.0 for ev, _ in filtered) / total, 2),
            "hallucination": round(sum(ev.hallucination_score or 0.0 for ev, _ in filtered) / total, 2),
            "completeness": round(sum(ev.completeness_score or 0.0 for ev, _ in filtered) / total, 2),
            "overall": round(sum(ev.overall_score or 0.0 for ev, _ in filtered) / total, 2),
        }
        verdict_percentages = {
            k: round((v / total) * 100, 1) for k, v in verdict_counts.items()
        }
        hallucination_rate_pct = round((hallucinated_responses / total) * 100, 1)
        omission_rate_pct = round((incomplete_responses / total) * 100, 1)
    else:
        avg_scores = {"relevance": 0.0, "accuracy": 0.0, "hallucination": 0.0, "completeness": 0.0, "overall": 0.0}
        verdict_percentages = {"Pass": 0.0, "Needs Improvement": 0.0, "Fail": 0.0}
        hallucination_rate_pct = 0.0
        omission_rate_pct = 0.0

    batch_trends = []
    for b in batches:
        st = b.aggregated_stats or {}
        vc = st.get("verdict_counts", {})
        ev_cnt = st.get("evaluated_count", 0)
        pass_rate = round((vc.get("Pass", 0) / ev_cnt) * 100, 1) if ev_cnt > 0 else 0.0
        batch_trends.append({
            "batch_id": b.id,
            "filename": b.filename,
            "status": b.status,
            "evaluated_count": ev_cnt,
            "avg_overall_score": st.get("avg_overall_score", 0.0),
            "hallucination_frequency_pct": st.get("hallucination_frequency_pct", 0.0),
            "pass_rate_pct": pass_rate,
            "created_at": b.created_at.isoformat() if b.created_at else None,
        })

    top_issues = sorted(
        [{"issue": k, "count": v} for k, v in issue_counts.items() if v > 0],
        key=lambda x: x["count"],
        reverse=True,
    )

    return {
        "total_evaluated": total,
        "verdict_counts": verdict_counts,
        "verdict_percentages": verdict_percentages,
        "avg_scores": avg_scores,
        "score_distribution": score_distribution,
        "hallucination_stats": {
            "responses_with_hallucinations": hallucinated_responses,
            "total_hallucinated_segments": total_hallucinated_segments,
            "hallucination_rate_pct": hallucination_rate_pct,
        },
        "completeness_stats": {
            "responses_with_omissions": incomplete_responses,
            "total_missing_aspects": total_missing_aspects,
            "omission_rate_pct": omission_rate_pct,
        },
        "top_issues": top_issues,
        "batch_trends": batch_trends,
        "batches": [{"batch_id": b.id, "filename": b.filename} for b in batches],
        "records": records,
    }
