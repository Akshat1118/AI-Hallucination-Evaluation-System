# AI Hallucination Evaluation System — Final Project Report

**Project**: AI Hallucination Evaluation System (Infosys Springboard Internship)  
**Repository**: `https://github.com/Akshat1118/AI-Hallucination-Evaluation-System`  
**Status**: Complete (Milestones 1–4)

---

## 1. Problem Statement & Objectives

Large Language Models (LLMs) frequently generate fluent, confident responses that contain **hallucinations**—fabricated facts, misattributed entities, or contradictions against source documents. Manual verification does not scale.

**Objectives**:
1. Build an automated **Multi-Agent LLM-as-a-Judge** pipeline with **Retrieval-Augmented Generation (RAG)** grounding.
2. Evaluate AI responses across four dimensions: **Relevance**, **Accuracy**, **Hallucination Freedom**, and **Completeness**.
3. Provide claim-level explanations, supporting evidence, and exact flagged hallucinated segments.
4. Support **Batch CSV Evaluation**, an **Evaluation Scoring Dashboard**, and **PDF Report Export**.

---

## 2. System Architecture

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React 18, Vite, TailwindCSS | Live Evaluator, Batch CSV Upload, Scoring Dashboard, Research & Tech Stack views |
| **Backend API** | FastAPI + Uvicorn (Python 3.13) | Async REST endpoints, background task execution, CSV parsing, PDF export |
| **Database** | SQLite + SQLAlchemy 2.0 (`aiosqlite`) | Persists `EvaluationSubmission`, `EvaluationResult`, `BatchEvaluationJob`, `BatchEvaluationItem` |
| **RAG Knowledge Base** | ChromaDB + `sentence-transformers` (`all-MiniLM-L6-v2`) | Semantic vector retrieval over TruthfulQA & SQuAD 1.1 chunks |
| **Judge Engine** | Google Gemini API (`google-genai`) | `gemini-2.5-flash` with fallback matrix (`gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemini-3.5-flash`) |
| **PDF Export** | `fpdf2` | Structured executive summary, recommendations, and per-record breakdown |

---

## 3. Evaluation Methodology & Weighted Scoring Model

### 3.1 Judge Agents
1. **Relevance Judge Agent (`backend/agents/relevance_agent.py`)**: 5-tier scale (`FULLY_RELEVANT` 10, `MOSTLY_RELEVANT` 7–9, `PARTIALLY_RELEVANT` 4–6, `MOSTLY_IRRELEVANT` 1–3, `IRRELEVANT` 0) with `coverage_assessment`.
2. **Accuracy Judge Agent (`backend/agents/accuracy_agent.py`)**: Compares claims against `reference_answer` or falls back to RAG-retrieved ChromaDB chunks. Outputs `correct_claims`, `incorrect_claims`, `partially_correct_claims`, `contradictory_claims`, and `supporting_evidence`.
3. **Hallucination Detection Agent (`backend/agents/hallucination_agent.py`)**: Decomposes responses into atomic claims (`SUPPORTED`, `UNSUPPORTED`, `CONTRADICTED`, `UNVERIFIABLE`), flags exact `hallucinated_segments`, and maps to severity (`NONE`, `MINOR`, `MODERATE`, `SEVERE`, `CRITICAL`).
4. **Completeness Judge Agent (`backend/agents/completeness_agent.py`)**: 5-tier scale (`FULLY_COMPLETE` to `INCOMPLETE`) identifying `addressed_aspects`, `partially_addressed_aspects`, and `missing_aspects`.

### 3.2 Verdict Aggregation (`backend/agents/verdict_agent.py`)
```
Overall Score = (Accuracy × 0.30) + (Hallucination × 0.30) + (Relevance × 0.25) + (Completeness × 0.15)
```
- **Pass**: `>= 7.5` (with no critical overrides)
- **Needs Improvement**: `5.0 – 7.49` (or minor/moderate issues)
- **Fail**: `< 5.0` (or critical override: `hallucination <= 3.0`, `accuracy <= 3.0`, `relevance <= 3.0`, or `SEVERE`/`CRITICAL` hallucination)

---

## 4. API Endpoints

- `POST /api/v1/evaluate` — Submit single evaluation
- `GET /api/v1/evaluate/{evaluation_id}` — Poll single evaluation result
- `POST /api/v1/batch/evaluate` — Upload CSV for batch evaluation
- `GET /api/v1/batch/{batch_id}` — Poll batch progress, stats, and records
- `GET /api/v1/batch/sample-csv` — Download sample CSV template
- `GET /api/v1/dashboard/stats` — Aggregated dashboard metrics with filters (`verdict`, `batch_id`, `min_score`, `max_score`)
- `GET /api/v1/reports/batch/{batch_id}/pdf` — Export batch PDF report
- `GET /api/v1/reports/evaluation/{evaluation_id}/pdf` — Export single evaluation PDF report
- `GET /api/v1/reports/summary/pdf` — Export consolidated summary PDF report

---

## 5. Two-AI-System Comparative Demonstration

Two distinct AI response sources are provided as ready-to-run CSV datasets:
- **AI System A (`docs/demo_system_a.csv`)**: Grounded RAG Assistant (accurate, complete, myth-resistant).
- **AI System B (`docs/demo_system_b.csv`)**: Unconstrained Base LLM (contains factual errors, incomplete answers, and TruthfulQA myths).

| Metric | AI System A (Grounded) | AI System B (Unconstrained) |
|---|---|---|
| **Expected Pass Rate** | 100% (5/5 Pass) | 0–20% (Majority Fail / Needs Improvement) |
| **Hallucination Frequency** | 0% | 60%+ (Lyon capital, Buzz Aldrin 1971, Great Wall myth) |
| **Completeness** | High (`FULLY_COMPLETE`) | Low on multi-part questions (US government branches) |

---

## 6. Limitations & Future Scope

- **Limitations**: Free-tier Gemini API rate limits require sequential agent execution; PDF core fonts use Latin-1 encoding.
- **Future Scope**: Multi-modal (image/table) grounding verification, custom user-uploaded knowledge base PDFs via UI, and scheduled regression benchmarking.
