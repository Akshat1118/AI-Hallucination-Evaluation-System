"""
SQLAlchemy database models for evaluation submissions and results.
"""
from sqlalchemy import Column, String, Float, Text, DateTime, Boolean, JSON, Integer
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from datetime import datetime, timezone
import uuid

from core.config import settings


# ---------------------------------------------------------------------------
# Engine & Session
# ---------------------------------------------------------------------------
engine = create_async_engine(settings.database_url, echo=settings.debug)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def get_db():
    """FastAPI dependency — yields a database session."""
    async with AsyncSessionLocal() as session:
        yield session


async def init_db():
    """Create all tables on startup."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


# ---------------------------------------------------------------------------
# Base
# ---------------------------------------------------------------------------
class Base(DeclarativeBase):
    pass


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------
class EvaluationSubmission(Base):
    """Stores raw evaluation input submissions."""
    __tablename__ = "evaluation_submissions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    question = Column(Text, nullable=False)
    ai_response = Column(Text, nullable=False)
    reference_answer = Column(Text, nullable=True)
    source_document = Column(Text, nullable=True)
    dataset_source = Column(String, nullable=True)        # e.g. "truthful_qa", "squad", "user"
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    status = Column(String, default="pending")            # pending | processing | completed | failed


class EvaluationResult(Base):
    """Stores structured evaluation results from the agent pipeline."""
    __tablename__ = "evaluation_results"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    submission_id = Column(String, nullable=False)

    # Scores (0–10 per dimension)
    relevance_score = Column(Float, nullable=True)
    relevance_reasoning = Column(Text, nullable=True)

    accuracy_score = Column(Float, nullable=True)
    accuracy_reasoning = Column(Text, nullable=True)

    hallucination_score = Column(Float, nullable=True)
    hallucination_severity = Column(String, nullable=True)   # NONE | MINOR | MODERATE | SEVERE | CRITICAL
    hallucination_reasoning = Column(Text, nullable=True)
    hallucinated_segments = Column(JSON, nullable=True)

    completeness_score = Column(Float, nullable=True)
    completeness_reasoning = Column(Text, nullable=True)

    overall_score = Column(Float, nullable=True)
    verdict = Column(String, nullable=True)                  # EXCELLENT | GOOD | ACCEPTABLE | POOR | DANGEROUS

    # RAG context used
    retrieved_context = Column(JSON, nullable=True)

    # Detailed agent outputs (M2 enhanced fields)
    raw_details = Column(JSON, nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class KnowledgeBaseEntry(Base):
    """Tracks indexed knowledge base entries."""
    __tablename__ = "knowledge_base_entries"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    dataset = Column(String, nullable=False)      # truthful_qa | squad
    question = Column(Text, nullable=True)
    answer = Column(Text, nullable=True)
    context = Column(Text, nullable=True)
    chunk_id = Column(String, nullable=True)      # ChromaDB chunk ID
    embedded = Column(Boolean, default=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class BatchEvaluationJob(Base):
    """Stores metadata and aggregated stats for a CSV batch evaluation."""
    __tablename__ = "batch_evaluation_jobs"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    filename = Column(String, nullable=False)
    status = Column(String, default="pending")  # pending | processing | completed | failed
    total_rows = Column(Integer, default=0)
    valid_rows = Column(Integer, default=0)
    invalid_rows = Column(Integer, default=0)
    processed_rows = Column(Integer, default=0)
    validation_errors = Column(JSON, nullable=True)
    aggregated_stats = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class BatchEvaluationItem(Base):
    """Links a batch job to individual evaluation submissions/results."""
    __tablename__ = "batch_evaluation_items"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    batch_id = Column(String, nullable=False)
    row_index = Column(Integer, nullable=False)
    submission_id = Column(String, nullable=True)
    question = Column(Text, nullable=False)
    ai_response = Column(Text, nullable=False)
    reference_answer = Column(Text, nullable=True)
    source_document = Column(Text, nullable=True)
    status = Column(String, default="pending")  # pending | completed | failed
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
