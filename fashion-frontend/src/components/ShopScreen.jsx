import { useState, useEffect } from 'react'
import axios from 'axios'
import '../ShopModelStyles.css'
import '../Shop.css'

// ── Demo fallback ─────────────────────────────────────────────────────────────
const DEMO_RESULTS = [
  { title: "Classic White Oxford Shirt",  price: "AED 129", source: "zara.com",   link: "#", thumbnail: "", snippet: "Slim-fit white cotton oxford shirt. Perfect for formal and casual occasions.", rating: 4.5, rating_max: 5 },
  { title: "Slim Fit Chino Pants",        price: "AED 180", source: "hm.com",     link: "#", thumbnail: "", snippet: "Modern slim-fit chinos in neutral beige. Machine washable.",                 rating: 4.3, rating_max: 5 },
  { title: "Leather Ankle Boots",         price: "AED 330", source: "asos.com",   link: "#", thumbnail: "", snippet: "Genuine leather ankle boots with block heel. Available in black and tan.",   rating: 4.6, rating_max: 5 },
  { title: "Oversized Blazer",            price: "AED 275", source: "mango.com",  link: "#", thumbnail: "", snippet: "Relaxed-fit blazer in classic navy. Great for layering.",                    rating: 4.4, rating_max: 5 },
  { title: "Floral Midi Dress",           price: "AED 155", source: "shein.com",  link: "#", thumbnail: "", snippet: "Flowing floral midi dress in soft chiffon fabric.",                          rating: 4.2, rating_max: 5 },
  { title: "Canvas Tote Bag",             price: "AED 73",  source: "uniqlo.com", link: "#", thumbnail: "", snippet: "Large canvas tote with inner pocket. 100% organic cotton.",                  rating: 4.7, rating_max: 5 },
]

const QUICK_SEARCHES = [
  "white shirt", "blue jeans", "black dress", "sneakers",
  "leather jacket", "summer dress", "formal pants", "crossbody bag",
]

// ── Skeleton ──────────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="shop-card shop-card--skeleton">
      <div className="shop-card__image-wrap skeleton-box" style={{aspectRatio:'4/3'}} />
      <div className="shop-card__body">
        <div className="skeleton-line skeleton-line--long" />
        <div className="skeleton-line skeleton-line--short" />
        <div className="skeleton-line skeleton-line--medium" />
      </div>
    </div>
  )
}

// ── Stars ─────────────────────────────────────────────────────────────────────
function StarRating({ rating, max = 5 }) {
  if (!rating) return null
  const full  = Math.floor(rating)
  const half  = rating % 1 >= 0.5
  const empty = max - full - (half ? 1 : 0)
  return (
    <span className="shop-stars" title={`${rating} / ${max}`}>
      {'★'.repeat(full)}
      {half ? '½' : ''}
      {'☆'.repeat(empty)}
      <span className="shop-stars__num">{rating}</span>
    </span>
  )
}

// ── Product Modal ─────────────────────────────────────────────────────────────
function ProductModal({ item, onClose }) {
  if (!item) return null
  const emoji = getCategoryEmoji(item.title)

  // Close on backdrop click
  const handleBackdrop = (e) => {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div className="modal-backdrop" onClick={handleBackdrop}>
      <div className="modal-box">
        {/* Close button */}
        <button className="modal-close" onClick={onClose}>✕</button>

        {/* Image */}
        <div className="modal-image-wrap">
          {item.thumbnail ? (
            <img src={item.thumbnail} alt={item.title} className="modal-image"
              onError={e => { e.target.style.display='none'; e.target.nextSibling.style.display='flex' }}
            />
          ) : null}
          <div className="modal-image-fallback" style={{display: item.thumbnail ? 'none' : 'flex'}}>
            <span>{emoji}</span>
          </div>
        </div>

        {/* Details */}
        <div className="modal-details">
          <h2 className="modal-title">{item.title}</h2>

          <div className="modal-meta-row">
            <span className="modal-price">{item.price}</span>
            {item.rating && (
              <StarRating rating={item.rating} max={item.rating_max} />
            )}
          </div>

          <div className="modal-source-row">
            <span className="shop-card__source-dot" />
            <span className="modal-source">{item.source || 'Online Store'}</span>
          </div>

          {item.snippet && (
            <p className="modal-snippet">{item.snippet.replace('Read more', '').trim()}</p>
          )}

          <div className="modal-actions">
            <a
              href={item.link}
              target="_blank"
              rel="noreferrer"
              className="modal-btn-primary"
            >
              Visit Store →
            </a>
            <button className="modal-btn-secondary" onClick={onClose}>
              Keep Browsing
            </button>
          </div>

          <p className="modal-disclaimer">
            🔒 Opens in a new tab. You stay on your Fashion AI app.
          </p>
        </div>
      </div>
    </div>
  )
}

// ── Product Card ──────────────────────────────────────────────────────────────
function ShopCard({ item, index, onSelect }) {
  const [imgError, setImgError] = useState(false)
  const emoji = getCategoryEmoji(item.title)

  return (
    <div
      className="shop-card"
      style={{animationDelay:`${index * 60}ms`}}
      onClick={() => onSelect(item)}
    >
      <div className="shop-card__image-wrap">
        {item.thumbnail && !imgError ? (
          <img src={item.thumbnail} alt={item.title}
            className="shop-card__image" onError={() => setImgError(true)} />
        ) : (
          <div className="shop-card__image shop-card__image--fallback">
            <span>{emoji}</span>
          </div>
        )}
        {item.price !== 'See site' && (
          <div className="shop-card__price-badge">{item.price}</div>
        )}
        <div className="shop-card__hover-overlay">
          <span>Quick View</span>
        </div>
      </div>

      <div className="shop-card__body">
        <p className="shop-card__title">{item.title}</p>
        {item.rating && <StarRating rating={item.rating} max={item.rating_max} />}
        {item.snippet && (
          <p className="shop-card__snippet">
            {item.snippet.replace('Read more', '').trim()}
          </p>
        )}
        <div className="shop-card__footer">
          <span className="shop-card__source">
            <span className="shop-card__source-dot" />
            {item.source || 'Online Store'}
          </span>
          <button className="shop-card__btn" onClick={e => { e.stopPropagation(); onSelect(item) }}>
            View →
          </button>
        </div>
      </div>
    </div>
  )
}

function getCategoryEmoji(title = '') {
  const t = title.toLowerCase()
  if (t.includes('dress'))                               return '👗'
  if (t.includes('jacket') || t.includes('blazer'))     return '🧥'
  if (t.includes('shirt'))                               return '👔'
  if (t.includes('pants') || t.includes('jean'))        return '👖'
  if (t.includes('shoe') || t.includes('boot') || t.includes('sneaker')) return '👟'
  if (t.includes('bag')  || t.includes('tote'))         return '👜'
  if (t.includes('hat')  || t.includes('cap'))          return '🧢'
  if (t.includes('skirt'))                               return '👗'
  if (t.includes('shorts'))                              return '🩳'
  return '🛍️'
}

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function ShopScreen({ initialQuery = '' }) {
  const [searchQuery,   setSearchQuery]   = useState('')
  const [results,       setResults]       = useState([])
  const [loading,       setLoading]       = useState(false)
  const [error,         setError]         = useState('')
  const [hasSearched,   setHasSearched]   = useState(false)
  const [usingDemo,     setUsingDemo]     = useState(false)
  const [selectedItem,  setSelectedItem]  = useState(null)

  // Auto-search when navigated from OutfitScreen
  useEffect(() => {
    if (initialQuery) {
      setSearchQuery(initialQuery)
      runSearch(initialQuery)
    }
  }, [initialQuery]) // eslint-disable-line react-hooks/exhaustive-deps

  // Close modal on Escape key
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') setSelectedItem(null) }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  const runSearch = async (q) => {
    const query = (q ?? searchQuery).trim()
    if (!query) return

    setLoading(true)
    setError('')
    setUsingDemo(false)
    setHasSearched(true)
    setSelectedItem(null)

    try {
      const { data } = await axios.get(`/api/shopping?q=${encodeURIComponent(query)}`)
      const items = data.results || []
      if (items.length === 0) {
        setResults(DEMO_RESULTS)
        setUsingDemo(true)
      } else {
        setResults(items)
      }
    } catch (err) {
      console.error('Shopping API error:', err)
      setError("Couldn't reach the shopping API. Showing demo results.")
      setResults(DEMO_RESULTS)
      setUsingDemo(true)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch  = () => runSearch(searchQuery)
  const handleKeyDown = (e) => { if (e.key === 'Enter') runSearch(searchQuery) }
  const handleQuickSearch = (term) => { setSearchQuery(term); runSearch(term) }

  const priceCount = results.filter(r => r.price !== 'See site').length

  return (
    <div className="shop-screen">

      {/* Header */}
      <div className="shop-header">
        <div>
          <h1 className="shop-title-text">Shop &amp; Compare</h1>
          <p className="shop-subtitle">Find the best prices across UAE stores — in English</p>
        </div>
      </div>

      {/* Search bar */}
      <div className="shop-search-wrap">
        <div className="shop-search-bar">
          <span className="shop-search-icon">🔍</span>
          <input
            type="text"
            className="shop-search-input"
            placeholder="Search for any clothing item… e.g. white linen shirt"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          {searchQuery && (
            <button className="shop-search-clear"
              onClick={() => { setSearchQuery(''); setResults([]); setHasSearched(false) }}>
              ✕
            </button>
          )}
          <button className="shop-search-btn" onClick={handleSearch}
            disabled={loading || !searchQuery.trim()}>
            {loading ? <span className="spinner" /> : 'Search'}
          </button>
        </div>

        <div className="shop-quick-pills">
          {QUICK_SEARCHES.map(term => (
            <button key={term}
              className={`shop-pill ${searchQuery === term ? 'shop-pill--active' : ''}`}
              onClick={() => handleQuickSearch(term)}>
              {term}
            </button>
          ))}
        </div>
      </div>

      {/* Warning banner */}
      {(error || usingDemo) && hasSearched && (
        <div className="shop-banner shop-banner--warn">
          <span>⚠️</span>
          <span>{error || 'Showing demo results — try a different search term.'}</span>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="shop-grid">
          {Array.from({length: 8}).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : hasSearched ? (
        <>
          <div className="shop-results-meta">
            <span>{results.length} results for <strong>"{searchQuery}"</strong></span>
            {priceCount > 0 && !usingDemo && (
              <span className="shop-results-price-count">💰 {priceCount} with prices found</span>
            )}
          </div>
          <div className="shop-grid">
            {results.map((item, i) => (
              <ShopCard key={i} item={item} index={i} onSelect={setSelectedItem} />
            ))}
          </div>
        </>
      ) : (
        <div className="shop-empty">
          <div className="shop-empty-icon">🛍️</div>
          <h3>Search for clothing to compare prices</h3>
          <p>Try <em>"black midi dress"</em> or <em>"white linen shirt"</em>, or tap a quick pill above.</p>
          <p className="shop-empty-tip">
            💡 Tip: Click <strong>"🛍️ item"</strong> on any outfit card to auto-search here.
          </p>
        </div>
      )}

      {/* Product Modal */}
      {selectedItem && (
        <ProductModal item={selectedItem} onClose={() => setSelectedItem(null)} />
      )}
    </div>
  )
}