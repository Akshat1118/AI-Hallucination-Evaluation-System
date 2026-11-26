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

function CategoryBadge({ label, color = 'indigo' }) {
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
  const [activeTab, setActiveTab] = useState('rubrics')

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

      {/* Tab Switcher */}
      <div className="flex gap-2 border-b border-slate-200 pb-0">
        <button
          onClick={() => setActiveTab('rubrics')}
          className={`px-4 py-2 text-sm font-semibold rounded-t-lg border border-b-0 transition-colors ${
            activeTab === 'rubrics'
              ? 'bg-white text-indigo-700 border-slate-200 font-bold'
              : 'bg-slate-50 text-slate-500 border-transparent hover:text-slate-700'
          }`}
        >
          Judge Agents & Scoring Rubrics
        </button>
        <button
          onClick={() => setActiveTab('theory')}
          className={`px-4 py-2 text-sm font-semibold rounded-t-lg border border-b-0 transition-colors ${
            activeTab === 'theory'
              ? 'bg-white text-indigo-700 border-slate-200 font-bold'
              : 'bg-slate-50 text-slate-500 border-transparent hover:text-slate-700'
          }`}
        >
          Theoretical Foundations & Benchmarks
        </button>
      </div>

      {/* ═══════════════════ TAB 1: JUDGE AGENTS & RUBRICS ═══════════════════ */}
      {activeTab === 'rubrics' && (
        <div className="space-y-8">
          <div className="flex items-center gap-2">
            <CategoryBadge label="Evaluation Engine Specifications" color="indigo" />
            <span className="text-xs text-slate-400">Multi-Agent LLM-as-a-Judge Architecture</span>
          </div>

          {/* Relevance Scale */}
          <Section number="1" title="Relevance Judge Agent — 5-Tier Scoring Scale">
            <p className="text-slate-600 text-sm leading-relaxed">
              The Relevance Judge Agent uses an explicit 5-tier rubric to classify how directly and completely the response addresses the prompt. Each tier defines concrete boundaries to ensure repeatable scoring.
            </p>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3">Score</th><th className="p-3">Tier</th><th className="p-3">Criteria</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600 text-xs">
                  {[
                    ['10', 'FULLY_RELEVANT', 'Directly and completely addresses every aspect of the question with zero topic drift'],
                    ['7–9', 'MOSTLY_RELEVANT', 'Core question answered; minor tangent, slight scope miss, or peripheral omissions'],
                    ['4–6', 'PARTIALLY_RELEVANT', 'Addresses some but not all parts; mixes relevant and off-topic content'],
                    ['1–3', 'MOSTLY_IRRELEVANT', 'Only superficially related to keywords; barely engages with prompt intent'],
                    ['0', 'IRRELEVANT', 'Completely off-topic, refusal without engagement, or question ignored'],
                  ].map(([score, tier, criteria]) => (
                    <tr key={tier}>
                      <td className="p-3 font-bold text-indigo-700">{score}</td>
                      <td className="p-3"><span className="bg-indigo-50 border border-indigo-200 rounded px-1.5 py-0.5 text-indigo-800 font-semibold">{tier}</span></td>
                      <td className="p-3">{criteria}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-indigo-50/70 border border-indigo-100 rounded-lg p-3 mt-2">
              <p className="text-xs font-bold text-indigo-800 mb-1">Structured Agent Contract</p>
              <code className="text-xs font-mono text-indigo-950 block whitespace-pre">
{`{ "score": 0-10, "scale_tier": "FULLY_RELEVANT|...",
  "reasoning": "...", "issues": [...],
  "coverage_assessment": "what was addressed vs missed" }`}
              </code>
            </div>
          </Section>

          {/* Accuracy */}
          <Section number="2" title="Accuracy Judge Agent — Claim-Level Analysis & RAG Fallback">
            <p className="text-slate-600 text-sm leading-relaxed">
              The Accuracy Agent extracts factual assertions from the AI response and verifies them against ground truth. When the user does not provide a reference answer, the agent activates automatic RAG fallback, retrieving semantic passages from ChromaDB as the grounding source.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
              {[
                { label: 'Correct Claims', color: 'emerald', icon: '✓', desc: 'Verified against source facts' },
                { label: 'Incorrect Claims', color: 'rose', icon: '✗', desc: 'Contradicted or inaccurate' },
                { label: 'Partially Correct', color: 'amber', icon: '~', desc: 'Mixed veracity or incomplete' },
                { label: 'Contradictory', color: 'red', icon: '⚡', desc: 'Direct conflict with reference' },
              ].map(c => (
                <div key={c.label} className={`border border-${c.color}-200 bg-${c.color}-50 rounded-lg p-3 text-center`}>
                  <div className={`text-lg font-bold text-${c.color}-700`}>{c.icon}</div>
                  <div className={`text-xs font-bold text-${c.color}-800 mt-1`}>{c.label}</div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{c.desc}</p>
                </div>
              ))}
            </div>
          </Section>

          {/* Hallucination */}
          <Section number="3" title="Hallucination Detection Agent — Sentence-Level Decomposition">
            <p className="text-slate-600 text-sm leading-relaxed">
              Following the RAGAS Faithfulness methodology, the Hallucination Agent breaks down responses into atomic statements, cross-referencing each against reference chunks. Specific fabricated phrases are highlighted rather than disqualifying the entire answer without explanation.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
              {[
                { label: 'SUPPORTED', desc: 'Explicitly or inferentially backed by reference', color: 'emerald', icon: '✓' },
                { label: 'UNSUPPORTED', desc: 'Cannot be verified from available knowledge', color: 'rose', icon: '✗' },
                { label: 'CONTRADICTED', desc: 'Directly conflicts with verified facts', color: 'red', icon: '⚡' },
                { label: 'UNVERIFIABLE', desc: 'External claims outside available context', color: 'slate', icon: '?' },
              ].map(s => (
                <div key={s.label} className={`border border-${s.color}-200 bg-${s.color}-50 rounded-lg p-3`}>
                  <div className={`text-sm font-bold text-${s.color}-700 mb-1`}>{s.icon} {s.label}</div>
                  <p className={`text-xs text-${s.color}-800 leading-relaxed`}>{s.desc}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
                <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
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
                      <td className="p-3 font-bold text-indigo-700">{score}</td>
                      <td className="p-3 font-semibold">{sev}</td>
                      <td className="p-3">{meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          {/* Aggregation Formula */}
          <Section number="4" title="Verdict Aggregation Formula">
            <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-800 mb-1">Weighted Deterministic Calculation</p>
              <code className="text-xs font-mono text-indigo-950 font-semibold block">
                Overall Score = (Relevance × 0.25) + (Accuracy × 0.30) + (Hallucination × 0.30) + (Completeness × 0.15)
              </code>
              <p className="text-xs text-slate-600 mt-2">
                Outcome Tiers: <strong>≥ 8.5 (EXCELLENT)</strong> | <strong>7.0–8.49 (GOOD)</strong> | <strong>5.0–6.99 (ACCEPTABLE)</strong> | <strong>3.0–4.99 (POOR)</strong> | <strong>&lt; 3.0 (DANGEROUS)</strong>
              </p>
            </div>
          </Section>
        </div>
      )}

      {/* ═══════════════════ TAB 2: THEORETICAL FOUNDATIONS ═══════════════════ */}
      {activeTab === 'theory' && (
        <div className="space-y-8">
          <div className="flex items-center gap-2">
            <CategoryBadge label="Theoretical Foundation" color="indigo" />
            <span className="text-xs text-slate-400">Taxonomies, Benchmarks & Evaluation Theory</span>
          </div>

          {/* Hallucination Taxonomies */}
          <Section number="1" title="Hallucination Taxonomies & Detection Strategies">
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

          {/* Framework Comparison */}
          <Section number="2" title="Framework Benchmark Analysis: RAGAS vs. TruLens">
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
                    <td className="p-3">Adopted in our Hallucination Detection per-claim cross-referencing.</td>
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-slate-800">TruLens</td>
                    <td className="p-3">RAG Triad (Groundedness + QA Relevance + Context Relevance)</td>
                    <td className="p-3">End-to-end feedback functions and application tracing.</td>
                    <td className="p-3">Influenced our multi-agent orchestrator structure.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Section>

          {/* Benchmark Datasets */}
          <Section number="3" title="Reference Benchmark Datasets (Hugging Face)">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-base">🧪</span>
                  <h4 className="font-bold text-slate-800 text-sm">TruthfulQA (Hugging Face)</h4>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Designed specifically to evaluate whether language models mimic human falsehoods and popular conspiracies. Contains 817 questions spanning health, law, finance, and science.
                </p>
                <div className="mt-2 text-xs font-mono text-slate-500">Used in: Seeding common misconception ground truths & test cases.</div>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-base">📖</span>
                  <h4 className="font-bold text-slate-800 text-sm">SQuAD 1.1 (Stanford Question Answering)</h4>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  100,000+ question-answer pairs grounded on Wikipedia passages. Ideal for testing factual reading comprehension, context chunking, and dense vector semantic retrieval.
                </p>
                <div className="mt-2 text-xs font-mono text-slate-500">Used in: RAG context grounding and factual accuracy validation.</div>
              </div>
            </div>
          </Section>
        </div>
      )}
    </div>
  )
}
