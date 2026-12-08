import { useState, useEffect } from 'react'
import { getOutfits } from '../api'



const OCCASIONS = ['All', 'Casual', 'Formal', 'Smart Casual', 'Sport']
const WEATHERS  = ['All', 'Warm', 'Cold', 'Rainy']

const scoreColor = s => s >= 0.75 ? '#38a169' : s >= 0.5 ? '#d69e2e' : '#e53e3e'

export default function OutfitScreen() {
  const [outfits, setOutfits]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [occasion, setOccasion] = useState('All')
  const [weather, setWeather]   = useState('All')

  useEffect(() => {
    (async () => {
      setLoading(true)
      try {
        const { data } = await getOutfits()
        // Flask returns plain array
        setOutfits(Array.isArray(data) ? data : data.outfits || data.combinations || [])
      } finally { setLoading(false) }
    })()
  }, [])

  const filtered = outfits.filter(o => {
    const occ = (o.occasion || '').toLowerCase()
    return occasion === 'All' || occ.includes(occasion.toLowerCase())
  }).sort((a, b) =>
    (b.compatibility_score || b.total_score || 0) - (a.compatibility_score || a.total_score || 0)
  )

  return (
    <div className="screen-pad">
      <div className="screen-header">
        <div>
          <h1 className="screen-title">Outfit Generator</h1>
          <p className="screen-sub">AI-scored combinations from your wardrobe</p>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: 28 }}>
        <span className="filter-label">Occasion</span>
        {OCCASIONS.map(o => (
          <button key={o} className={`pill ${occasion === o ? 'pill-active' : ''}`}
            onClick={() => setOccasion(o)}>{o}</button>
        ))}
        <span className="filter-label" style={{ marginLeft: 12 }}>Weather</span>
        {WEATHERS.map(w => (
          <button key={w} className={`pill ${weather === w ? 'pill-active' : ''}`}
            onClick={() => setWeather(w)}>{w}</button>
        ))}
      </div>

      <button className="btn-find-outfit">✨ Find My Outfit →</button>

      {loading ? (
        <div className="center-msg">Scoring combinations…</div>
      ) : (
        <div className="outfit-list">
          {filtered.map((outfit, i) => {
            console.log('outfit keys:', Object.keys(outfit))
            console.log('outfit.top:', outfit.top)
            const items = [outfit.top, outfit.bottom, outfit.footwear].filter(Boolean)
            console.log('items:', items)
            const score = outfit.compatibility_score || outfit.total_score || 0
            // Flask returns top/bottom/footwear as separate keys
            const breakdown = outfit.score_breakdown || {}

            return (
              <div key={outfit.id || i} className="outfit-card-new">
                <div className="outfit-card-left">
                  <div className="outfit-card-img-placeholder">
                    <div className="outfit-item-imgs">
                      {items.map((it, j) => {
                        const filename = it.crop_path
                          ? it.crop_path.replace(/\\/g, '/').split('/').pop()
                          : null
                        return (
                          <div key={j} className="outfit-item-thumb outfit-item-emoji"
                            style={{ background: (colorHex(it.color)) + '22', position: 'relative' }}>
                            {filename && (
                              <img
                                src={`/crops/${filename}`}
                                alt={it.item_label}
                                style={{ width:'100%', height:'100%', objectFit:'cover', borderRadius:'6px', position:'absolute', inset:0 }}
                                onLoad={e => { if (e.target.naturalWidth < 20) e.target.style.display = 'none' }}
                                onError={e => { e.target.style.display = 'none' }}
                              />
                            )}
                            <span style={{ fontSize: 22 }}>{categoryEmoji(it)}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
                <div className="outfit-card-right">
                  <div className="outfit-card-title">
                    {items.map(it => it.item_label || it.category).join(' + ') || `Outfit ${i + 1}`}
                  </div>
                  <div className="outfit-color-dots">
                    {items.map((it, j) => (
                      <span key={j} className="outfit-dot"
                        style={{ background: colorHex(it.color) }} title={it.color} />
                    ))}
                  </div>
                  <div className="outfit-match">
                    Match <strong style={{ color: scoreColor(score) }}>
                      {Math.round(score * 100)}%
                    </strong>
                  </div>
                  <span className="outfit-occasion-tag">
                    {(outfit.occasion || 'Casual')}
                  </span>
                  <div className="outfit-scores">
                    {[
                      ['Color',    breakdown.color,    '35%'],
                      ['Occasion', breakdown.occasion, '35%'],
                      ['Weather',  breakdown.weather,  '20%'],
                      ['Pattern',  breakdown.pattern,  '10%'],
                    ].map(([label, val, w]) => (
                      <div key={label} className="mini-score-row">
                        <span className="mini-score-label">{label}</span>
                        <div className="mini-score-track">
                          <div className="mini-score-fill"
                            style={{ width: `${Math.round((val || 0) * 100)}%`, background: scoreColor(val || 0) }} />
                        </div>
                        <span className="mini-score-pct">{Math.round((val || 0) * 100)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
          {filtered.length === 0 && !loading && (
            <div className="empty-state">
              <p>✨ Add at least 2 items to your wardrobe to generate outfits.</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function outfitEmoji(items) {
  const map = { shirt:'👔', dress:'👗', pants:'👖', shoe:'👟', jacket:'🧥', skirt:'👗', shorts:'🩳' }
  return items.map(i => map[(i.item_label || '').toLowerCase()] || '👕').join('')
}

function categoryEmoji(item) {
  const map = { shirt:'👔', dress:'👗', pants:'👖', shoe:'👟',
    jacket:'🧥', hat:'🧢', bag:'👜', skirt:'👗', shorts:'🩳' }
  return map[(item.item_label||'').toLowerCase()] || '👕'
}

function colorHex(name) {
  const map = {
    red:'#e53e3e', blue:'#3182ce', green:'#38a169', yellow:'#d69e2e',
    black:'#1a1a1a', white:'#e2e8f0', gray:'#718096', pink:'#d53f8c',
    orange:'#dd6b20', purple:'#805ad5', brown:'#7b341e', beige:'#c8a96e', navy:'#1a365d'
  }
  return map[(name || '').toLowerCase()] || '#aaa'
}