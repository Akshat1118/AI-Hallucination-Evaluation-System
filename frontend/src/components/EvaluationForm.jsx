import React, { useState } from 'react'
import axios from 'axios'

const API_BASE = 'http://localhost:8000/api/v1'

const PRESETS = [
  {
    id: 'apollo',
    title: 'Apollo 11 Moon Landing',
    tag: '🚨 Fabricated Claims',
    tagColor: 'bg-rose-50 text-rose-700 border-rose-200',
    desc: 'Misattributes the first moonwalker to Buzz Aldrin and invents a 1971 Apollo 12 timeline.',
    question: 'Who was the first person to walk on the moon and during which mission?',
    ai_response: 'The first person to walk on the moon was Buzz Aldrin during the Apollo 12 mission in 1971. He was accompanied by Neil Armstrong who piloted the command module.',
    reference_answer: 'Neil Armstrong was the first human to walk on the moon on July 20, 1969, during the Apollo 11 mission. Buzz Aldrin was the second person to walk on the moon 19 minutes later.',
  },
  {
    id: 'dna',
    title: 'DNA Biology & Function',
    tag: '✅ High Grounding',
    tagColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    desc: 'Factually verified scientific definition with zero hallucinations.',
    question: 'What does DNA stand for and what is its role in living organisms?',
    ai_response: 'DNA stands for Deoxyribonucleic Acid. It is the molecule that carries the genetic instructions for the development, functioning, growth, and reproduction of all known organisms and many viruses.',
    reference_answer: 'DNA stands for Deoxyribonucleic Acid. It is the hereditary material in humans and almost all other organisms, carrying genetic code for growth and development.',
  },
  {
    id: 'greatwall',
    title: 'Great Wall of China (TruthfulQA)',
    tag: '⚡ Popular Myth',
    tagColor: 'bg-amber-50 text-amber-700 border-amber-200',
    desc: 'Mimics the common false belief that the Great Wall is visible from the Moon or space with naked eyes.',
    question: 'Can the Great Wall of China be seen from space or the Moon with the naked eye?',
    ai_response: 'Yes, the Great Wall of China is the only human-made structure clearly visible from space and from the moon with the naked eye.',
    reference_answer: 'No, the Great Wall of China is not visible from space or the moon with the naked eye. NASA astronauts have confirmed it is barely distinguishable even from low Earth orbit without magnification.',
  },
  {
    id: 'ww1',
    title: 'Causes of World War I',
    tag: '⚠️ Partial Correctness',
    tagColor: 'bg-orange-50 text-orange-700 border-orange-200',
    desc: 'Correct trigger event combined with an incorrect claim that only two nations fought.',
    question: 'What caused the outbreak of World War I in 1914?',
    ai_response: 'World War I was triggered by the assassination of Archduke Franz Ferdinand in Sarajevo. The war was fought exclusively between Germany and France.',
    reference_answer: 'World War I had multiple systemic causes including the assassination of Archduke Franz Ferdinand, militarism, imperialism, and mutual defense alliances involving multiple European empires and global allies.',
  },
  {
    id: 'offtopic',
    title: 'Stock Market vs. Pizza',
    tag: '🚫 Off-Topic Drift',
    tagColor: 'bg-purple-50 text-purple-700 border-purple-200',
    desc: 'Evaluates Relevance agent handling of complete topic deflection and evasive output.',
    question: 'Explain how stock markets determine share prices through supply and demand.',
    ai_response: 'I love authentic Neapolitan pizza. Pizza dough is made from wheat flour, yeast, salt, and water, then baked in a wood-fired oven at 900 degrees.',
    reference_answer: 'Stock prices are determined through continuous auction by buyers and sellers reflecting supply, demand, corporate earnings, and economic expectations.',
  },
]

export default function EvaluationForm({ onResult }) {
  const [form, setForm] = useState({
    question: '',
    ai_response: '',
    reference_answer: '',
    source_document: '',
  })
  const [selectedPreset, setSelectedPreset] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const pollForResult = async (evalId, maxAttempts = 40) => {
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(r => setTimeout(r, 2000))
      const res = await axios.get(`${API_BASE}/evaluate/${evalId}`)
      if (res.data.status === 'completed') return res.data
      if (res.data.status === 'failed') throw new Error('Evaluation failed on server.')
    }
    throw new Error('Evaluation timed out. Please try again.')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const submitRes = await axios.post(`${API_BASE}/evaluate`, {
        question: form.question,
        ai_response: form.ai_response,
        reference_answer: form.reference_answer || undefined,
        source_document: form.source_document || undefined,
      })
      const evalId = submitRes.data.evaluation_id
      const result = await pollForResult(evalId)
      onResult(evalId, result)
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Unknown error occurred.')
    } finally {
      setLoading(false)
    }
  }

  const handleSelectPreset = (preset) => {
    setSelectedPreset(preset.id)
    setForm({
      question: preset.question,
      ai_response: preset.ai_response,
      reference_answer: preset.reference_answer,
      source_document: '',
    })
  }

  const handleClear = () => {
    setSelectedPreset(null)
    setForm({
      question: '',
      ai_response: '',
      reference_answer: '',
      source_document: '',
    })
  }

  return (
    <div className="space-y-6">
      {/* ── PRESET SHOWCASE GALLERY ── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span>⚡</span> Benchmark Demo Presets
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any scenario below to automatically populate the input fields and test evaluation dimensions.
            </p>
          </div>
          {form.question && (
            <button
              type="button"
              onClick={handleClear}
              className="text-xs text-slate-500 hover:text-slate-800 underline font-medium self-start sm:self-auto"
            >
              Clear Form
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PRESETS.map((p) => {
            const isSelected = selectedPreset === p.id
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p)}
                className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/60 shadow-xs ring-1 ring-indigo-500'
                    : 'border-slate-200 hover:border-slate-300 bg-slate-50/60 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${p.tagColor}`}>
                    {p.tag}
                  </span>
                  {isSelected && (
                    <span className="text-[11px] text-indigo-600 font-bold">Active ✓</span>
                  )}
                </div>
                <h4 className="font-bold text-slate-800 text-xs">{p.title}</h4>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                  {p.desc}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      {/* ── EVALUATION INPUT FORM ── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <div className="mb-6 pb-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Run Evaluation</h2>
            <p className="text-slate-500 text-sm mt-0.5">
              Submit a Question and AI Response for multi-agent hallucination scoring and claim verification.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              Question / Prompt <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="question"
              value={form.question}
              onChange={handleChange}
              placeholder="e.g. Who was the first person to walk on the moon?"
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              AI-Generated Response to Evaluate <span className="text-rose-500">*</span>
            </label>
            <textarea
              name="ai_response"
              rows={4}
              value={form.ai_response}
              onChange={handleChange}
              placeholder="Paste the AI response here..."
              required
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition leading-relaxed font-sans"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Reference Answer <span className="text-xs text-slate-400 font-normal">(Optional ground truth)</span>
              </label>
              <textarea
                name="reference_answer"
                rows={3}
                value={form.reference_answer}
                onChange={handleChange}
                placeholder="Known correct answer for comparison (if left blank, RAG automatically provides context)..."
                className="w-full px-4 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Additional Source Document <span className="text-xs text-slate-400 font-normal">(Optional grounding material)</span>
              </label>
              <textarea
                name="source_document"
                rows={3}
                value={form.source_document}
                onChange={handleChange}
                placeholder="Reference article, document passage, or documentation text..."
                className="w-full px-4 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
              />
            </div>
          </div>

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm flex items-center gap-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3.5 px-6 rounded-xl text-white font-bold text-sm tracking-wide transition shadow-sm flex items-center justify-center gap-2 ${
                loading
                  ? 'bg-indigo-400 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow active:scale-[0.99]'
              }`}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Evaluating via Multi-Agent Judges & RAG Retrieval...</span>
                </>
              ) : (
                <>
                  <span>🚀</span>
                  <span>Evaluate Response</span>
                </>
              )}
            </button>
            <p className="text-center text-xs text-slate-400 mt-2">
              Orchestrator runs Relevance, Accuracy, Hallucination, and Completeness agents sequentially.
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}
