import { useEffect, useState } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { Clock, AlertTriangle } from 'lucide-react'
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
import WalkinView from './pages/WalkinView'
import Reports from './pages/Reports'

export default function App() {
  const [session, setSession] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [member, setMember] = useState<any>(null)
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
    if (!session) { setProfile(null); setMember(null); return }
    (async () => {
      const { data: p } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
      setProfile(p)
      if (p?.role === 'member') {
        const { data: m } = await supabase.from('members').select('*').eq('user_id', session.user.id).maybeSingle()
        setMember(m)
      }
    })()
  }, [session])

  if (loading) return <div className="p-8 text-slate-500">Loading…</div>

  if (!session) {
    return (
      <Routes>
        <Route path="/register" element={<PublicRegister />} />
        <Route path="/product/:qr" element={<ProductView />} />
        <Route path="/walkin" element={<WalkinView />} />
        <Route path="*" element={<Login />} />
      </Routes>
    )
  }

  const role = profile?.role ?? 'member'

  if (role === 'member' && profile?.status === 'pending') {
    return <PendingApprovalScreen email={session.user.email ?? ''} />
  }

  if (role === 'member' && member && new Date(member.expiry_date) < new Date()) {
    return <ExpiredScreen email={session.user.email ?? ''} member={member} />
  }

  return (
    <Layout role={role}>
      <Routes>
        <Route path="/" element={<Dashboard role={role} />} />
        <Route path="/frontdesk" element={<FrontDesk />} />
        <Route path="/coaching" element={<Coaching />} />
        <Route path="/products" element={<Products />} />
        <Route path="/closing" element={<Closing />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/portal" element={<MemberPortal userId={session.user.id} />} />
        <Route path="/product/:qr" element={<ProductView />} />
        <Route path="/walkin" element={<WalkinView />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Layout>
  )
}

function PendingApprovalScreen({ email }: { email: string }) {
  async function logout() { await supabase.auth.signOut() }
  return (
    <div className="min-h-screen bg-[#F3F6F6] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#DDE6E6] p-8 max-w-md w-full text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 flex items-center justify-center">
          <Clock className="w-8 h-8 text-amber-600" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-[#0F2A2E]">Account pending approval</h1>
          <p className="text-sm text-slate-600 mt-2">
            Your account (<b>{email}</b>) has been created, but it is waiting for admin approval.
          </p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 text-left">
          <b>What to do next:</b>
          <ol className="list-decimal ml-4 mt-1 space-y-0.5">
            <li>Go to the gym counter</li>
            <li>Show your member code or QR</li>
            <li>Complete your payment</li>
            <li>Admin will approve your account</li>
            <li>You can then login and access your portal</li>
          </ol>
        </div>
        <button onClick={logout} className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-lg font-medium">
          Logout
        </button>
      </div>
    </div>
  )
}

function ExpiredScreen({ email, member }: { email: string; member: any }) {
  async function logout() { await supabase.auth.signOut() }
  return (
    <div className="min-h-screen bg-[#F3F6F6] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#DDE6E6] p-8 max-w-md w-full text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-100 flex items-center justify-center">
          <AlertTriangle className="w-8 h-8 text-red-600" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-[#0F2A2E]">Membership expired</h1>
          <p className="text-sm text-slate-600 mt-2">
            Your membership expired on <b>{member.expiry_date}</b>.
          </p>
          <p className="text-xs text-slate-500 mt-1">Account: {email}</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs text-red-900 text-left">
          <b>How to renew:</b>
          <ol className="list-decimal ml-4 mt-1 space-y-0.5">
            <li>Visit the gym front desk</li>
            <li>Show your member code: <b>{member.member_code}</b></li>
            <li>Pay the renewal fee</li>
            <li>Cashier will send a renewal request</li>
            <li>Admin approves — then you can login again</li>
          </ol>
        </div>
        <button onClick={logout} className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-lg font-medium">
          Logout
        </button>
      </div>
    </div>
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