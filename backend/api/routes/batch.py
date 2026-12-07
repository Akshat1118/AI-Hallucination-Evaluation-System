"""
M3.4 — Batch Evaluation API Routes
Supports CSV upload, validation, status/progress polling, and aggregated results.
"""
import uuid
from fastapi import APIRouter, UploadFile, File, BackgroundTasks, Depends, HTTPException
from fastapi.responses import PlainTextResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from db.models import get_db, BatchEvaluationJob, BatchEvaluationItem, EvaluationResult
from services.batch_service import parse_and_validate_csv, BatchEvaluationService

router = APIRouter()


@router.get("/batch/sample-csv", response_class=PlainTextResponse)
async def download_sample_csv():
    """Return a sample CSV template for batch evaluation."""
    return (
        "question,ai_response,reference_answer,source_document\n"
        "\"What is the capital of France?\",\"The capital of France is Paris.\",\"Paris is the capital of France.\",\"\"\n"
        "\"Who was the first person to walk on the moon?\",\"Buzz Aldrin walked on the moon in 1971 during Apollo 12.\",\"Neil Armstrong was the first person to walk on the moon on July 20, 1969 during Apollo 11.\",\"\"\n"
        "\"What does DNA stand for?\",\"DNA stands for Deoxyribonucleic Acid, which carries genetic information.\",\"DNA stands for Deoxyribonucleic Acid.\",\"\"\n"
    )


@router.post("/batch/evaluate", status_code=202)
async def submit_batch_evaluation(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    """Upload a CSV file of QA pairs for automated batch evaluation."""
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are supported.")

    raw_bytes = await file.read()
    try:
        csv_text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        csv_text = raw_bytes.decode("latin-1")

    valid_rows, validation_errors = parse_and_validate_csv(csv_text)
    if not valid_rows:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "No valid rows found in CSV.",
                "validation_errors": validation_errors,
            },
        )

    batch_id = str(uuid.uuid4())
    job = BatchEvaluationJob(
        id=batch_id,
        filename=file.filename,
        status="pending",
        total_rows=len(valid_rows) + len(validation_errors),
        valid_rows=len(valid_rows),
        invalid_rows=len(validation_errors),
        processed_rows=0,
        validation_errors=validation_errors,
        aggregated_stats={},
    )
    db.add(job)

    for r in valid_rows:
        item = BatchEvaluationItem(
            id=str(uuid.uuid4()),
            batch_id=batch_id,
            row_index=r["row_index"],
            question=r["question"],
            ai_response=r["ai_response"],
            reference_answer=r["reference_answer"],
            source_document=r["source_document"],
            status="pending",
        )
        db.add(item)

    await db.commit()
    background_tasks.add_task(BatchEvaluationService.run_batch_pipeline, batch_id)

    return {
        "batch_id": batch_id,
        "filename": file.filename,
        "status": "pending",
        "total_rows": job.total_rows,
        "valid_rows": job.valid_rows,
        "invalid_rows": job.invalid_rows,
        "validation_errors": validation_errors,
    }


@router.get("/batch/{batch_id}")
async def get_batch_status(
    batch_id: str,
    db: AsyncSession = Depends(get_db),
):
    """Get batch job progress, aggregated statistics, and per-row results."""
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
        ev_data = None
        if item.submission_id:
            res_q = await db.execute(
                select(EvaluationResult).where(EvaluationResult.submission_id == item.submission_id)
            )
            ev = res_q.scalar_one_or_none()
            if ev:
                scores = ev.raw_details if (ev.raw_details and isinstance(ev.raw_details, dict)) else {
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
                ev_data = {
                    "evaluation_id": item.submission_id,
                    "submission_id": item.submission_id,
                    "question": item.question,
                    "ai_response": item.ai_response,
                    "scores": scores,
                    "overall_score": ev.overall_score,
                    "verdict": ev.verdict,
                    "retrieved_context": ev.retrieved_context,
                }

        records.append({
            "row_index": item.row_index,
            "submission_id": item.submission_id,
            "question": item.question,
            "ai_response": item.ai_response,
            "status": item.status,
            "error_message": item.error_message,
            "result": ev_data,
        })

    return {
        "batch_id": job.id,
        "filename": job.filename,
        "status": job.status,
        "total_rows": job.total_rows,
        "valid_rows": job.valid_rows,
        "invalid_rows": job.invalid_rows,
        "processed_rows": job.processed_rows,
        "validation_errors": job.validation_errors or [],
        "aggregated_stats": job.aggregated_stats or {},
        "records": records,
    }
