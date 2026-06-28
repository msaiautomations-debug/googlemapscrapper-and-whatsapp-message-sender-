import React, { useState, useEffect } from 'react'
import { Search, Users, MessageSquare, Settings, Wifi, WifiOff } from 'lucide-react'
import ScrapeTab from './pages/ScrapeTab'
import LeadsTab from './pages/LeadsTab'
import SendTab from './pages/SendTab'
import SettingsTab from './pages/SettingsTab'
import { useSocket } from './hooks/useSocket'

const TABS = [
  { id: 'scrape', label: 'Scrape', icon: Search },
  { id: 'leads', label: 'Leads', icon: Users },
  { id: 'send', label: 'Send WA', icon: MessageSquare },
  { id: 'settings', label: 'Settings', icon: Settings },
]

const S = {
  app: { minHeight: '100vh', background: '#0a0a0f', color: '#e2e8f0' },
  header: { background: '#0f0f1a', borderBottom: '1px solid #1e2035', padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  logo: { fontSize: 18, fontWeight: 700, color: '#25d366', letterSpacing: '-0.5px' },
  logoSub: { fontSize: 11, color: '#64748b', marginTop: 1 },
  badge: (ok) => ({ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: ok ? '#25d366' : '#ef4444' }),
  nav: { background: '#0f0f1a', borderBottom: '1px solid #1e2035', display: 'flex', padding: '0 12px' },
  tab: (active) => ({
    padding: '12px 20px', cursor: 'pointer', fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 7,
    color: active ? '#25d366' : '#64748b',
    borderBottom: active ? '2px solid #25d366' : '2px solid transparent',
    transition: 'all 0.15s',
  }),
  content: { padding: 20, maxWidth: 1200, margin: '0 auto' },
}

export default function App() {
  const [activeTab, setActiveTab] = useState('scrape')
  const [config, setConfig] = useState(() => {
    try { return JSON.parse(localStorage.getItem('wa_config') || '{}') } catch { return {} }
  })
  const { connected } = useSocket()

  const updateConfig = (newConf) => {
    const merged = { ...config, ...newConf }
    setConfig(merged)
    localStorage.setItem('wa_config', JSON.stringify(merged))
  }

  return (
    <div style={S.app}>
      <header style={S.header}>
        <div>
          <div style={S.logo}>⚡ LeadFlow</div>
          <div style={S.logoSub}>Google Maps Scraper + WhatsApp Sender</div>
        </div>
        <div style={S.badge(connected)}>
          {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
          {connected ? 'Connected' : 'Disconnected'}
        </div>
      </header>

      <nav style={S.nav}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <div key={id} style={S.tab(activeTab === id)} onClick={() => setActiveTab(id)}>
            <Icon size={15} />
            {label}
          </div>
        ))}
      </nav>

      <div style={S.content}>
        {activeTab === 'scrape' && <ScrapeTab />}
        {activeTab === 'leads' && <LeadsTab config={config} onSelectForSend={(leads) => { setActiveTab('send') }} />}
        {activeTab === 'send' && <SendTab config={config} />}
        {activeTab === 'settings' && <SettingsTab config={config} updateConfig={updateConfig} />}
      </div>
    </div>
  )
}
