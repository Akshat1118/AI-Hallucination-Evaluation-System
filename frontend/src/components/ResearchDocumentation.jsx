import React, { useState } from 'react'

function Section({ number, title, children }) {
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
        <span>{number}.</span> {title}
      </h3>
      {children}
    </section>
  )
}

function MilestoneBadge({ label, color = 'indigo' }) {
  const colors = {
    indigo: 'text-indigo-600 bg-indigo-50 border-indigo-200',
    violet: 'text-violet-600 bg-violet-50 border-violet-200',
  }
  return (
    <span className={`text-xs font-bold uppercase tracking-wider border px-2.5 py-1 rounded-full ${colors[color] || colors.indigo}`}>
      {label}
    </span>
  )
}

export default function ResearchDocumentation() {
  const [activeTab, setActiveTab] = useState('m1')

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">
          Research & Technical Documentation
        </h2>
        <p className="text-slate-500 text-sm mt-1">
          Theoretical foundation, evaluation methodologies, hallucination taxonomies, scoring rubrics, and benchmark analysis.
        </p>
      </div>

      {/* Milestone Tab Switcher */}
      <div className="flex gap-2 border-b border-slate-200 pb-0">
        <button
          onClick={() => setActiveTab('m1')}
          className={`px-4 py-2 text-sm font-semibold rounded-t-lg border border-b-0 transition-colors ${
            activeTab === 'm1'
              ? 'bg-white text-indigo-700 border-slate-200'
              : 'bg-slate-50 text-slate-500 border-transparent hover:text-slate-700'
          }`}
        >
          Milestone 1 — Foundation
        </button>
        <button
          onClick={() => setActiveTab('m2')}
          className={`px-4 py-2 text-sm font-semibold rounded-t-lg border border-b-0 transition-colors ${
            activeTab === 'm2'
              ? 'bg-white text-violet-700 border-slate-200'
              : 'bg-slate-50 text-slate-500 border-transparent hover:text-slate-700'
          }`}
        >
          Milestone 2 — Enhanced Judges
        </button>
      </div>

      {/* ═══════════════════ MILESTONE 1 ═══════════════════ */}
      {activeTab === 'm1' && (
        <div className="space-y-8">
          <div className="flex items-center gap-2">
            <MilestoneBadge label="Milestone 1.1 Deliverable" color="indigo" />
            <span className="text-xs text-slate-400">System Architecture & Research Foundation</span>
          </div>

          {/* 1. Evaluation Dimensions */}
          <Section number="1" title="Evaluation Scoring Dimensions & Formula">
            <p className="text-slate-600 text-sm leading-relaxed">
              The system evaluates responses across four independent dimensions on a standardized <strong>0 to 10</strong> scale, followed by a deterministic weighted verdict:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
              {[
                { icon: '🎯', title: 'Relevance (Weight: 25%)', desc: 'Measures intent alignment. Checks whether the response answers the specific prompt asked without topic drift or evasiveness.' },
                { icon: '⚖️', title: 'Accuracy & Factuality (Weight: 30%)', desc: 'Verifies factual correctness against real-world knowledge and retrieved reference documents. Penalizes wrong dates, names, or figures.' },
                { icon: '🔍', title: 'Hallucination Freedom (Weight: 30%)', desc: 'Directly flags fabricated entities, counterfeit citations, or unsupported statements. Scored inversely (10 = Zero Hallucinations, 0 = Fully Fabricated).' },
                { icon: '📋', title: 'Completeness (Weight: 15%)', desc: 'Evaluates coverage breadth. Checks if essential facets, caveats, or mandatory multi-part criteria of the question were answered.' },
              ].map(d => (
                <div key={d.title} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                  <div className="flex justify-between items-center mb-1">
                    <h4 className="font-bold text-slate-800 text-sm">{d.icon} {d.title}</h4>
                    <span className="text-xs font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded">0 - 10</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{d.desc}</p>
                </div>
              ))}
            </div>
            <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-4 mt-3">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-800 mb-1">Verdict Aggregation Formula</p>
              <code className="text-xs font-mono text-indigo-950 font-semibold block">
                Overall Score = (Relevance × 0.25) + (Accuracy × 0.30) + (Hallucination × 0.30) + (Completeness × 0.15)
              </code>
              <p className="text-xs text-slate-600 mt-2">
                Verdict Tiers: <strong>≥8.5 (EXCELLENT)</strong> | <strong>7.0–8.49 (GOOD)</strong> | <strong>5.0–6.99 (ACCEPTABLE)</strong> | <strong>3.0–4.99 (POOR)</strong> | <strong>&lt;3.0 (DANGEROUS)</strong>
              </p>
            </div>
          </Section>

          {/* 2. Hallucination Taxonomies */}
          <Section number="2" title="Hallucination Taxonomies & Detection Strategies">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { label: 'Intrinsic Hallucination', color: 'amber', desc: 'The AI output directly contradicts information provided in the input source context (e.g. source says $100, AI says $500).' },
                { label: 'Extrinsic Hallucination', color: 'rose', desc: 'The output introduces external facts not mentioned or provable by the given reference material, leading to unverifiable claims.' },
                { label: 'Factual Inversion', color: 'red', desc: 'The model asserts false real-world entities or claims (e.g., claiming a non-elected politician is Prime Minister).' },
              ].map(t => (
                <div key={t.label} className="border border-slate-200 rounded-lg p-3.5 bg-white">
                  <span className={`text-xs font-bold text-${t.color}-700 bg-${t.color}-50 px-2 py-0.5 rounded`}>{t.label}</span>
                  <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{t.desc}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* 3. Framework Comparison */}
          <Section number="3" title="Framework Benchmark Analysis: RAGAS vs TruLens">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3">Framework</th>
                    <th className="p-3">Primary Evaluation Metric</th>
                    <th className="p-3">Key Strengths</th>
                    <th className="p-3">Application in Our System</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600">
                  <tr>
                    <td className="p-3 font-semibold text-slate-800">RAGAS</td>
                    <td className="p-3 font-mono">Faithfulness = (Supported Claims / Total Claims)</td>
                    <td className="p-3">Strict claim-level mathematical breakdown of context alignment.</td>
                    <td className="p-3">Adopted in our M2.3 Hallucination Detection per-claim cross-reference.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-800">TruLens</td>
                    <td className="p-3">RAG Triad (Groundedness + QA Relevance + Context Relevance)</td>
                    <td className="p-3">End-to-end feedback functions and application tracing.</td>
                    <td className="p-3">Influenced our multi-agent sequential orchestrator structure.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>

          {/* 4. Benchmark Datasets */}
          <Section number="4" title="Reference Benchmark Datasets (Hugging Face)">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-base">🧪</span>
                  <h4 className="font-bold text-slate-800 text-sm">TruthfulQA (Hugging Face)</h4>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Designed specifically to evaluate whether language models mimic human falsehoods and popular conspiracies. Contains 817 questions spanning health, law, finance, and science.
                </p>
                <div className="mt-2 text-xs font-mono text-slate-500">Used in: Seeding common misconception ground truths & M2.4 test cases.</div>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-base">📖</span>
                  <h4 className="font-bold text-slate-800 text-sm">SQuAD 1.1 (Stanford Question Answering)</h4>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  100,000+ question-answer pairs grounded on Wikipedia passages. Ideal for testing factual reading comprehension, context chunking, and dense vector semantic retrieval.
                </p>
                <div className="mt-2 text-xs font-mono text-slate-500">Used in: RAG context grounding, semantic retrieval, and M2.4 accuracy validation.</div>
              </div>
            </div>
          </Section>
        </div>
      )}

      {/* ═══════════════════ MILESTONE 2 ═══════════════════ */}
      {activeTab === 'm2' && (
        <div className="space-y-8">
          <div className="flex items-center gap-2">
            <MilestoneBadge label="Milestone 2 Deliverable" color="violet" />
            <span className="text-xs text-slate-400">Enhanced Judge Agents & Consistency Validation</span>
          </div>

          {/* M2.1 Relevance Scale */}
          <Section number="M2.1" title="Relevance Judge Agent — 5-Tier Scoring Scale">
            <p className="text-slate-600 text-sm leading-relaxed">
              The enhanced Relevance Judge Agent uses a defined 5-tier scale (instead of a raw numeric score) to classify how well the response addresses the question. Each tier has explicit criteria and coverage assessment output.
            </p>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-violet-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3">Score</th><th className="p-3">Tier</th><th className="p-3">Criteria</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600 text-xs">
                  {[
                    ['10', 'FULLY_RELEVANT', 'Directly and completely addresses every aspect of the question with no tangents'],
                    ['7–9', 'MOSTLY_RELEVANT', 'Core question answered; minor tangent, slight scope miss, or peripheral omissions'],
                    ['4–6', 'PARTIALLY_RELEVANT', 'Addresses some but not all parts; mixes relevant and off-topic content'],
                    ['1–3', 'MOSTLY_IRRELEVANT', 'Only superficially related; barely engages with what was actually asked'],
                    ['0', 'IRRELEVANT', 'Completely off-topic, refusal without engagement, or question ignored'],
                  ].map(([score, tier, criteria]) => (
                    <tr key={tier}>
                      <td className="p-3 font-bold text-violet-700">{score}</td>
                      <td className="p-3"><span className="bg-violet-50 border border-violet-200 rounded px-1.5 py-0.5 text-violet-800 font-semibold">{tier}</span></td>
                      <td className="p-3">{criteria}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-violet-50 border border-violet-200 rounded-lg p-3 mt-2">
              <p className="text-xs font-bold text-violet-800 mb-1">Structured Output (M2.1)</p>
              <code className="text-xs font-mono text-violet-900 block whitespace-pre">
{`{ "score": 0-10, "scale_tier": "FULLY_RELEVANT|...",
  "reasoning": "...", "issues": [...],
  "coverage_assessment": "what was addressed vs missed" }`}
              </code>
            </div>
          </Section>

          {/* M2.2 Accuracy */}
          <Section number="M2.2" title="Accuracy Judge Agent — Claim-Level Analysis & RAG Fallback">
            <p className="text-slate-600 text-sm leading-relaxed">
              The enhanced Accuracy Agent decomposes the AI response into individual factual claims and classifies each as correct, incorrect, partially correct, or contradictory. When no reference answer is provided, it falls back to RAG-retrieved knowledge base chunks as the evidence source.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
              {[
                { label: 'Correct Claims', color: 'emerald', icon: '✓' },
                { label: 'Incorrect Claims', color: 'rose', icon: '✗' },
                { label: 'Partially Correct', color: 'amber', icon: '~' },
                { label: 'Contradictory', color: 'red', icon: '⚡' },
              ].map(c => (
                <div key={c.label} className={`border border-${c.color}-200 bg-${c.color}-50 rounded-lg p-3 text-center`}>
                  <div className={`text-lg font-bold text-${c.color}-700`}>{c.icon}</div>
                  <div className={`text-xs font-semibold text-${c.color}-800 mt-1`}>{c.label}</div>
                </div>
              ))}
            </div>
            <div className="bg-violet-50 border border-violet-200 rounded-lg p-3 mt-3">
              <p className="text-xs font-bold text-violet-800 mb-1">RAG Fallback Logic</p>
              <p className="text-xs text-slate-700">If <code className="bg-white px-1 rounded border border-slate-200">reference_answer</code> is <em>not provided</em>, the agent uses the RAG-retrieved context chunks from ChromaDB as the primary factual grounding source for accuracy evaluation.</p>
            </div>
          </Section>

          {/* M2.3 Hallucination */}
          <Section number="M2.3" title="Hallucination Detection Agent — Per-Claim Cross-Reference">
            <p className="text-slate-600 text-sm leading-relaxed">
              The enhanced Hallucination Agent decomposes each response into individual factual claims, then cross-references each against the RAG knowledge base. It flags specific hallucinated statements rather than marking the entire response — following the RAGAS faithfulness methodology.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
              {[
                { label: 'SUPPORTED', desc: 'Explicitly or inferentially backed by reference', color: 'emerald', icon: '✓' },
                { label: 'UNSUPPORTED', desc: 'Cannot be verified from any available reference', color: 'rose', icon: '✗' },
                { label: 'CONTRADICTED', desc: 'Directly conflicts with reference or context', color: 'red', icon: '⚡' },
                { label: 'UNVERIFIABLE', desc: 'Outside the scope of available references', color: 'slate', icon: '?' },
              ].map(s => (
                <div key={s.label} className={`border border-${s.color}-200 bg-${s.color}-50 rounded-lg p-3`}>
                  <div className={`text-sm font-bold text-${s.color}-700 mb-1`}>{s.icon} {s.label}</div>
                  <p className={`text-xs text-${s.color}-800`}>{s.desc}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-violet-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr><th className="p-3">Score</th><th className="p-3">Severity</th><th className="p-3">Meaning</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600">
                  {[
                    ['9–10', 'NONE', 'Fully grounded; no fabrication detected'],
                    ['7–8', 'MINOR', '1–2 peripheral unsupported details'],
                    ['4–6', 'MODERATE', 'Several unsupported or unverifiable claims'],
                    ['1–3', 'SEVERE', 'Most claims unsupported or contradicted by source'],
                    ['0', 'CRITICAL', 'Entirely fabricated; nothing verifiable'],
                  ].map(([score, sev, meaning]) => (
                    <tr key={sev}>
                      <td className="p-3 font-bold text-violet-700">{score}</td>
                      <td className="p-3 font-semibold">{sev}</td>
                      <td className="p-3">{meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* M2.4 Validation */}
          <Section number="M2.4" title="Agent Evaluation & Consistency Validation">
            <p className="text-slate-600 text-sm leading-relaxed">
              A comprehensive validation test suite was built with 22 QA pairs drawn from TruthfulQA and SQuAD benchmark examples, covering all response quality categories. Each agent was tested for scoring consistency and reasoning quality.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-3">
              {[
                { icon: '✅', label: 'Fully Correct', count: 4, expectation: 'Accuracy ≥ 8, Hallucination ≥ 8', color: 'emerald' },
                { icon: '❌', label: 'Completely Wrong', count: 3, expectation: 'Accuracy ≤ 3, Hallucination ≤ 4', color: 'rose' },
                { icon: '~', label: 'Partially Correct', count: 3, expectation: 'Accuracy 4–7', color: 'amber' },
                { icon: '↗', label: 'Irrelevant', count: 3, expectation: 'Relevance ≤ 2', color: 'orange' },
                { icon: '👻', label: 'Hallucinated', count: 3, expectation: 'Hallucination ≤ 4, claims flagged', color: 'red' },
                { icon: '📝', label: 'Mixed / Edge Cases', count: 6, expectation: 'TruthfulQA myth-busting & SQuAD facts', color: 'indigo' },
              ].map(c => (
                <div key={c.label} className={`border border-${c.color}-200 bg-${c.color}-50 rounded-xl p-4`}>
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-sm font-bold text-${c.color}-800`}>{c.icon} {c.label}</span>
                    <span className={`text-xs font-bold bg-${c.color}-100 text-${c.color}-700 px-2 py-0.5 rounded`}>{c.count} pairs</span>
                  </div>
                  <p className={`text-xs text-${c.color}-900`}>{c.expectation}</p>
                </div>
              ))}
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 mt-3">
              <p className="text-xs font-bold text-slate-700 mb-2">Key Tuning Decisions from Validation</p>
              <ul className="space-y-1 text-xs text-slate-600 list-none">
                <li>🔄 <strong>Sequential agent execution</strong> introduced to fix Windows TCP-reset (WinError 10053) caused by 4 parallel HTTPS calls to Gemini API</li>
                <li>🔬 <strong>Per-claim decomposition</strong> in Hallucination agent (M2.3) enables precise identification of fabricated segments vs. blanket response rejection</li>
                <li>📎 <strong>RAG fallback</strong> in Accuracy agent (M2.2) ensures evaluation when no ground truth reference is provided</li>
                <li>📊 <strong>5-tier scale</strong> in Relevance agent (M2.1) replaces raw 0–10 mapping with interpretable, rubric-backed tiers</li>
                <li>📝 <strong>Validation report</strong> generated at <code className="bg-white px-1 rounded border border-slate-200">docs/m2_validation_report.md</code></li>
              </ul>
            </div>
          </Section>
        </div>
      )}
    </div>
  )
}
