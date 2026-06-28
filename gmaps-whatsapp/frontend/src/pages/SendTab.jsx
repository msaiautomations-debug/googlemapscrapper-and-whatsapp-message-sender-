import React, { useState, useEffect, useRef } from 'react'
import { MessageSquare, Send, Loader, CheckCircle, XCircle, AlertTriangle } from 'lucide-react'
import { whatsappAPI, leadsAPI } from '../api'
import { io } from 'socket.io-client'

const S = {
  card: { background: '#0f0f1a', border: '1px solid #1e2035', borderRadius: 12, padding: 20, marginBottom: 16 },
  title: { fontSize: 15, fontWeight: 600, color: '#e2e8f0', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 },
  label: { fontSize: 12, color: '#94a3b8', marginBottom: 6, display: 'block' },
  input: { width: '100%', background: '#1a1a2e', border: '1px solid #2d3155', borderRadius: 8, padding: '10px 12px', color: '#e2e8f0', fontSize: 14, outline: 'none', marginBottom: 12 },
  textarea: { width: '100%', background: '#1a1a2e', border: '1px solid #2d3155', borderRadius: 8, padding: '10px 12px', color: '#e2e8f0', fontSize: 14, outline: 'none', resize: 'vertical', minHeight: 140, fontFamily: 'system-ui' },
  btn: (disabled, color = '#25d366') => ({
    background: disabled ? '#1a1a2e' : color, color: disabled ? '#4a5568' : (color === '#25d366' ? '#000' : '#fff'),
    border: 'none', borderRadius: 8, padding: '12px 20px', fontSize: 14, fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 8,
  }),
  var: { display: 'inline-block', background: '#0d3320', color: '#25d366', padding: '2px 8px', borderRadius: 4, fontSize: 12, cursor: 'pointer', margin: '2px' },
  logItem: (status) => ({
    display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', fontSize: 13,
    borderBottom: '1px solid #1a1a2e',
    color: status === 'sent' ? '#25d366' : status === 'failed' ? '#ef4444' : '#94a3b8',
  }),
  preview: { background: '#1a1a2e', borderRadius: 8, padding: 14, fontSize: 13, color: '#e2e8f0', whiteSpace: 'pre-wrap', lineHeight: 1.6, borderLeft: '3px solid #25d366' },
}

const DEFAULT_MSG = `Namaste {{name}}! 🙏

Main aapke {{category}} ke baare mein baat karna chahta tha. Humara MSalesCRM software aapki sales aur lead management mein help karta hai.

Free demo ke liye reply karein! 😊`

export default function SendTab({ config }) {
  const [message, setMessage] = useState(() => sessionStorage.getItem('draft_message') || DEFAULT_MSG)
  const [delayMs, setDelayMs] = useState(3000)
  const [sending, setSending] = useState(false)
  const [logs, setLogs] = useState([])
  const [doneStats, setDoneStats] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])
  const [selectedNames, setSelectedNames] = useState([])
  const [limitTo, setLimitTo] = useState('')
  const socketRef = useRef(null)
  const logsEndRef = useRef(null)

  useEffect(() => {
    // Get selected leads from LeadsTab
    const ids = JSON.parse(sessionStorage.getItem('send_lead_ids') || '[]')
    const names = JSON.parse(sessionStorage.getItem('send_leads_preview') || '[]')
    setSelectedIds(ids)
    setSelectedNames(names)

    const BASE = import.meta.env.VITE_BACKEND_URL || ''
    socketRef.current = io(BASE, { transports: ['websocket', 'polling'] })

    socketRef.current.on('whatsapp:progress', (d) => {
      setLogs(prev => [...prev.slice(-100), d])
      logsEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    })

    socketRef.current.on('whatsapp:done', (d) => {
      setDoneStats(d)
      setSending(false)
    })

    socketRef.current.on('whatsapp:error', (d) => {
      setLogs(prev => [...prev, { status: 'failed', leadName: 'System', error: d.message }])
      setSending(false)
    })

    return () => socketRef.current?.disconnect()
  }, [])

  useEffect(() => {
    sessionStorage.setItem('draft_message', message)
  }, [message])

  const insertVar = (v) => setMessage(prev => prev + v)

  const actualLeads = limitTo ? selectedIds.slice(0, parseInt(limitTo)) : selectedIds

  const handleSend = async () => {
    if (!config?.apiUrl || !config?.instanceName || !config?.apiKey) {
      alert('Pehle Settings mein Evolution API config karo!')
      return
    }
    if (!actualLeads.length) {
      alert('Koi leads select nahi hain! Pehle Leads tab mein select karo.')
      return
    }
    if (!confirm(`${actualLeads.length} logo ko message bhejein? Delay: ${delayMs / 1000}s per message`)) return

    setSending(true)
    setLogs([])
    setDoneStats(null)

    try {
      await whatsappAPI.sendBulk({
        apiUrl: config.apiUrl,
        instanceName: config.instanceName,
        apiKey: config.apiKey,
        leadIds: actualLeads,
        message,
        delayMs: parseInt(delayMs),
      })
    } catch (err) {
      alert('Error: ' + err.message)
      setSending(false)
    }
  }

  const previewMsg = message
    .replace(/\{\{name\}\}/gi, 'Ramesh Ji')
    .replace(/\{\{category\}\}/gi, 'gym')
    .replace(/\{\{city\}\}/gi, 'Indore')

  const hasConfig = config?.apiUrl && config?.instanceName && config?.apiKey

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      {/* Left - Compose */}
      <div>
        <div style={S.card}>
          <div style={S.title}><MessageSquare size={15} /> Message Compose</div>

          {/* Selected leads info */}
          <div style={{ background: '#1a1a2e', borderRadius: 8, padding: 12, marginBottom: 14 }}>
            {selectedIds.length > 0 ? (
              <div>
                <div style={{ fontSize: 13, color: '#25d366', fontWeight: 600 }}>{selectedIds.length} leads selected</div>
                <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                  {selectedNames.slice(0, 3).join(', ')}{selectedNames.length > 3 ? ` +${selectedNames.length - 3} more` : ''}
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 13, color: '#ef4444' }}>
                ⚠️ Koi leads select nahi hain. Leads tab mein jao aur select karo.
              </div>
            )}
          </div>

          {/* Limit control */}
          <div style={{ marginBottom: 14 }}>
            <label style={S.label}>Aaj kitno ko bhejein? (blank = sabko)</label>
            <input
              style={{ ...S.input, marginBottom: 0 }}
              type="number"
              placeholder={`Max ${selectedIds.length} (sabko)`}
              value={limitTo}
              onChange={e => setLimitTo(e.target.value)}
            />
            {limitTo && (
              <div style={{ fontSize: 12, color: '#f59e0b', marginTop: 4 }}>
                → Sirf {Math.min(parseInt(limitTo) || 0, selectedIds.length)} logo ko bheja jaega
              </div>
            )}
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={S.label}>Message Delay (spam se bachne ke liye)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {[2000, 3000, 5000, 8000].map(d => (
                <button key={d} onClick={() => setDelayMs(d)}
                  style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid', fontSize: 12, cursor: 'pointer', background: delayMs === d ? '#0d3320' : '#1a1a2e', borderColor: delayMs === d ? '#25d366' : '#2d3155', color: delayMs === d ? '#25d366' : '#94a3b8' }}>
                  {d / 1000}s
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: 8 }}>
            <label style={S.label}>Template Variables (click to insert)</label>
            <div style={{ marginBottom: 10 }}>
              {['{{name}}', '{{category}}', '{{city}}'].map(v => (
                <span key={v} style={S.var} onClick={() => insertVar(v)}>{v}</span>
              ))}
            </div>
            <textarea
              style={S.textarea}
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Apna WhatsApp message likho..."
            />
          </div>

          {!hasConfig && (
            <div style={{ background: '#2d1515', border: '1px solid #ef4444', borderRadius: 8, padding: 10, fontSize: 13, color: '#ef4444', marginBottom: 12 }}>
              ⚠️ Settings tab mein Evolution API configure karo pehle
            </div>
          )}

          <button style={S.btn(sending || !actualLeads.length || !hasConfig)} onClick={handleSend} disabled={sending || !actualLeads.length || !hasConfig}>
            {sending ? <Loader size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={15} />}
            {sending ? `Sending... (${logs.length}/${actualLeads.length})` : `Send to ${actualLeads.length} Leads`}
          </button>
        </div>

        {/* Done Stats */}
        {doneStats && (
          <div style={{ ...S.card, border: '1px solid #25d366' }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#25d366', marginBottom: 10 }}>✅ Sending Complete!</div>
            <div style={{ display: 'flex', gap: 20 }}>
              <div><div style={{ fontSize: 24, fontWeight: 700, color: '#25d366' }}>{doneStats.sent}</div><div style={{ fontSize: 12, color: '#64748b' }}>Sent</div></div>
              <div><div style={{ fontSize: 24, fontWeight: 700, color: '#ef4444' }}>{doneStats.failed}</div><div style={{ fontSize: 12, color: '#64748b' }}>Failed</div></div>
            </div>
          </div>
        )}
      </div>

      {/* Right - Preview + Live Log */}
      <div>
        <div style={S.card}>
          <div style={S.title}>Preview</div>
          <div style={S.preview}>{previewMsg}</div>
          <div style={{ fontSize: 11, color: '#4a5568', marginTop: 8 }}>
            Sample: Ramesh Ji, gym, Indore ke saath preview
          </div>
        </div>

        {/* Live Log */}
        {logs.length > 0 && (
          <div style={S.card}>
            <div style={S.title}>Live Send Log</div>
            <div style={{ maxHeight: 300, overflow: 'auto' }}>
              {logs.map((log, i) => (
                <div key={i} style={S.logItem(log.status)}>
                  {log.status === 'sent' ? <CheckCircle size={13} /> : <XCircle size={13} />}
                  <span>{log.leadName}</span>
                  <span style={{ fontSize: 12, color: '#4a5568' }}>{log.phone}</span>
                  {log.error && <span style={{ fontSize: 11, color: '#ef4444', marginLeft: 'auto' }}>{log.error}</span>}
                </div>
              ))}
              <div ref={logsEndRef} />
            </div>
          </div>
        )}
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
