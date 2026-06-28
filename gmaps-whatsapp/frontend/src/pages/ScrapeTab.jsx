import React, { useState, useEffect, useRef } from 'react'
import { Search, MapPin, Grid, Play, CheckCircle, AlertCircle, Loader } from 'lucide-react'
import { scrapeAPI } from '../api'
import { useSocket } from '../hooks/useSocket'
import { io } from 'socket.io-client'

const S = {
  card: { background: '#0f0f1a', border: '1px solid #1e2035', borderRadius: 12, padding: 20, marginBottom: 16 },
  title: { fontSize: 15, fontWeight: 600, color: '#e2e8f0', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 },
  row: { display: 'flex', gap: 12, marginBottom: 12 },
  col: { flex: 1 },
  label: { fontSize: 12, color: '#94a3b8', marginBottom: 6, display: 'block' },
  input: { width: '100%', background: '#1a1a2e', border: '1px solid #2d3155', borderRadius: 8, padding: '10px 12px', color: '#e2e8f0', fontSize: 14, outline: 'none' },
  modeBtn: (active) => ({
    flex: 1, padding: '10px 16px', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 500,
    border: active ? '1px solid #25d366' : '1px solid #2d3155',
    background: active ? '#0d3320' : '#1a1a2e', color: active ? '#25d366' : '#64748b',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  }),
  chip: (active) => ({
    padding: '5px 12px', borderRadius: 20, cursor: 'pointer', fontSize: 12,
    border: active ? '1px solid #25d366' : '1px solid #2d3155',
    background: active ? '#0d3320' : '#1a1a2e', color: active ? '#25d366' : '#94a3b8',
  }),
  btn: (disabled) => ({
    background: disabled ? '#1a1a2e' : '#25d366', color: disabled ? '#4a5568' : '#000',
    border: 'none', borderRadius: 8, padding: '12px 24px', fontSize: 14, fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 8,
  }),
  progressBox: { background: '#1a1a2e', border: '1px solid #2d3155', borderRadius: 8, padding: 16, marginTop: 16 },
  logLine: { fontSize: 12, color: '#94a3b8', padding: '3px 0', borderBottom: '1px solid #1e2035' },
}

const CATEGORY_EXPANSIONS = {
  gym: ['gym', 'fitness center', 'health club', 'crossfit', 'yoga studio', 'pilates', 'zumba'],
  restaurant: ['restaurant', 'dhaba', 'cafe', 'fast food', 'biryani place', 'pizza', 'burger'],
  salon: ['salon', 'beauty parlor', 'hair salon', 'spa', 'barbershop'],
  hospital: ['hospital', 'clinic', 'nursing home', 'diagnostic center'],
  hotel: ['hotel', 'lodge', 'guest house', 'resort'],
  school: ['school', 'college', 'coaching center', 'academy'],
}

export default function ScrapeTab() {
  const [mode, setMode] = useState('city') // city | area
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('')
  const [area, setArea] = useState('')
  const [maxResults, setMaxResults] = useState(100)
  const [expandedCats, setExpandedCats] = useState([])
  const [catSuggestions, setCatSuggestions] = useState([])
  const [loading, setLoading] = useState(false)
  const [jobId, setJobId] = useState(null)
  const [logs, setLogs] = useState([])
  const [progress, setProgress] = useState(null)
  const [status, setStatus] = useState(null)
  const socketRef = useRef(null)
  const logsEndRef = useRef(null)

  useEffect(() => {
    const BASE = import.meta.env.VITE_BACKEND_URL || ''
    socketRef.current = io(BASE, { transports: ['websocket', 'polling'] })

    socketRef.current.on('scrape:status', (d) => {
      addLog(d.message, 'info')
      setStatus(d.status)
    })
    socketRef.current.on('scrape:progress', (d) => {
      setProgress(d)
      addLog(d.message, 'progress')
    })
    socketRef.current.on('scrape:done', (d) => {
      addLog(`✅ Done! ${d.saved} leads saved`, 'success')
      setStatus('done')
      setLoading(false)
    })
    socketRef.current.on('scrape:error', (d) => {
      addLog(`❌ Error: ${d.message}`, 'error')
      setStatus('failed')
      setLoading(false)
    })

    return () => socketRef.current?.disconnect()
  }, [])

  const addLog = (msg, type = 'info') => {
    setLogs(prev => [...prev.slice(-50), { msg, type, time: new Date().toLocaleTimeString() }])
    setTimeout(() => logsEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
  }

  // Category suggestions on query change
  useEffect(() => {
    if (!query) { setCatSuggestions([]); return }
    const lower = query.toLowerCase()
    for (const [key, vals] of Object.entries(CATEGORY_EXPANSIONS)) {
      if (lower.includes(key)) { setCatSuggestions(vals); return }
    }
    setCatSuggestions([])
    setExpandedCats([])
  }, [query])

  const toggleCat = (cat) => {
    setExpandedCats(prev => prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat])
  }

  const handleStart = async () => {
    if (!query || !city) return
    setLoading(true)
    setLogs([])
    setStatus('starting')
    setProgress(null)

    // Run multiple queries if expanded categories selected
    const queriesToRun = expandedCats.length > 0 ? expandedCats : [query]

    for (const q of queriesToRun) {
      try {
        const res = await scrapeAPI.start({
          query: q,
          city: city.trim(),
          area: mode === 'area' ? area.trim() : null,
          maxResults: parseInt(maxResults),
        })
        setJobId(res.data.jobId)
        addLog(`Job started: ${q}`, 'info')
      } catch (err) {
        addLog(`Failed to start: ${err.message}`, 'error')
      }
    }
  }

  const getStatusColor = () => {
    if (status === 'done') return '#25d366'
    if (status === 'failed') return '#ef4444'
    return '#f59e0b'
  }

  return (
    <div>
      <div style={S.card}>
        <div style={S.title}><Search size={16} /> Scrape Configuration</div>

        {/* Mode Toggle */}
        <div style={{ marginBottom: 16 }}>
          <span style={S.label}>Scrape Mode</span>
          <div style={{ display: 'flex', gap: 10 }}>
            <button style={S.modeBtn(mode === 'city')} onClick={() => setMode('city')}>
              <Grid size={14} /> Puri City
            </button>
            <button style={S.modeBtn(mode === 'area')} onClick={() => setMode('area')}>
              <MapPin size={14} /> Specific Area
            </button>
          </div>
        </div>

        <div style={S.row}>
          <div style={S.col}>
            <label style={S.label}>Category / Business Type</label>
            <input
              style={S.input}
              placeholder="e.g. gym, restaurant, salon..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
          <div style={S.col}>
            <label style={S.label}>City</label>
            <input
              style={S.input}
              placeholder="e.g. Indore, Mumbai, Delhi"
              value={city}
              onChange={e => setCity(e.target.value)}
            />
          </div>
        </div>

        {mode === 'area' && (
          <div style={{ marginBottom: 12 }}>
            <label style={S.label}>Area / Locality</label>
            <input
              style={S.input}
              placeholder="e.g. Vijay Nagar, Banjara Hills, Andheri West"
              value={area}
              onChange={e => setArea(e.target.value)}
            />
          </div>
        )}

        <div style={{ marginBottom: 16 }}>
          <label style={S.label}>Max Results: {maxResults}</label>
          <input
            type="range" min={20} max={300} step={10}
            value={maxResults} onChange={e => setMaxResults(e.target.value)}
            style={{ width: '100%', accentColor: '#25d366' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#4a5568', marginTop: 4 }}>
            <span>20</span><span>100</span><span>200</span><span>300</span>
          </div>
        </div>

        {/* Category Expansion */}
        {catSuggestions.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <label style={S.label}>Category Expansion — Select karo jinhein bhi scrape karna hai</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {catSuggestions.map(cat => (
                <button key={cat} style={S.chip(expandedCats.includes(cat))} onClick={() => toggleCat(cat)}>
                  {cat}
                </button>
              ))}
            </div>
            {expandedCats.length > 0 && (
              <div style={{ fontSize: 12, color: '#25d366', marginTop: 8 }}>
                ✓ {expandedCats.length} categories select ki hain — alag alag jobs chalenge
              </div>
            )}
          </div>
        )}

        <button
          style={S.btn(loading || !query || !city)}
          onClick={handleStart}
          disabled={loading || !query || !city}
        >
          {loading ? <Loader size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Play size={15} />}
          {loading ? 'Scraping...' : 'Start Scraping'}
        </button>
      </div>

      {/* Live Progress */}
      {logs.length > 0 && (
        <div style={S.card}>
          <div style={S.title}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: getStatusColor() }} />
            Live Progress
            {progress && (
              <span style={{ fontSize: 12, color: '#94a3b8', marginLeft: 'auto' }}>
                {progress.count} leads found
              </span>
            )}
          </div>

          {progress && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}>
                <span>{progress.message}</span>
                <span>{progress.count} / {progress.total}</span>
              </div>
              <div style={{ background: '#1a1a2e', borderRadius: 4, height: 6 }}>
                <div style={{
                  background: '#25d366', borderRadius: 4, height: 6,
                  width: `${Math.min((progress.count / progress.total) * 100, 100)}%`,
                  transition: 'width 0.3s',
                }} />
              </div>
            </div>
          )}

          <div style={{ maxHeight: 200, overflow: 'auto', fontFamily: 'monospace' }}>
            {logs.map((log, i) => (
              <div key={i} style={{
                ...S.logLine,
                color: log.type === 'error' ? '#ef4444' : log.type === 'success' ? '#25d366' : '#94a3b8'
              }}>
                <span style={{ color: '#4a5568', marginRight: 8 }}>{log.time}</span>
                {log.msg}
              </div>
            ))}
            <div ref={logsEndRef} />
          </div>

          {status === 'done' && (
            <div style={{ marginTop: 12, padding: '10px 14px', background: '#0d3320', borderRadius: 8, color: '#25d366', fontSize: 13, fontWeight: 500 }}>
              ✅ Scraping complete! Leads Tab mein jao aur dekho.
            </div>
          )}
        </div>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
