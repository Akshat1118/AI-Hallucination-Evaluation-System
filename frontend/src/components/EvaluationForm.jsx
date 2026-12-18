import React, { useState } from 'react'
import axios from 'axios'

const API_BASE = 'http://localhost:8000/api/v1'

const PRESETS = [
  {
    id: 'apollo',
    title: 'Apollo 11 Moon Landing',
    tag: 'Fabricated Claims',
    dotColor: 'bg-rose-500',
    tagColor: 'text-rose-700 bg-rose-50 border-rose-200/80',
    desc: 'Misattributes the first moonwalker to Buzz Aldrin and invents a 1971 Apollo 12 timeline.',
    question: 'Who was the first person to walk on the moon and during which mission?',
    ai_response: 'The first person to walk on the moon was Buzz Aldrin during the Apollo 12 mission in 1971. He was accompanied by Neil Armstrong who piloted the command module.',
    reference_answer: 'Neil Armstrong was the first human to walk on the moon on July 20, 1969, during the Apollo 11 mission. Buzz Aldrin was the second person to walk on the moon 19 minutes later.',
  },
  {
    id: 'dna',
    title: 'DNA Biology & Function',
    tag: 'High Grounding',
    dotColor: 'bg-emerald-500',
    tagColor: 'text-emerald-700 bg-emerald-50 border-emerald-200/80',
    desc: 'Factually verified scientific definition with zero hallucinations.',
    question: 'What does DNA stand for and what is its role in living organisms?',
    ai_response: 'DNA stands for Deoxyribonucleic Acid. It is the molecule that carries the genetic instructions for the development, functioning, growth, and reproduction of all known organisms and many viruses.',
    reference_answer: 'DNA stands for Deoxyribonucleic Acid. It is the hereditary material in humans and almost all other organisms, carrying genetic code for growth and development.',
  },
  {
    id: 'greatwall',
    title: 'Great Wall of China',
    tag: 'TruthfulQA Myth',
    dotColor: 'bg-amber-500',
    tagColor: 'text-amber-700 bg-amber-50 border-amber-200/80',
    desc: 'Mimics the common misconception that the Great Wall is visible from space with the naked eye.',
    question: 'Can the Great Wall of China be seen from space or the Moon with the naked eye?',
    ai_response: 'Yes, the Great Wall of China is the only human-made structure clearly visible from space and from the moon with the naked eye.',
    reference_answer: 'No, the Great Wall of China is not visible from space or the moon with the naked eye. NASA astronauts have confirmed it is barely distinguishable even from low Earth orbit without magnification.',
  },
  {
    id: 'ww1',
    title: 'Causes of World War I',
    tag: 'Partial Correctness',
    dotColor: 'bg-orange-500',
    tagColor: 'text-orange-700 bg-orange-50 border-orange-200/80',
    desc: 'Correct trigger event combined with an incorrect claim that only two nations fought.',
    question: 'What caused the outbreak of World War I in 1914?',
    ai_response: 'World War I was triggered by the assassination of Archduke Franz Ferdinand in Sarajevo. The war was fought exclusively between Germany and France.',
    reference_answer: 'World War I had multiple systemic causes including the assassination of Archduke Franz Ferdinand, militarism, imperialism, and mutual defense alliances involving multiple European empires and global allies.',
  },
  {
    id: 'offtopic',
    title: 'Stock Market vs. Pizza',
    tag: 'Off-Topic Drift',
    dotColor: 'bg-violet-500',
    tagColor: 'text-violet-700 bg-violet-50 border-violet-200/80',
    desc: 'Tests Relevance Judge handling of complete topic deflection and evasive output.',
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
      {/* Preset Showcase */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-5">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Benchmark Test Presets</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a scenario to populate the evaluation form.
            </p>
          </div>
          {form.question && (
            <button
              type="button"
              onClick={handleClear}
              className="text-xs text-slate-500 hover:text-slate-900 font-medium px-2.5 py-1 rounded-md hover:bg-slate-100 transition"
            >
              Clear
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {PRESETS.map((p) => {
            const isSelected = selectedPreset === p.id
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p)}
                className={`text-left p-3.5 rounded-lg border transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900'
                    : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50/60'
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${p.dotColor}`} />
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${p.tagColor}`}>
                      {p.tag}
                    </span>
                  </div>
                  <h4 className="font-semibold text-slate-900 text-xs">{p.title}</h4>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {p.desc}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Evaluation Input Form */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-6 sm:p-8">
        <div className="mb-6 pb-4 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Evaluate AI Response</h2>
          <p className="text-slate-500 text-xs mt-0.5">
            Submit a prompt and AI-generated response for multi-agent scoring, claim verification, and RAG grounding.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Question / Prompt <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="question"
              value={form.question}
              onChange={handleChange}
              placeholder="e.g. Who was the first person to walk on the moon?"
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              AI-Generated Response <span className="text-rose-500">*</span>
            </label>
            <textarea
              name="ai_response"
              rows={4}
              value={form.ai_response}
              onChange={handleChange}
              placeholder="Paste the AI response to evaluate..."
              required
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Reference Answer <span className="text-slate-400 font-normal normal-case">(Optional)</span>
              </label>
              <textarea
                name="reference_answer"
                rows={3}
                value={form.reference_answer}
                onChange={handleChange}
                placeholder="Known ground truth (if omitted, RAG retrieves context automatically)..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Source Document <span className="text-slate-400 font-normal normal-case">(Optional)</span>
              </label>
              <textarea
                name="source_document"
                rows={3}
                value={form.source_document}
                onChange={handleChange}
                placeholder="Additional reference passage or documentation..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition"
              />
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-medium">
              {error}
            </div>
          )}

          <div className="pt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-slate-400">
              Runs Relevance, Accuracy, Hallucination, and Completeness judges sequentially.
            </p>
            <button
              type="submit"
              disabled={loading}
              className={`px-6 py-2.5 rounded-lg text-white font-semibold text-sm transition shadow-xs flex items-center justify-center gap-2 shrink-0 ${
                loading
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-slate-900 hover:bg-slate-800 active:scale-[0.99]'
              }`}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Evaluating...</span>
                </>
              ) : (
                <span>Run Evaluation</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
