import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from '@/components/Layout'
import Home from '@/pages/Home'
import Markets from '@/pages/Markets'
import MarketDetail from '@/pages/MarketDetail'
import Wallet from '@/pages/Wallet'
import Positions from '@/pages/Positions'
import Admin from '@/pages/Admin'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="markets" element={<Markets />} />
        <Route path="markets/:id" element={<MarketDetail />} />
        <Route path="wallet" element={<Wallet />} />
        <Route path="positions" element={<Positions />} />
        <Route path="portfolio" element={<Navigate to="/positions" replace />} />
        <Route path="admin" element={<Admin />} />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  )
}
