import React, { useState, useEffect } from 'react'
import axios from 'axios'
import EvaluationResult from './EvaluationResult'

const API_BASE = 'http://localhost:8000/api/v1'

const VERDICT_BADGES = {
  Pass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Needs Improvement': 'bg-amber-100 text-amber-800 border-amber-200',
  Fail: 'bg-rose-100 text-rose-800 border-rose-200',
}

export default function DashboardView() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState({
    verdict: '',
    batch_id: '',
    min_score: '',
    max_score: '',
  })
  const [selectedRecord, setSelectedRecord] = useState(null)

  const fetchStats = async (activeFilters = filters) => {
    setLoading(true)
    try {
      const params = {}
      if (activeFilters.verdict) params.verdict = activeFilters.verdict
      if (activeFilters.batch_id) params.batch_id = activeFilters.batch_id
      if (activeFilters.min_score !== '') params.min_score = activeFilters.min_score
      if (activeFilters.max_score !== '') params.max_score = activeFilters.max_score

      const res = await axios.get(`${API_BASE}/dashboard/stats`, { params })
      setData(res.data)
    } catch (err) {
      console.error('Failed to load dashboard stats:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStats()
  }, [])

  const handleFilterChange = (e) => {
    const next = { ...filters, [e.target.name]: e.target.value }
    setFilters(next)
    fetchStats(next)
  }

  const resetFilters = () => {
    const empty = { verdict: '', batch_id: '', min_score: '', max_score: '' }
    setFilters(empty)
    fetchStats(empty)
  }

  const avg = data?.avg_scores || {}
  const vc = data?.verdict_counts || {}
  const vp = data?.verdict_percentages || {}
  const hal = data?.hallucination_stats || {}
  const comp = data?.completeness_stats || {}

  return (
    <div className="space-y-6">
      {/* Header & Export */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Evaluation Scoring Dashboard</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Aggregated quality metrics, hallucination frequency, batch trends, and drill-down inspection.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchStats()}
            className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg transition"
          >
            ↻ Refresh
          </button>
          <a
            href={
              filters.batch_id
                ? `${API_BASE}/reports/batch/${filters.batch_id}/pdf`
                : `${API_BASE}/reports/summary/pdf`
            }
            target="_blank"
            rel="noreferrer"
            className="text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-xs transition"
          >
            ⬇ Export PDF Report
          </a>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Batch</label>
          <select
            name="batch_id"
            value={filters.batch_id}
            onChange={handleFilterChange}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
          >
            <option value="">All Evaluations</option>
            {data?.batches?.map((b) => (
              <option key={b.batch_id} value={b.batch_id}>
                {b.filename} ({b.batch_id.slice(0, 6)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Verdict</label>
          <select
            name="verdict"
            value={filters.verdict}
            onChange={handleFilterChange}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
          >
            <option value="">All Verdicts</option>
            <option value="Pass">Pass</option>
            <option value="Needs Improvement">Needs Improvement</option>
            <option value="Fail">Fail</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Min Score</label>
          <input
            type="number"
            name="min_score"
            min="0"
            max="10"
            step="0.5"
            value={filters.min_score}
            onChange={handleFilterChange}
            placeholder="0.0"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Max Score</label>
          <input
            type="number"
            name="max_score"
            min="0"
            max="10"
            step="0.5"
            value={filters.max_score}
            onChange={handleFilterChange}
            placeholder="10.0"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs"
          />
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          Reset Filters
        </button>
      </div>

      {loading && !data ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          Loading dashboard metrics...
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
              <p className="text-[11px] font-bold text-slate-400 uppercase">Total Evaluated</p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">{data?.total_evaluated ?? 0}</p>
              <p className="text-xs text-slate-500 mt-1">Avg Overall: <strong>{avg.overall ?? 0}/10</strong></p>
            </div>
            <div className="bg-emerald-50 rounded-xl border border-emerald-200 shadow-sm p-4">
              <p className="text-[11px] font-bold text-emerald-700 uppercase">Pass</p>
              <p className="text-3xl font-extrabold text-emerald-800 mt-1">{vc.Pass ?? 0}</p>
              <p className="text-xs text-emerald-700 mt-1">{vp.Pass ?? 0}% of total</p>
            </div>
            <div className="bg-amber-50 rounded-xl border border-amber-200 shadow-sm p-4">
              <p className="text-[11px] font-bold text-amber-700 uppercase">Needs Improvement</p>
              <p className="text-3xl font-extrabold text-amber-800 mt-1">{vc['Needs Improvement'] ?? 0}</p>
              <p className="text-xs text-amber-700 mt-1">{vp['Needs Improvement'] ?? 0}% of total</p>
            </div>
            <div className="bg-rose-50 rounded-xl border border-rose-200 shadow-sm p-4">
              <p className="text-[11px] font-bold text-rose-700 uppercase">Fail / Hallucination Rate</p>
              <p className="text-3xl font-extrabold text-rose-800 mt-1">{vc.Fail ?? 0}</p>
              <p className="text-xs text-rose-700 mt-1">Hallucination: {hal.hallucination_rate_pct ?? 0}%</p>
            </div>
            <div className="bg-indigo-50 rounded-xl border border-indigo-200 shadow-sm p-4">
              <p className="text-[11px] font-bold text-indigo-700 uppercase">Incomplete Rate</p>
              <p className="text-3xl font-extrabold text-indigo-800 mt-1">{comp.omission_rate_pct ?? 0}%</p>
              <p className="text-xs text-indigo-700 mt-1">{comp.total_missing_aspects ?? 0} missing aspects</p>
            </div>
          </div>

          {/* Average Dimension Scores & Top Issues */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <h3 className="font-bold text-slate-900 text-base mb-4 pb-2 border-b border-slate-100">
                Average Dimension Scores
              </h3>
              <div className="space-y-4">
                {[
                  { label: 'Relevance (25%)', val: avg.relevance ?? 0, color: 'bg-indigo-500' },
                  { label: 'Accuracy (30%)', val: avg.accuracy ?? 0, color: 'bg-emerald-500' },
                  { label: 'Hallucination Freedom (30%)', val: avg.hallucination ?? 0, color: 'bg-teal-500' },
                  { label: 'Completeness (15%)', val: avg.completeness ?? 0, color: 'bg-amber-500' },
                ].map((d) => (
                  <div key={d.label}>
                    <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                      <span>{d.label}</span>
                      <span>{d.val.toFixed(2)} / 10</span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${d.color} rounded-full transition-all duration-500`}
                        style={{ width: `${Math.min(100, (d.val / 10) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <h3 className="font-bold text-slate-900 text-base mb-4 pb-2 border-b border-slate-100">
                Most Frequently Occurring Issues
              </h3>
              {data?.top_issues?.length > 0 ? (
                <div className="space-y-3">
                  {data.top_issues.map((item) => (
                    <div key={item.issue} className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <span className="text-xs font-semibold text-slate-800">{item.issue}</span>
                      <span className="text-xs font-bold bg-rose-100 text-rose-700 px-2.5 py-0.5 rounded-full">
                        {item.count} response(s)
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No recurring issues detected in the current selection.</p>
              )}
            </div>
          </div>

          {/* Batch Trends */}
          {data?.batch_trends?.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-base">Batch Evaluation Trends</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3.5">Batch File</th>
                      <th className="p-3.5 text-center">Evaluated</th>
                      <th className="p-3.5 text-center">Avg Score</th>
                      <th className="p-3.5 text-center">Pass Rate</th>
                      <th className="p-3.5 text-center">Hallucination Freq</th>
                      <th className="p-3.5 text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {data.batch_trends.map((b) => (
                      <tr key={b.batch_id} className="hover:bg-slate-50">
                        <td className="p-3.5 font-semibold text-slate-900">{b.filename}</td>
                        <td className="p-3.5 text-center">{b.evaluated_count}</td>
                        <td className="p-3.5 text-center font-bold">{b.avg_overall_score}/10</td>
                        <td className="p-3.5 text-center text-emerald-700 font-semibold">{b.pass_rate_pct}%</td>
                        <td className="p-3.5 text-center text-rose-700 font-semibold">{b.hallucination_frequency_pct}%</td>
                        <td className="p-3.5 text-right">
                          <a
                            href={`${API_BASE}/reports/batch/${b.batch_id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-indigo-600 hover:text-indigo-800 font-bold underline"
                          >
                            Export PDF
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Drill-down Records Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">Evaluated Responses ({data?.records?.length ?? 0})</h3>
              <span className="text-xs text-slate-400">Click Inspect to drill down into full agent reasoning</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3.5">Question</th>
                    <th className="p-3.5 text-center">Rel</th>
                    <th className="p-3.5 text-center">Acc</th>
                    <th className="p-3.5 text-center">Hal</th>
                    <th className="p-3.5 text-center">Comp</th>
                    <th className="p-3.5 text-center">Overall</th>
                    <th className="p-3.5">Verdict</th>
                    <th className="p-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {data?.records?.map((rec) => {
                    const vBadge = VERDICT_BADGES[rec.verdict] || 'bg-slate-100 text-slate-600 border-slate-200'
                    return (
                      <tr key={rec.evaluation_id} className="hover:bg-slate-50">
                        <td className="p-3.5 max-w-xs truncate font-medium text-slate-900" title={rec.question}>
                          {rec.question}
                        </td>
                        <td className="p-3.5 text-center">{rec.relevance_score ?? '—'}</td>
                        <td className="p-3.5 text-center">{rec.accuracy_score ?? '—'}</td>
                        <td className="p-3.5 text-center">{rec.hallucination_score ?? '—'}</td>
                        <td className="p-3.5 text-center">{rec.completeness_score ?? '—'}</td>
                        <td className="p-3.5 text-center font-bold">{rec.overall_score?.toFixed(1) ?? '—'}</td>
                        <td className="p-3.5">
                          <span className={`px-2 py-0.5 rounded-full border font-bold text-[11px] ${vBadge}`}>
                            {rec.verdict || 'N/A'}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedRecord(rec)}
                            className="text-indigo-600 hover:text-indigo-800 font-bold underline"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {selectedRecord && (
            <div className="bg-slate-50 border-2 border-indigo-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-indigo-100 pb-3">
                <h4 className="font-bold text-slate-900 text-base">{selectedRecord.question}</h4>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="text-xs font-bold bg-white border border-slate-300 px-3 py-1.5 rounded-lg hover:bg-slate-100"
                >
                  ✕ Close
                </button>
              </div>
              <EvaluationResult
                result={selectedRecord.result}
                evaluationId={selectedRecord.evaluation_id}
              />
            </div>
          )}
        </>
      )}
    </div>
  )
}
