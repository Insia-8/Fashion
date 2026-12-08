import { useEffect, useState } from 'react'
import { getWardrobe } from '../api'

const WEATHER_ICONS = { Clear: '☀️', Clouds: '☁️', Rain: '🌧️', Snow: '❄️', Thunderstorm: '⛈️' }

export default function Dashboard({ onNavigate }) {
  const [items, setItems]     = useState([])
  const [weather, setWeather] = useState(null)

  useEffect(() => {
    getWardrobe().then(({ data }) => {
      setItems(Array.isArray(data) ? data : data.items || [])
    }).catch(() => {})

    // Free weather API — no key needed for basic use
    fetch('https://wttr.in/?format=j1')
      .then(r => r.json())
      .then(d => {
        const c = d.current_condition?.[0]
        setWeather({
          temp: c?.temp_C + '°C',
          desc: c?.weatherDesc?.[0]?.value || 'Clear',
          icon: '☀️'
        })
      }).catch(() => setWeather({ temp: '28°C', desc: 'Clear', icon: '☀️' }))
  }, [])

  const categories = [...new Set(items.map(i => i.item_label || i.category))]
  const recentItems = items.slice(0, 6)

  return (
    <div className="screen-pad">
      <div className="dash-header">
        <div>
          <h1 className="dash-greeting">Hello there! 👋</h1>
          <p className="dash-sub">Ready to build your perfect outfit today?</p>
        </div>
        {weather && (
          <div className="weather-card">
            <span className="weather-icon">{weather.icon}</span>
            <div>
              <div className="weather-label">Today's Weather</div>
              <div className="weather-temp">{weather.temp}</div>
            </div>
          </div>
        )}
      </div>

      {/* Stats row */}
      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-num">{items.length}</div>
          <div className="stat-label">Total Items</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">{categories.length}</div>
          <div className="stat-label">Categories</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">{items.filter(i => i.season === 'Summer').length}</div>
          <div className="stat-label">Summer Pieces</div>
        </div>
        <div className="stat-card">
          <div className="stat-num">{items.filter(i => i.occasion?.includes('formal')).length}</div>
          <div className="stat-label">Formal Items</div>
        </div>
      </div>

      {/* Recent wardrobe preview */}
      {recentItems.length > 0 && (
        <div className="dash-section">
          <div className="section-header">
            <h2 className="section-title">Recent Wardrobe</h2>
            <button className="link-btn" onClick={() => onNavigate('wardrobe')}>View all →</button>
          </div>
          <div className="recent-grid">
            {recentItems.map(item => (
              <div key={item.id} className="recent-card">
                <div className="recent-color" style={{ background: colorHex(item.color) }} />
                <div className="recent-info">
                  <div className="recent-label">{item.item_label || item.category}</div>
                  <div className="recent-sub">{item.color} · {item.season}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="dash-section">
        <h2 className="section-title">Quick Actions</h2>
        <div className="quick-actions">
          <button className="qa-btn qa-purple" onClick={() => onNavigate('wardrobe')}>
            👔 Upload Clothes
          </button>
          <button className="qa-btn qa-coral" onClick={() => onNavigate('outfits')}>
            ✨ Generate Outfit
          </button>
          <button className="qa-btn qa-dark" onClick={() => onNavigate('tryon')}>
            🪞 Try Virtual On
          </button>
        </div>
      </div>
    </div>
  )
}

function colorHex(name) {
  const map = {
    red:'#e53e3e',blue:'#3182ce',green:'#38a169',yellow:'#d69e2e',
    black:'#1a1a1a',white:'#e8e8e8',gray:'#718096',pink:'#d53f8c',
    orange:'#dd6b20',purple:'#805ad5',brown:'#7b341e',beige:'#c8a96e',navy:'#1a365d'
  }
  return map[(name||'').toLowerCase()] || '#999'
}