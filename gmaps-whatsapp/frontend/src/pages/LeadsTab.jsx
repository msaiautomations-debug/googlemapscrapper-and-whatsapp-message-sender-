import React, { useState, useEffect, useCallback } from 'react'
import { Users, Filter, Download, Trash2, MessageSquare, Phone, RefreshCw, CheckSquare, Square } from 'lucide-react'
import { leadsAPI } from '../api'

const S = {
  card: { background: '#0f0f1a', border: '1px solid #1e2035', borderRadius: 12, padding: 20, marginBottom: 16 },
  title: { fontSize: 15, fontWeight: 600, color: '#e2e8f0', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 },
  row: { display: 'flex', gap: 10, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' },
  input: { background: '#1a1a2e', border: '1px solid #2d3155', borderRadius: 7, padding: '8px 12px', color: '#e2e8f0', fontSize: 13, outline: 'none', minWidth: 160 },
  select: { background: '#1a1a2e', border: '1px solid #2d3155', borderRadius: 7, padding: '8px 12px', color: '#e2e8f0', fontSize: 13, outline: 'none' },
  btn: (color = '#25d366') => ({
    background: color, color: color === '#25d366' ? '#000' : '#fff',
    border: 'none', borderRadius: 7, padding: '8px 14px', fontSize: 13, fontWeight: 500,
    cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6,
  }),
  ghost: { background: 'transparent', border: '1px solid #2d3155', borderRadius: 7, padding: '8px 14px', fontSize: 13, color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: { background: '#1a1a2e', padding: '10px 12px', textAlign: 'left', color: '#64748b', fontSize: 12, fontWeight: 500, borderBottom: '1px solid #2d3155' },
  td: (sent) => ({ padding: '10px 12px', borderBottom: '1px solid #1a1a2e', color: sent ? '#4a5568' : '#e2e8f0', verticalAlign: 'middle' }),
  badge: (color) => ({ padding: '2px 8px', borderRadius: 10, fontSize: 11, background: color + '22', color, fontWeight: 500 }),
  stat: { background: '#1a1a2e', borderRadius: 8, padding: '12px 16px', textAlign: 'center' },
  statNum: { fontSize: 22, fontWeight: 700, color: '#25d366' },
  statLabel: { fontSize: 11, color: '#64748b', marginTop: 2 },
}

export default function LeadsTab({ config, onSelectForSend }) {
  const [leads, setLeads] = useState([])
  const [stats, setStats] = useState({})
  const [selected, setSelected] = useState(new Set())
  const [filters, setFilters] = useState({ search: '', messageSent: '', city: '' })
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)

  const fetchLeads = useCallback(async () => {
    setLoading(true)
    try {
      const params = { page, limit: 100 }
      if (filters.search) params.search = filters.search
      if (filters.messageSent !== '') params.messageSent = filters.messageSent
      if (filters.city) params.city = filters.city

      const [leadsRes, statsRes] = await Promise.all([
        leadsAPI.getAll(params),
        leadsAPI.getStats(),
      ])
      setLeads(leadsRes.data.leads)
      setTotal(leadsRes.data.total)
      setStats(statsRes.data)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [filters, page])

  useEffect(() => { fetchLeads() }, [fetchLeads])

  const toggleSelect = (id) => {
    setSelected(prev => {
      const n = new Set(prev)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }

  const toggleAll = () => {
    if (selected.size === leads.length) {
      setSelected(new Set())
    } else {
      setSelected(new Set(leads.map(l => l.id)))
    }
  }

  const selectWithPhone = () => {
    setSelected(new Set(leads.filter(l => l.phone).map(l => l.id)))
  }

  const handleDelete = async () => {
    if (!selected.size || !confirm(`${selected.size} leads delete karein?`)) return
    await leadsAPI.delete([...selected])
    setSelected(new Set())
    fetchLeads()
  }

  const handleExport = () => {
    const ids = selected.size > 0 ? [...selected] : null
    window.open(leadsAPI.exportUrl(ids), '_blank')
  }

  const handleSendSelected = () => {
    if (!selected.size) return
    const selectedLeads = leads.filter(l => selected.has(l.id))
    // Store in sessionStorage for SendTab
    sessionStorage.setItem('send_lead_ids', JSON.stringify([...selected]))
    sessionStorage.setItem('send_leads_preview', JSON.stringify(selectedLeads.slice(0, 5).map(l => l.name)))
    onSelectForSend && onSelectForSend(selectedLeads)
  }

  return (
    <div>
      {/* Stats Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 16 }}>
        {[
          { label: 'Total Leads', val: stats.total || 0 },
          { label: 'With Phone', val: stats.withPhone || 0 },
          { label: 'Message Sent', val: stats.messageSent || 0 },
          { label: 'Pending', val: (stats.withPhone || 0) - (stats.messageSent || 0) },
        ].map(({ label, val }) => (
          <div key={label} style={S.stat}>
            <div style={S.statNum}>{val}</div>
            <div style={S.statLabel}>{label}</div>
          </div>
        ))}
      </div>

      <div style={S.card}>
        <div style={S.title}><Filter size={15} /> Filters & Actions</div>
        <div style={S.row}>
          <input
            style={S.input}
            placeholder="Search name/phone/address..."
            value={filters.search}
            onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
          />
          <input
            style={S.input}
            placeholder="City filter..."
            value={filters.city}
            onChange={e => setFilters(f => ({ ...f, city: e.target.value }))}
          />
          <select style={S.select} value={filters.messageSent} onChange={e => setFilters(f => ({ ...f, messageSent: e.target.value }))}>
            <option value="">All Leads</option>
            <option value="false">Pending Only</option>
            <option value="true">Sent Only</option>
          </select>
          <button style={S.ghost} onClick={fetchLeads}>
            <RefreshCw size={13} /> Refresh
          </button>
        </div>

        {/* Bulk Actions */}
        {selected.size > 0 && (
          <div style={{ display: 'flex', gap: 8, padding: '10px 0', borderTop: '1px solid #1e2035', marginTop: 8 }}>
            <span style={{ color: '#25d366', fontSize: 13, fontWeight: 600, alignSelf: 'center' }}>
              {selected.size} selected
            </span>
            <button style={S.btn()} onClick={handleSendSelected}>
              <MessageSquare size={13} /> WhatsApp Bhejo
            </button>
            <button style={S.ghost} onClick={handleExport}>
              <Download size={13} /> Export CSV
            </button>
            <button style={{ ...S.btn('#ef4444') }} onClick={handleDelete}>
              <Trash2 size={13} /> Delete
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, marginBottom: 12, marginTop: 8 }}>
          <button style={S.ghost} onClick={toggleAll}>
            {selected.size === leads.length ? <CheckSquare size={13} /> : <Square size={13} />}
            {selected.size === leads.length ? 'Deselect All' : 'Select All'}
          </button>
          <button style={S.ghost} onClick={selectWithPhone}>
            <Phone size={13} /> Phone wale Select Karo
          </button>
          <span style={{ marginLeft: 'auto', fontSize: 12, color: '#64748b', alignSelf: 'center' }}>
            {total} total leads
          </span>
        </div>

        {/* Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}></th>
                <th style={S.th}>Name</th>
                <th style={S.th}>Phone</th>
                <th style={S.th}>Category</th>
                <th style={S.th}>Area / City</th>
                <th style={S.th}>Rating</th>
                <th style={S.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 30, color: '#64748b' }}>Loading...</td></tr>
              )}
              {!loading && leads.length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 30, color: '#64748b' }}>
                  Koi leads nahi mili. Pehle Scrape karo!
                </td></tr>
              )}
              {leads.map(lead => (
                <tr key={lead.id} style={{ background: selected.has(lead.id) ? '#0d1f0d' : 'transparent', cursor: 'pointer' }}
                  onClick={() => toggleSelect(lead.id)}>
                  <td style={S.td(lead.messageSent)}>
                    <div style={{ width: 16, height: 16, border: '1px solid', borderColor: selected.has(lead.id) ? '#25d366' : '#4a5568', borderRadius: 4, background: selected.has(lead.id) ? '#25d366' : 'transparent' }} />
                  </td>
                  <td style={S.td(lead.messageSent)}>{lead.name}</td>
                  <td style={S.td(lead.messageSent)}>
                    {lead.phone
                      ? <span style={{ color: '#25d366', fontFamily: 'monospace' }}>{lead.phone}</span>
                      : <span style={{ color: '#4a5568' }}>—</span>
                    }
                  </td>
                  <td style={S.td(lead.messageSent)}>{lead.category || '—'}</td>
                  <td style={S.td(lead.messageSent)} style={{ color: '#64748b', fontSize: 12 }}>
                    {[lead.area, lead.city].filter(Boolean).join(', ') || '—'}
                  </td>
                  <td style={S.td(lead.messageSent)}>
                    {lead.rating ? <span style={{ color: '#f59e0b' }}>★ {lead.rating}</span> : '—'}
                  </td>
                  <td style={S.td(lead.messageSent)}>
                    {lead.messageSent
                      ? <span style={S.badge('#25d366')}>Sent</span>
                      : <span style={S.badge('#94a3b8')}>Pending</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
