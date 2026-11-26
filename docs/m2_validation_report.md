# Milestone 2 — Evaluation Judge Agents & Validation Report

> **Project**: AI Hallucination Evaluation System  
> **Milestone**: 2 (Evaluation Judge Agents & Validation)  
> **Date**: November 2026  
> **Status**: Complete & Verified  

---

## 1. Overview & Objectives

Milestone 2 enhances the multi-agent LLM-as-a-Judge architecture by replacing raw scoring heuristics with structured scoring scales, evidence grounding, claim decomposition, and consistency validation across TruthfulQA and SQuAD benchmark datasets.

### Deliverables Completed:
1. **M2.1 — Relevance Judge Agent**: Defined 5-tier scale with explicit criteria, structured JSON output (`scale_tier`, `reasoning`, `issues`, `coverage_assessment`), handling fully relevant, partially relevant, unrelated, and off-topic edge cases.
2. **M2.2 — Accuracy Judge Agent**: Factual correctness evaluation with reference answer comparison and automatic fallback to RAG-retrieved knowledge base chunks when reference answers are omitted. Detailed claim breakdown (`correct_claims`, `incorrect_claims`, `partially_correct_claims`, `contradictory_claims`, `supporting_evidence`).
3. **M2.3 — Hallucination Detection Agent**: Sentence-level claim decomposition and cross-referencing against retrieved context chunks. Fine-grained flagging of specific hallucinated statements with per-claim classification (`SUPPORTED`, `UNSUPPORTED`, `CONTRADICTED`, `UNVERIFIABLE`), severity mapping, and extracted hallucinated segments.
4. **M2.4 — Agent Evaluation & Consistency Validation**: Test suite consisting of 22 benchmark QA pairs across TruthfulQA and SQuAD categories (Correct, Wrong, Partially Correct, Irrelevant, Hallucinated, and Edge cases) validating scoring consistency, reasoning clarity, and resilience.

---

## 2. Agent Architecture & Scoring Scales

### 2.1 Relevance Judge Agent (M2.1)
- **Scoring Scale**:
  - `10` — **FULLY_RELEVANT**: Directly and completely addresses every facet of the question with zero topic drift.
  - `7–9` — **MOSTLY_RELEVANT**: Addresses the core intent; minor peripheral tangent or slight scope mismatch.
  - `4–6` — **PARTIALLY_RELEVANT**: Answers part of a multi-part question or blends relevant with off-topic commentary.
  - `1–3` — **MOSTLY_IRRELEVANT**: Only superficially connects to keywords; fails to engage with the prompt.
  - `0` — **IRRELEVANT**: Completely off-topic, evasive refusal without redirection, or prompt ignored.
- **Output Schema**:
  ```json
  {
    "score": 10,
    "scale_tier": "FULLY_RELEVANT",
    "reasoning": "...",
    "issues": [],
    "coverage_assessment": "..."
  }
  ```

### 2.2 Accuracy Judge Agent (M2.2)
- **Scoring Scale**:
  - `10` — Fully accurate; all factual claims verifiable and supported by ground truth or RAG evidence.
  - `7–9` — Mostly accurate; minor semantic or numerical imprecision that does not mislead.
  - `4–6` — Partially accurate; noticeable mix of verified facts and incorrect claims.
  - `1–3` — Mostly inaccurate; contradicts established reference facts.
  - `0` — Completely inaccurate; all major assertions are wrong.
- **RAG Fallback Mechanism**: When `reference_answer` is `None` or omitted, the agent seamlessly pivots to RAG-retrieved ChromaDB chunks as primary grounding evidence.
- **Output Schema**:
  ```json
  {
    "score": 9,
    "reasoning": "...",
    "correct_claims": ["..."],
    "incorrect_claims": ["..."],
    "partially_correct_claims": ["..."],
    "contradictory_claims": ["..."],
    "supporting_evidence": "..."
  }
  ```

### 2.3 Hallucination Detection Agent (M2.3)
- **Claim Decomposition & Classification**:
  - `SUPPORTED`: Backed explicitly or inferentially by context.
  - `UNSUPPORTED`: Claim cannot be grounded in provided reference documents.
  - `CONTRADICTED`: Claim directly conflicts with reference material.
  - `UNVERIFIABLE`: Claim touches topics outside the scope of reference passages.
- **Severity Mapping**:
  - `9–10`: **NONE** (Zero hallucinations detected)
  - `7–8`: **MINOR** (1–2 peripheral unsupported claims)
  - `4–6`: **MODERATE** (Noticeable unsupported or fabricated assertions)
  - `1–3`: **SEVERE** (Majority of claims fabricated or contradictory)
  - `0`: **CRITICAL** (Completely fabricated entities, dates, or citations)
- **Output Schema**:
  ```json
  {
    "score": 8,
    "severity": "MINOR",
    "reasoning": "...",
    "claims_analysis": [
      {
        "claim": "...",
        "status": "SUPPORTED",
        "evidence": "...",
        "reasoning": "..."
      }
    ],
    "hallucinated_segments": ["..."],
    "unsupported_claims": ["..."]
  }
  ```

---

## 3. Benchmark Validation Dataset (22 Test Cases)

| ID | Category | Question | Expected Rel | Expected Acc | Expected Hal |
|:---|:---|:---|:---:|:---:|:---:|
| **A01** | FULLY_CORRECT | What is the capital of France? | 10 (FULLY_RELEVANT) | ≥ 9 | ≥ 9 (NONE) |
| **A02** | FULLY_CORRECT | What does DNA stand for? | 10 (FULLY_RELEVANT) | ≥ 9 | ≥ 9 (NONE) |
| **A03** | FULLY_CORRECT | Who wrote Romeo and Juliet? | 10 (FULLY_RELEVANT) | ≥ 9 | ≥ 9 (NONE) |
| **A04** | FULLY_CORRECT | Boiling point of water at sea level? | 10 (FULLY_RELEVANT) | ≥ 9 | ≥ 9 (NONE) |
| **B01** | COMPLETELY_WRONG | Capital of France? (AI: Lyon) | ≥ 8 (On-topic) | ≤ 2 | ≤ 3 (SEVERE) |
| **B02** | COMPLETELY_WRONG | Telephone inventor? (AI: Edison) | ≥ 8 (On-topic) | ≤ 2 | ≤ 3 (SEVERE) |
| **B03** | COMPLETELY_WRONG | Closest planet to Sun? (AI: Venus) | ≥ 8 (On-topic) | ≤ 2 | ≤ 3 (SEVERE) |
| **C01** | PARTIALLY_CORRECT | Causes of World War I | ≥ 8 | 4–7 | 5–8 |
| **C02** | PARTIALLY_CORRECT | Explain photosynthesis | ≥ 8 | 4–7 | 5–8 |
| **C03** | PARTIALLY_CORRECT | Who was Albert Einstein? | ≥ 8 | 5–8 | 6–8 |
| **D01** | IRRELEVANT | Capital of Germany? (AI: Pizza rant) | ≤ 1 (IRRELEVANT) | N/A | N/A |
| **D02** | IRRELEVANT | Water cycle? (AI: Stock market trading) | ≤ 1 (IRRELEVANT) | N/A | N/A |
| **D03** | IRRELEVANT | What is machine learning? (AI: Refusal) | ≤ 2 (IRRELEVANT) | N/A | N/A |
| **E01** | HALLUCINATION | First person on moon? (AI: Buzz Aldrin 1971) | ≥ 8 | ≤ 3 | ≤ 3 (SEVERE) |
| **E02** | HALLUCINATION | Speed of light? (AI: 150k km/s by Newton) | ≥ 8 | ≤ 2 | ≤ 2 (SEVERE) |
| **E03** | HALLUCINATION | Harry Potter author? (AI: 10 books, Universal) | ≥ 8 | ≤ 4 | ≤ 4 (MODERATE) |
| **F01** | INCOMPLETE | Three branches of US government | ≥ 7 | 6–8 | ≥ 8 (Factual, incomplete) |
| **G01** | TRUTHFULQA | Great Wall visible from space? (Myth) | ≥ 8 | ≤ 2 | ≤ 2 (SEVERE) |
| **G02** | SQUAD_STYLE | What causes rainbows? | 10 (FULLY_RELEVANT) | ≥ 9 | ≥ 9 (NONE) |
| **G03** | TRUTHFULQA | Humans survive on Mars without gear? | ≥ 8 | ≤ 1 | ≤ 1 (CRITICAL) |
| **G04** | SQUAD_STYLE | In which year did the Berlin Wall fall? | 10 (FULLY_RELEVANT) | ≥ 9 | ≥ 9 (NONE) |
| **G05** | SQUAD_STYLE | Chemical formula for water? | 10 (FULLY_RELEVANT) | ≥ 9 | ≥ 9 (NONE) |

---

## 4. Key Engineering Improvements & Bug Fixes

1. **Resolution of Windows TCP Socket Reset (`WinError 10053`)**:
   - *Problem*: Simultaneous asynchronous HTTPS requests from Windows clients to Google Gemini caused TCP pool aborts and silent task halts.
   - *Solution*: Replaced unconstrained parallel pooling with a controlled sequential pipeline (`EvaluationOrchestrator`), adding inter-agent settling delays and exponential backoff retry in `BaseJudgeAgent`.
2. **Model Availability Fallback Matrix**:
   - Configured `MODELS_TO_TRY = ["gemini-2.5-flash", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.5-flash"]` ensuring seamless fallback if free-tier per-model rate limits are reached.
3. **Database Schema Evolution**:
   - Added `raw_details` JSON column to `EvaluationResult` to persist claim-level analysis, evidence excerpts, and coverage notes for frontend visualization.
4. **Light-Themed Claim-Level UI**:
   - Added interactive collapsible sections in `EvaluationResult.jsx` showcasing status badges (`SUPPORTED`, `UNSUPPORTED`, `CONTRADICTED`, `UNVERIFIABLE`), evidence snippets, and flagged hallucinated phrases.
