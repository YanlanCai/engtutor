import { HashRouter, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { SessionProvider, useSession } from './lib/session'
import Login from './pages/Login'
import Today from './pages/Today'
import Review from './pages/Review'
import ReaderList from './pages/ReaderList'
import ReaderView from './pages/ReaderView'
import Words from './pages/Words'
import SettingsPage from './pages/Settings'
import AiAccounts from './pages/AiAccounts'
import { AiProvider } from './lib/ai/context'

const NAV = [
  { to: '/', label: '今日', icon: '☀️', end: true },
  { to: '/reader', label: '閱讀', icon: '📖' },
  { to: '/words', label: '單字本', icon: '🗂️' },
  { to: '/ai', label: 'AI 帳號', icon: '🤖' },
  { to: '/settings', label: '設定', icon: '⚙️' },
]

function Shell() {
  const { ready, store, scope } = useSession()
  if (!ready) return <div className="center muted">載入中…</div>
  if (!store) return <Login />

  return (
    <AiProvider scope={scope}>
    <div className="shell">
      <nav className="nav">
        <div className="brand">EngTutor</div>
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className="nav-item">
            <span className="nav-icon" aria-hidden>
              {n.icon}
            </span>
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <main className="main">
        <Routes>
          <Route path="/" element={<Today />} />
          <Route path="/review" element={<Review />} />
          <Route path="/reader" element={<ReaderList />} />
          <Route path="/reader/:id" element={<ReaderView />} />
          <Route path="/words" element={<Words />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/ai" element={<AiAccounts />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
    </AiProvider>
  )
}

export default function App() {
  return (
    <SessionProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </SessionProvider>
  )
}
