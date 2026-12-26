import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from './supabase'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import FrontDesk from './pages/FrontDesk'
import Coaching from './pages/Coaching'
import Products from './pages/Products'
import Closing from './pages/Closing'
import Admin from './pages/Admin'
import MemberPortal from './pages/MemberPortal'
import Settings from './pages/Settings'
import PublicRegister from './pages/PublicRegister'
import ProductView from './pages/ProductView'

export default function App() {
  const [session, setSession] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setProfile(null); return }
    supabase.from('profiles').select('*').eq('id', session.user.id).single()
      .then(({ data }) => setProfile(data))
  }, [session])

  if (loading) return <div className="p-8 text-slate-500">Loading…</div>

  // Public routes (work whether logged in or not)
  if (!session) {
    return (
      <Routes>
        <Route path="/register" element={<PublicRegister />} />
        <Route path="/product/:qr" element={<ProductView />} />
        <Route path="*" element={<Login />} />
      </Routes>
    )
  }

  const role = profile?.role ?? 'member'

  return (
    <Layout role={role}>
      <Routes>
        <Route path="/" element={<Dashboard role={role} />} />
        <Route path="/frontdesk" element={<FrontDesk />} />
        <Route path="/coaching" element={<Coaching />} />
        <Route path="/products" element={<Products />} />
        <Route path="/closing" element={<Closing />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/portal" element={<MemberPortal userId={session.user.id} />} />
        <Route path="/product/:qr" element={<ProductView />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Layout>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [msg, setMsg] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setMsg('')
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setMsg(error.message)
    } else {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) setMsg(error.message)
      else setMsg('Signed up! You can login now.')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F3F6F6]">
      <form onSubmit={submit} className="bg-white p-8 rounded-xl shadow-sm border border-[#DDE6E6] w-96 space-y-4">
        <div>
          <h1 className="text-xl font-semibold text-[#0F2A2E]">Gym POS</h1>
          <p className="text-sm text-slate-500 mt-1">
            {mode === 'login' ? 'Sign in to continue' : 'Create a new account'}
          </p>
        </div>
        <input className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
          placeholder="Email" type="email" autoComplete="email"
          value={email} onChange={e => setEmail(e.target.value)} required />
        <input className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
          type="password" placeholder="Password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={password} onChange={e => setPassword(e.target.value)} required />
        <button className="bg-teal-700 hover:bg-teal-800 text-white w-full py-2.5 rounded-lg font-medium transition">
          {mode === 'login' ? 'Login' : 'Signup'}
        </button>
        <button type="button"
          onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMsg('') }}
          className="text-sm text-teal-700 w-full hover:underline">
          {mode === 'login' ? 'Create account' : 'Back to login'}
        </button>
        {msg && <p className="text-sm text-red-600">{msg}</p>}
      </form>
    </div>
  )
}