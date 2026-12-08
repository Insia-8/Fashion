import { useState, useEffect, useRef } from 'react'
import { getWardrobe, deleteItem, detectClothing } from '../api'
import axios from 'axios'

const COLOR_HEX = {
  red:'#e53e3e', blue:'#3182ce', green:'#38a169', yellow:'#d69e2e',
  black:'#1a1a1a', white:'#e2e8f0', gray:'#718096', pink:'#d53f8c',
  orange:'#dd6b20', purple:'#805ad5', brown:'#7b341e', beige:'#c8a96e', navy:'#1a365d'
}

function cropUrl(crop_path) {
  if (!crop_path) return null
  const filename = crop_path.replace(/\\/g, '/').split('/').pop()
  return `/api/crops/${filename}`
}

// ── Edit Modal ────────────────────────────────────────────────────────────────
function EditModal({ item, onSave, onClose }) {
  const [form, setForm] = useState({
    item_label: item.item_label || '',
    category:   item.category   || '',
    color:      item.color      || '',
    pattern:    item.pattern    || '',
    season:     item.season     || '',
    occasion:   item.occasion   || '',
  })
  const [saving, setSaving] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await axios.put(`/api/wardrobe/${item.id}`, form)
      onSave()
    } catch {
      alert('Save failed — check Flask is running')
    } finally { setSaving(false) }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Edit Item</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        {item.crop_path && (
          <img src={cropUrl(item.crop_path)} alt={item.item_label} className="modal-img" />
        )}

        <div className="modal-fields">
          <label className="field-label">Item Type</label>
          <select className="field-input" value={form.item_label}
            onChange={e => setForm(f => ({ ...f, item_label: e.target.value }))}>
            {['shirt','pants','dress','jacket','skirt','shorts','shoe','bag','hat'].map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <label className="field-label">Category (for outfit matching)</label>
          <select className="field-input" value={form.category}
            onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
            {['top','bottom','footwear','full_outfit','accessory'].map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <label className="field-label">Color</label>
          <select className="field-input" value={form.color}
            onChange={e => setForm(f => ({ ...f, color: e.target.value }))}>
            {['Red','Blue','Green','Yellow','Black','White','Gray','Pink','Orange','Purple','Brown','Beige','Navy'].map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <label className="field-label">Pattern</label>
          <select className="field-input" value={form.pattern}
            onChange={e => setForm(f => ({ ...f, pattern: e.target.value }))}>
            {['Solid','Striped/Checked','Patterned'].map(p => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>

          <label className="field-label">Season</label>
          <select className="field-input" value={form.season}
            onChange={e => setForm(f => ({ ...f, season: e.target.value }))}>
            {['Summer','Winter','Spring','Autumn','All Season'].map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <label className="field-label">Occasion</label>
          <input className="field-input" value={form.occasion}
            onChange={e => setForm(f => ({ ...f, occasion: e.target.value }))}
            placeholder="e.g. casual,formal" />
        </div>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function WardrobeScreen() {
  const [items, setItems]         = useState([])
  const [loading, setLoading]     = useState(true)
  const [uploading, setUploading] = useState(false)
  const [detected, setDetected]   = useState(null)
  const [editItem, setEditItem]   = useState(null)
  const [filters, setFilters]     = useState({ category: 'All', color: 'All', season: 'All' })
  const fileRef = useRef()

  const load = async () => {
    setLoading(true)
    try {
      const { data } = await getWardrobe()
      setItems(Array.isArray(data) ? data : data.items || [])
    } finally { setLoading(false) }
  }

  useEffect(() => { load() }, [])

  const handleUpload = async (file) => {
    if (!file) return
    setUploading(true)
    try {
      const form = new FormData()
      form.append('image', file)
      const { data } = await detectClothing(form)
      const newItems = Array.isArray(data) ? data : data.items || []
      if (newItems.length > 0) setDetected(newItems[0])
      await load()
    } catch {
      alert('Detection failed. Check Flask is running.')
    } finally { setUploading(false) }
  }

  const handleDelete = async (id) => {
    await deleteItem(id).catch(() => {})
    setItems(prev => prev.filter(i => i.id !== id))
  }

  const categories = ['All', ...new Set(items.map(i => i.item_label || i.category).filter(Boolean))]
  const colors     = ['All', ...new Set(items.map(i => i.color).filter(Boolean))]
  const seasons    = ['All', ...new Set(items.map(i => i.season).filter(Boolean))]

  const filtered = items.filter(i => {
    const cat = i.item_label || i.category
    return (filters.category === 'All' || cat === filters.category) &&
           (filters.color    === 'All' || i.color  === filters.color) &&
           (filters.season   === 'All' || i.season === filters.season)
  })

  return (
    <div className="screen-pad">

      {/* Edit Modal */}
      {editItem && (
        <EditModal
          item={editItem}
          onSave={async () => { setEditItem(null); await load() }}
          onClose={() => setEditItem(null)}
        />
      )}

      {/* Detection popup */}
      {detected && (
        <div className="detect-popup">
          <span className="detect-text">
            Detected: <strong>{detected.item || detected.item_label}</strong>,{' '}
            {detected.color}, {detected.pattern}
          </span>
          <div className="detect-actions">
            <button className="popup-btn" onClick={() => setDetected(null)}>Dismiss</button>
            <button className="popup-btn popup-btn-fill" onClick={() => setDetected(null)}>✓ Saved</button>
          </div>
        </div>
      )}

      <div className="screen-header">
        <div>
          <h1 className="screen-title">My Wardrobe</h1>
          <p className="screen-sub">{items.length} items detected and saved</p>
        </div>
        <button className="btn-primary" onClick={() => fileRef.current.click()} disabled={uploading}>
          {uploading ? '🔍 Detecting…' : '+ Upload Item'}
        </button>
        <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }}
          onChange={e => handleUpload(e.target.files[0])} />
      </div>

      {/* Filters */}
      <div className="filter-bar">
        {[
          { key: 'category', options: categories },
          { key: 'color',    options: colors },
          { key: 'season',   options: seasons },
        ].map(({ key, options }) => (
          <select key={key} className="filter-select" value={filters[key]}
            onChange={e => setFilters(f => ({ ...f, [key]: e.target.value }))}>
            {options.map(o => <option key={o}>{o}</option>)}
          </select>
        ))}
      </div>

      {loading ? (
        <div className="center-msg">Loading wardrobe…</div>
      ) : (
        <div className="wardrobe-grid">
          {filtered.map(item => (
            <div key={item.id} className="wardrobe-card">

              {/* Image area */}
              <div className="wardrobe-card-img"
                style={{ background: !item.crop_path ? `${COLOR_HEX[(item.color||'').toLowerCase()] || '#ddd'}22` : undefined }}>
                {item.crop_path ? (
                  <img src={cropUrl(item.crop_path)} alt={item.item_label}
                    className="wardrobe-item-img"
                    onError={e => { e.target.style.display='none'; e.target.nextSibling.style.display='flex' }} />
                ) : null}
                {/* Fallback emoji shown if no crop or image fails */}
                <div className="wardrobe-emoji-fallback"
                  style={{ display: item.crop_path ? 'none' : 'flex' }}>
                  <span style={{ fontSize: 40 }}>{categoryEmoji(item.item_label || item.category)}</span>
                </div>
                <div className="color-dot"
                  style={{ background: COLOR_HEX[(item.color||'').toLowerCase()] || '#999' }} />
              </div>

              {/* Info */}
              <div className="wardrobe-card-body">
                <div className="wc-name">{item.item_label || item.category}</div>
                <div className="wc-tags">
                  <span className="wc-tag">{item.color}</span>
                  <span className="wc-tag">{item.season}</span>
                </div>
                <div className="wc-occasion">{(item.occasion||'').split(',')[0]}</div>
              </div>

              {/* Edit + Delete — visible on hover */}
              <div className="wc-actions">
                <button className="wc-edit" onClick={() => setEditItem(item)}>✏️ Edit</button>
                <button className="wc-delete-btn" onClick={() => handleDelete(item.id)}>🗑️</button>
              </div>

            </div>
          ))}
          {filtered.length === 0 && (
            <div className="empty-state" style={{ gridColumn: '1/-1' }}>
              <p>👗 No items match your filters.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function categoryEmoji(cat) {
  const map = { shirt:'👔', dress:'👗', pants:'👖', shoes:'👟', shoe:'👟',
    jacket:'🧥', hat:'🧢', bag:'👜', skirt:'👗', shorts:'🩳', full_outfit:'🪭' }
  return map[(cat||'').toLowerCase()] || '👕'
}