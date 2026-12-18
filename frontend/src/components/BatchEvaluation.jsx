import React, { useState, useEffect } from 'react'
import axios from 'axios'
import EvaluationResult from './EvaluationResult'

const API_BASE = 'http://localhost:8000/api/v1'

const VERDICT_BADGES = {
  Pass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'Needs Improvement': 'bg-amber-100 text-amber-800 border-amber-200',
  Fail: 'bg-rose-100 text-rose-800 border-rose-200',
}

export default function BatchEvaluation() {
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const [batchData, setBatchData] = useState(null)
  const [selectedRecord, setSelectedRecord] = useState(null)

  useEffect(() => {
    if (!batchData || batchData.status === 'completed' || batchData.status === 'failed') return

    const timer = setInterval(async () => {
      try {
        const res = await axios.get(`${API_BASE}/batch/${batchData.batch_id}`)
        setBatchData(res.data)
      } catch (err) {
        console.error('Polling error:', err)
      }
    }, 2500)

    return () => clearInterval(timer)
  }, [batchData])

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file) return
    setError(null)
    setUploading(true)
    setSelectedRecord(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const res = await axios.post(`${API_BASE}/batch/evaluate`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const statusRes = await axios.get(`${API_BASE}/batch/${res.data.batch_id}`)
      setBatchData(statusRes.data)
    } catch (err) {
      const detail = err.response?.data?.detail
      if (detail && typeof detail === 'object') {
        setError(detail.message || 'CSV validation failed.')
      } else {
        setError(detail || err.message || 'Upload failed.')
      }
    } finally {
      setUploading(false)
    }
  }

  const stats = batchData?.aggregated_stats || {}
  const verdictCounts = stats.verdict_counts || {}
  const progressPct =
    batchData && batchData.valid_rows > 0
      ? Math.round((batchData.processed_rows / batchData.valid_rows) * 100)
      : 0

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Batch CSV Evaluation</h2>
            <p className="text-slate-500 text-sm mt-0.5">
              Upload a CSV file with <code className="bg-slate-100 px-1 rounded text-xs">question</code>,{' '}
              <code className="bg-slate-100 px-1 rounded text-xs">ai_response</code>, and optional{' '}
              <code className="bg-slate-100 px-1 rounded text-xs">reference_answer</code> /{' '}
              <code className="bg-slate-100 px-1 rounded text-xs">source_document</code> columns.
            </p>
          </div>
          <a
            href={`${API_BASE}/batch/sample-csv`}
            download="sample_batch_evaluation.csv"
            className="text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 px-3.5 py-2 rounded-lg transition self-start sm:self-auto"
          >
            ⬇ Download Sample CSV
          </a>
        </div>

        <form onSubmit={handleUpload} className="space-y-4">
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center bg-slate-50/50 hover:bg-slate-50 transition">
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setFile(e.target.files[0] || null)}
              className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer"
            />
            {file && (
              <p className="text-xs text-slate-600 mt-2 font-medium">
                Selected: <span className="font-bold text-slate-800">{file.name}</span> ({(file.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm flex items-center gap-2">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={!file || uploading}
            className={`w-full py-3 px-6 rounded-xl text-white font-bold text-sm transition shadow-sm flex items-center justify-center gap-2 ${
              !file || uploading
                ? 'bg-indigo-300 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {uploading ? 'Uploading & Validating...' : '🚀 Start Batch Evaluation'}
          </button>
        </form>
      </div>

      {/* Progress & Aggregated Stats */}
      {batchData && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Batch Progress: {batchData.filename}
                </h3>
                <p className="text-xs text-slate-500">
                  Processed {batchData.processed_rows} of {batchData.valid_rows} valid rows
                  {batchData.invalid_rows > 0 && ` (${batchData.invalid_rows} invalid skipped)`}
                </p>
              </div>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full border uppercase ${
                  batchData.status === 'completed'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                }`}
              >
                {batchData.status} ({progressPct}%)
              </span>
              {batchData.status === 'completed' && (
                <a
                  href={`${API_BASE}/reports/batch/${batchData.batch_id}/pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg shadow-xs transition"
                >
                  ⬇ Export PDF Report
                </a>
              )}
            </div>

            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200 mb-6">
              <div
                className="h-full bg-indigo-600 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Aggregated Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-center">
                <p className="text-[11px] font-semibold text-slate-500 uppercase">Avg Overall</p>
                <p className="text-2xl font-extrabold text-indigo-700 mt-0.5">
                  {stats.avg_overall_score ?? '0.0'}
                </p>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-center">
                <p className="text-[11px] font-semibold text-emerald-700 uppercase">Pass</p>
                <p className="text-2xl font-extrabold text-emerald-800 mt-0.5">
                  {verdictCounts.Pass ?? 0}
                </p>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-center">
                <p className="text-[11px] font-semibold text-amber-700 uppercase">Needs Improvement</p>
                <p className="text-2xl font-extrabold text-amber-800 mt-0.5">
                  {verdictCounts['Needs Improvement'] ?? 0}
                </p>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-center">
                <p className="text-[11px] font-semibold text-rose-700 uppercase">Fail</p>
                <p className="text-2xl font-extrabold text-rose-800 mt-0.5">
                  {verdictCounts.Fail ?? 0}
                </p>
              </div>
              <div className="bg-orange-50 border border-orange-200 rounded-xl p-3.5 text-center">
                <p className="text-[11px] font-semibold text-orange-700 uppercase">Hallucination Freq</p>
                <p className="text-2xl font-extrabold text-orange-800 mt-0.5">
                  {stats.hallucination_frequency_pct ?? 0}%
                </p>
              </div>
            </div>

            {batchData.validation_errors?.length > 0 && (
              <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-xs font-bold text-amber-800 mb-1">Skipped Invalid Rows:</p>
                <ul className="text-xs text-amber-900 space-y-0.5">
                  {batchData.validation_errors.map((err, i) => (
                    <li key={i}>Row {err.row}: {err.error}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Results Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-base">Individual Record Results</h3>
              <span className="text-xs text-slate-400">Click Inspect to view full agent reasoning & claims</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3.5">Row</th>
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
                  {batchData.records?.map((rec) => {
                    const res = rec.result
                    const sc = res?.scores || {}
                    const vBadge = VERDICT_BADGES[res?.verdict] || 'bg-slate-100 text-slate-600 border-slate-200'
                    return (
                      <tr key={rec.row_index} className="hover:bg-slate-50/80 transition">
                        <td className="p-3.5 font-mono text-slate-500">#{rec.row_index}</td>
                        <td className="p-3.5 max-w-xs truncate font-medium text-slate-900" title={rec.question}>
                          {rec.question}
                        </td>
                        <td className="p-3.5 text-center">{sc.relevance?.score ?? '—'}</td>
                        <td className="p-3.5 text-center">{sc.accuracy?.score ?? '—'}</td>
                        <td className="p-3.5 text-center">{sc.hallucination?.score ?? '—'}</td>
                        <td className="p-3.5 text-center">{sc.completeness?.score ?? '—'}</td>
                        <td className="p-3.5 text-center font-bold text-slate-900">
                          {res?.overall_score != null ? res.overall_score.toFixed(1) : '—'}
                        </td>
                        <td className="p-3.5">
                          {res?.verdict ? (
                            <span className={`px-2 py-0.5 rounded-full border font-bold text-[11px] ${vBadge}`}>
                              {res.verdict}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">{rec.status}</span>
                          )}
                        </td>
                        <td className="p-3.5 text-right">
                          {res ? (
                            <button
                              type="button"
                              onClick={() => setSelectedRecord(rec)}
                              className="text-indigo-600 hover:text-indigo-800 font-bold underline"
                            >
                              Inspect
                            </button>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed Inspector */}
          {selectedRecord && selectedRecord.result && (
            <div className="bg-slate-50 border-2 border-indigo-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-indigo-100 pb-3">
                <div>
                  <span className="text-xs font-bold text-indigo-600 uppercase">
                    Row #{selectedRecord.row_index} Detailed Inspection
                  </span>
                  <h4 className="font-bold text-slate-900 text-base mt-0.5">{selectedRecord.question}</h4>
                </div>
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
                evaluationId={selectedRecord.submission_id}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
