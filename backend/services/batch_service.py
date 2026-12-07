"""
M3.4 — Batch Evaluation Service
Handles CSV parsing, validation, sequential batch execution through the
EvaluationService pipeline, and aggregated statistics computation.
"""
import csv
import io
import uuid
import logging
from typing import Tuple, List, Dict, Any

from sqlalchemy import select, update
from db.models import (
    AsyncSessionLocal,
    BatchEvaluationJob,
    BatchEvaluationItem,
    EvaluationSubmission,
    EvaluationResult,
)
from services.evaluation_service import EvaluationService

logger = logging.getLogger(__name__)


def parse_and_validate_csv(csv_text: str) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Parse CSV content and validate each row.
    Required columns: question, ai_response (aliases: response, answer)
    Optional columns: reference_answer (alias: reference), source_document (alias: source)

    Returns:
        (valid_rows, validation_errors)
    """
    if not csv_text or not csv_text.strip():
        return [], [{"row": 0, "error": "CSV file is empty."}]

    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    if not reader.fieldnames:
        return [], [{"row": 0, "error": "CSV file has no header row."}]

    # Normalize header names
    field_map = {f.strip().lower(): f for f in reader.fieldnames if f}

    q_col = field_map.get("question") or field_map.get("prompt")
    a_col = field_map.get("ai_response") or field_map.get("response") or field_map.get("answer")
    ref_col = field_map.get("reference_answer") or field_map.get("reference")
    src_col = field_map.get("source_document") or field_map.get("source")

    if not q_col or not a_col:
        return [], [{
            "row": 0,
            "error": "CSV must contain 'question' and 'ai_response' (or 'response') columns.",
        }]

    valid_rows = []
    validation_errors = []

    for idx, row in enumerate(reader, start=1):
        q = (row.get(q_col) or "").strip()
        a = (row.get(a_col) or "").strip()
        ref = (row.get(ref_col) or "").strip() if ref_col else ""
        src = (row.get(src_col) or "").strip() if src_col else ""

        if len(q) < 5:
            validation_errors.append({
                "row": idx,
                "error": "Missing or too-short 'question' (minimum 5 characters).",
            })
            continue
        if not a:
            validation_errors.append({
                "row": idx,
                "error": "Missing 'ai_response'.",
            })
            continue

        valid_rows.append({
            "row_index": idx,
            "question": q,
            "ai_response": a,
            "reference_answer": ref or None,
            "source_document": src or None,
        })

    return valid_rows, validation_errors


def compute_aggregated_stats(results: List[EvaluationResult]) -> Dict[str, Any]:
    """Compute batch-level aggregated statistics from completed EvaluationResult rows."""
    if not results:
        return {
            "evaluated_count": 0,
            "avg_relevance": 0.0,
            "avg_accuracy": 0.0,
            "avg_hallucination": 0.0,
            "avg_completeness": 0.0,
            "avg_overall_score": 0.0,
            "verdict_counts": {"Pass": 0, "Needs Improvement": 0, "Fail": 0},
            "hallucination_frequency_pct": 0.0,
        }

    n = len(results)
    avg_rel = round(sum(r.relevance_score or 0.0 for r in results) / n, 2)
    avg_acc = round(sum(r.accuracy_score or 0.0 for r in results) / n, 2)
    avg_hal = round(sum(r.hallucination_score or 0.0 for r in results) / n, 2)
    avg_comp = round(sum(r.completeness_score or 0.0 for r in results) / n, 2)
    avg_all = round(sum(r.overall_score or 0.0 for r in results) / n, 2)

    verdict_counts = {"Pass": 0, "Needs Improvement": 0, "Fail": 0}
    hallucinated_count = 0

    for r in results:
        v = r.verdict or "Fail"
        if v in verdict_counts:
            verdict_counts[v] += 1
        else:
            verdict_counts[v] = verdict_counts.get(v, 0) + 1

        if (r.hallucination_score is not None and r.hallucination_score < 7.0) or (
            r.hallucinated_segments and len(r.hallucinated_segments) > 0
        ):
            hallucinated_count += 1

    return {
        "evaluated_count": n,
        "avg_relevance": avg_rel,
        "avg_accuracy": avg_acc,
        "avg_hallucination": avg_hal,
        "avg_completeness": avg_comp,
        "avg_overall_score": avg_all,
        "verdict_counts": verdict_counts,
        "hallucination_frequency_pct": round((hallucinated_count / n) * 100, 1),
    }


class BatchEvaluationService:
    """Orchestrates background processing of a CSV batch evaluation job."""

    @staticmethod
    async def run_batch_pipeline(batch_id: str):
        async with AsyncSessionLocal() as db:
            await db.execute(
                update(BatchEvaluationJob)
                .where(BatchEvaluationJob.id == batch_id)
                .values(status="processing")
            )
            await db.commit()

            items_res = await db.execute(
                select(BatchEvaluationItem)
                .where(BatchEvaluationItem.batch_id == batch_id)
                .order_by(BatchEvaluationItem.row_index)
            )
            items = items_res.scalars().all()

        completed_results: List[EvaluationResult] = []
        processed = 0

        for item in items:
            sub_id = str(uuid.uuid4())
            async with AsyncSessionLocal() as db:
                sub = EvaluationSubmission(
                    id=sub_id,
                    question=item.question,
                    ai_response=item.ai_response,
                    reference_answer=item.reference_answer,
                    source_document=item.source_document,
                    dataset_source="batch_csv",
                    status="pending",
                )
                db.add(sub)
                await db.execute(
                    update(BatchEvaluationItem)
                    .where(BatchEvaluationItem.id == item.id)
                    .values(submission_id=sub_id)
                )
                await db.commit()

            try:
                await EvaluationService.run_evaluation_pipeline(
                    submission_id=sub_id,
                    question=item.question,
                    ai_response=item.ai_response,
                    reference_answer=item.reference_answer,
                    source_document=item.source_document,
                )
                async with AsyncSessionLocal() as db:
                    await db.execute(
                        update(BatchEvaluationItem)
                        .where(BatchEvaluationItem.id == item.id)
                        .values(status="completed")
                    )
                    res_q = await db.execute(
                        select(EvaluationResult).where(EvaluationResult.submission_id == sub_id)
                    )
                    ev_res = res_q.scalar_one_or_none()
                    if ev_res:
                        completed_results.append(ev_res)
                    await db.commit()
            except Exception as e:
                logger.error(f"[Batch {batch_id}] Row {item.row_index} failed: {e}")
                async with AsyncSessionLocal() as db:
                    await db.execute(
                        update(BatchEvaluationItem)
                        .where(BatchEvaluationItem.id == item.id)
                        .values(status="failed", error_message=str(e)[:300])
                    )
                    await db.commit()

            processed += 1
            async with AsyncSessionLocal() as db:
                await db.execute(
                    update(BatchEvaluationJob)
                    .where(BatchEvaluationJob.id == batch_id)
                    .values(
                        processed_rows=processed,
                        aggregated_stats=compute_aggregated_stats(completed_results),
                    )
                )
                await db.commit()

        async with AsyncSessionLocal() as db:
            await db.execute(
                update(BatchEvaluationJob)
                .where(BatchEvaluationJob.id == batch_id)
                .values(
                    status="completed",
                    aggregated_stats=compute_aggregated_stats(completed_results),
                )
            )
            await db.commit()
