const NAV = [
  { id: 'dashboard', icon: '🏠', label: 'Dashboard' },
  { id: 'wardrobe',  icon: '👗', label: 'My Wardrobe' },
  { id: 'outfits',   icon: '✨', label: 'Outfit Generator' },
  { id: 'shop',      icon: '🛍️', label: 'Shop & Compare' },
  { id: 'tryon',     icon: '🪞', label: 'Virtual Try-On' },
]

export default function Sidebar({ active, onNavigate }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <span className="logo-icon">💗</span>
        <span className="logo-text">FashionAI</span>
      </div>
      <nav className="sidebar-nav">
        {NAV.map(({ id, icon, label }) => (
          <button
            key={id}
            className={`nav-item ${active === id ? 'active' : ''}`}
            onClick={() => onNavigate(id)}
          >
            <span className="nav-icon">{icon}</span>
            <span className="nav-label">{label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-footer">
        <button className="nav-item" onClick={() => {}}>
          <span className="nav-icon">⚙️</span>
          <span className="nav-label">Settings</span>
        </button>
      </div>
    </aside>
  )
}