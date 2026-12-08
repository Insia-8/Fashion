import { useState } from 'react'
import Sidebar from './components/Sidebar'
import Dashboard from './components/Dashboard'
import WardrobeScreen from './components/WardrobeScreen'
import OutfitScreen from './components/OutfitScreen'
import ShopScreen from './components/ShopScreen'
import TryOnScreen from './components/TryOnScreen'
import './index.css'

export default function App() {
  const [screen,    setScreen]    = useState('dashboard')
  const [shopQuery, setShopQuery] = useState('')

  const handleNavigate = (dest, query = '') => {
    setShopQuery(query)
    setScreen(dest)
  }

  const renderScreen = () => {
    switch (screen) {
      case 'dashboard': return <Dashboard    onNavigate={handleNavigate} />
      case 'wardrobe':  return <WardrobeScreen />
      case 'outfits':   return <OutfitScreen  onNavigate={handleNavigate} />
      case 'shop':      return <ShopScreen    initialQuery={shopQuery} />
      case 'tryon':     return <TryOnScreen />
      default:          return <Dashboard    onNavigate={handleNavigate} />
    }
  }

  return (
    <div className="app-shell">
      <Sidebar active={screen} onNavigate={handleNavigate} />
      <div className="app-content">
        {renderScreen()}
      </div>
    </div>
  )
}