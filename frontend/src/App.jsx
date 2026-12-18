import React, { useState } from 'react'
import EvaluationForm from './components/EvaluationForm'
import EvaluationResult from './components/EvaluationResult'
import ResearchDocumentation from './components/ResearchDocumentation'
import TechStackView from './components/TechStackView'
import BatchEvaluation from './components/BatchEvaluation'
import DashboardView from './components/DashboardView'

const TABS = [
  { id: 'evaluator', label: 'Live Evaluator' },
  { id: 'batch', label: 'Batch Evaluation' },
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'research', label: 'Rubrics & Research' },
  { id: 'techstack', label: 'Architecture' },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('evaluator')
  const [evaluationId, setEvaluationId] = useState(null)
  const [result, setResult] = useState(null)

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col font-sans antialiased">
      {/* Top Navigation Bar */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          {/* Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-slate-900 tracking-tight">
                  VeritasAI
                </h1>
                <span className="text-[10px] uppercase tracking-wider bg-indigo-50 border border-indigo-200/80 text-indigo-700 font-semibold px-2 py-0.5 rounded-md">
                  Hallucination Eval
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Multi-Agent LLM-as-a-Judge &amp; RAG Grounding Platform
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto">
            {TABS.map((tab) => {
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </nav>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl w-full mx-auto px-6 py-8 flex-1 space-y-8">
        {activeTab === 'evaluator' && (
          <div className="space-y-8">
            <EvaluationForm
              onResult={(id, res) => {
                setEvaluationId(id)
                setResult(res)
              }}
            />
            {result && (
              <EvaluationResult result={result} evaluationId={evaluationId} />
            )}
          </div>
        )}

        {activeTab === 'batch' && <BatchEvaluation />}
        {activeTab === 'dashboard' && <DashboardView />}
        {activeTab === 'research' && <ResearchDocumentation />}
        {activeTab === 'techstack' && <TechStackView />}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200/80 py-5 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-medium text-slate-700">
            AI Hallucination Evaluation System — Infosys Springboard
          </span>
          <span className="text-slate-400">
            FastAPI • Google Gemini • ChromaDB • Sentence Transformers • React
          </span>
        </div>
      </footer>
    </div>
  )
}
