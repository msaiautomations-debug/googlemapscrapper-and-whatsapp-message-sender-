import React, { useState } from 'react'
import { Settings, CheckCircle, XCircle, Loader, Wifi } from 'lucide-react'
import { whatsappAPI } from '../api'

const S = {
  card: { background: '#0f0f1a', border: '1px solid #1e2035', borderRadius: 12, padding: 20, marginBottom: 16 },
  title: { fontSize: 15, fontWeight: 600, color: '#e2e8f0', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 },
  label: { fontSize: 12, color: '#94a3b8', marginBottom: 6, display: 'block' },
  input: { width: '100%', background: '#1a1a2e', border: '1px solid #2d3155', borderRadius: 8, padding: '10px 12px', color: '#e2e8f0', fontSize: 14, outline: 'none', marginBottom: 14, fontFamily: 'monospace' },
  hint: { fontSize: 11, color: '#4a5568', marginTop: -10, marginBottom: 14 },
  btn: (color = '#25d366') => ({
    background: color, color: color === '#25d366' ? '#000' : '#fff',
    border: 'none', borderRadius: 8, padding: '11px 20px', fontSize: 14, fontWeight: 600,
    cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, marginRight: 10,
  }),
  status: (ok) => ({
    display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px',
    background: ok ? '#0d3320' : '#2d1515', borderRadius: 8, border: '1px solid',
    borderColor: ok ? '#25d366' : '#ef4444', color: ok ? '#25d366' : '#ef4444', fontSize: 13, marginTop: 14,
  }),
}

export default function SettingsTab({ config, updateConfig }) {
  const [form, setForm] = useState({
    apiUrl: config.apiUrl || 'https://evolution-api-y7mo.onrender.com',
    instanceName: config.instanceName || '',
    apiKey: config.apiKey || '',
  })
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)

  const handleSave = () => {
    updateConfig(form)
    alert('Config save ho gaya! ✅')
  }

  const handleTest = async () => {
    if (!form.apiUrl || !form.instanceName || !form.apiKey) {
      alert('Pehle sab fields fill karo')
      return
    }
    setTesting(true)
    setTestResult(null)
    try {
      const res = await whatsappAPI.checkStatus({
        apiUrl: form.apiUrl,
        instanceName: form.instanceName,
        apiKey: form.apiKey,
      })
      setTestResult({ ok: true, data: res })
    } catch (err) {
      setTestResult({ ok: false, error: err.response?.data?.message || err.message })
    } finally {
      setTesting(false)
    }
  }

  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))

  return (
    <div style={{ maxWidth: 600 }}>
      <div style={S.card}>
        <div style={S.title}><Settings size={15} /> Evolution API Configuration</div>

        <label style={S.label}>Evolution API URL</label>
        <input style={S.input} value={form.apiUrl} onChange={set('apiUrl')} placeholder="https://your-evolution.onrender.com" />
        <div style={S.hint}>Render deploy URL — trailing slash mat dena</div>

        <label style={S.label}>Instance Name</label>
        <input style={S.input} value={form.instanceName} onChange={set('instanceName')} placeholder="mygym-whatsapp" />
        <div style={S.hint}>Evolution API panel mein jo instance banaya hai uska naam</div>

        <label style={S.label}>API Key</label>
        <input style={S.input} type="password" value={form.apiKey} onChange={set('apiKey')} placeholder="your-evolution-api-key" />
        <div style={S.hint}>Evolution API ka global API key (env variable mein set kiya hoga)</div>

        <div style={{ display: 'flex', marginTop: 4 }}>
          <button style={S.btn()} onClick={handleSave}>Save Config</button>
          <button style={{ ...S.btn('#3b82f6'), marginRight: 0 }} onClick={handleTest} disabled={testing}>
            {testing ? <Loader size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Wifi size={14} />}
            Test Connection
          </button>
        </div>

        {testResult && (
          <div style={S.status(testResult.ok)}>
            {testResult.ok ? <CheckCircle size={16} /> : <XCircle size={16} />}
            {testResult.ok
              ? `Connected! State: ${testResult.data?.instance?.state || 'open'}`
              : `Failed: ${testResult.error}`
            }
          </div>
        )}
      </div>

      <div style={S.card}>
        <div style={S.title}>📋 Setup Guide</div>
        <div style={{ fontSize: 13, color: '#94a3b8', lineHeight: 1.8 }}>
          <div style={{ marginBottom: 8, color: '#e2e8f0', fontWeight: 600 }}>Quick Steps:</div>
          <div>1. Evolution API panel mein jao → Instance banao → QR scan karo</div>
          <div>2. Instance ka naam yahan paste karo</div>
          <div>3. Render env mein <code style={{ background: '#1a1a2e', padding: '1px 6px', borderRadius: 4, color: '#25d366' }}>AUTHENTICATION_API_KEY</code> jo dala hai wahi API Key hai</div>
          <div>4. Test Connection press karo — "open" state dikhni chahiye</div>
          <div style={{ marginTop: 12, padding: '10px 14px', background: '#1a1a2e', borderRadius: 8, color: '#f59e0b', fontSize: 12 }}>
            ⚠️ Render free tier pe Evolution API cold start leta hai. Agar connection fail ho to 1-2 min wait karo.
          </div>
        </div>
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
