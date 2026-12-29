import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Users, Clock, AlertTriangle, TrendingUp, CheckCircle, Package, CreditCard, ArrowRight, ShieldAlert } from 'lucide-react'
import { supabase } from '../supabase'
import { Card, Badge, Spinner } from '../components/ui'

interface Stats {
    active: number
    expired: number
    expiring: number
    sales: number
    members: number
    checkinsToday: number
    products: number
    lowStock: number
    expensesToday: number
    paymentsToday: number
    pendingApprovals: number
}

export default function Dashboard({ role }: { role: string }) {
    if (role === 'member') return <MemberDashboard />
    return <StaffDashboard role={role} />
}

/* ================= MEMBER DASHBOARD ================= */
function MemberDashboard() {
    const [member, setMember] = useState<any>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        (async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) { setLoading(false); return }
            const { data: m } = await supabase.from('members').select('*').eq('user_id', user.id).maybeSingle()
            setMember(m)
            setLoading(false)
        })()
    }, [])

    if (loading) return <div className="p-8"><Spinner /></div>

    if (!member) {
        return (
            <div className="min-h-screen bg-[#F3F6F6] p-8">
                <Card className="max-w-2xl p-6">
                    <h1 className="text-lg font-semibold text-[#0F2A2E]">Welcome!</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Your account is not linked to a member profile yet. Please contact the front desk or scan the gym registration QR.
                    </p>
                </Card>
            </div>
        )
    }

    const daysLeft = Math.ceil((new Date(member.expiry_date).getTime() - Date.now()) / 86400000)
    const isExpired = daysLeft < 0
    const isExpiring = daysLeft >= 0 && daysLeft <= 7
    const pending = member.payment_status === 'pending'

    return (
        <div className="min-h-screen bg-[#F3F6F6] text-[#0F2A2E]">
            <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-6">
                <header>
                    <h1 className="text-2xl font-semibold tracking-tight">Hi, {member.full_name}</h1>
                    <p className="text-sm text-slate-500 mt-1">Your membership overview</p>
                </header>

                {pending && (
                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex gap-3">
                        <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-medium text-amber-900">Payment pending</p>
                            <p className="text-sm text-amber-800 mt-1">
                                Please show your QR at the counter to complete your payment.
                            </p>
                        </div>
                    </div>
                )}

                <div className="grid sm:grid-cols-3 gap-4">
                    <InfoCard label="Status" value={isExpired ? 'Expired' : isExpiring ? 'Expiring soon' : 'Active'}
                        tone={isExpired ? 'red' : isExpiring ? 'amber' : 'teal'}
                        icon={isExpired ? <AlertTriangle className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />} />
                    <InfoCard label="Days remaining" value={isExpired ? '0' : daysLeft}
                        tone={isExpiring ? 'amber' : 'teal'}
                        icon={<Clock className="w-5 h-5" />} />
                    <InfoCard label="Remaining sessions" value={member.remaining_sessions ?? 0}
                        icon={<Users className="w-5 h-5" />} />
                </div>

                <Card className="p-6 flex items-center justify-between gap-4 flex-wrap">
                    <div>
                        <p className="text-xs uppercase tracking-wider text-slate-500">Member code</p>
                        <p className="text-lg font-semibold">{member.member_code}</p>
                        <p className="text-sm text-slate-500 mt-2">Expiry: {member.expiry_date}</p>
                    </div>
                    <Link to="/portal" className="inline-flex items-center gap-2 bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-lg font-medium">
                        Open My Portal <ArrowRight className="w-4 h-4" />
                    </Link>
                </Card>
            </div>
        </div>
    )
}

/* ================= STAFF DASHBOARD ================= */
function StaffDashboard({ role }: { role: string }) {
    const [stats, setStats] = useState<Stats>({
        active: 0, expired: 0, expiring: 0, sales: 0,
        members: 0, checkinsToday: 0, products: 0, lowStock: 0,
        expensesToday: 0, paymentsToday: 0, pendingApprovals: 0,
    })
    const [recentPayments, setRecentPayments] = useState<any[]>([])
    const [recentCheckins, setRecentCheckins] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        (async () => {
            const today = new Date().toISOString().slice(0, 10)
            const { data: members } = await supabase.from('members').select('status, expiry_date, full_name, member_code')
            const { data: pays } = await supabase.from('payments').select('*').eq('voided', false).order('created_at', { ascending: false })
            const { data: products } = await supabase.from('products').select('stock, name')
            const { data: checkins } = await supabase.from('checkins').select('*, members(full_name)').order('created_at', { ascending: false }).limit(5)
            const { data: checkinsToday } = await supabase.from('checkins').select('id').gte('created_at', today)
            const { data: expensesToday } = await supabase.from('expenses').select('amount').gte('created_at', today)
            const { count: pendingCount } = await supabase.from('pending_approvals').select('*', { count: 'exact', head: true }).eq('status', 'pending')

            const ms = members ?? []
            const ps = pays ?? []
            const prods = products ?? []
            const todayPays = ps.filter(p => p.created_at?.startsWith(today))

            setStats({
                active: ms.filter(m => m.status === 'active').length,
                expired: ms.filter(m => new Date(m.expiry_date) < new Date()).length,
                expiring: ms.filter(m => {
                    const d = (new Date(m.expiry_date).getTime() - Date.now()) / 86400000
                    return d > 0 && d <= 7
                }).length,
                sales: ps.reduce((s, p) => s + Number(p.amount), 0),
                members: ms.length,
                checkinsToday: (checkinsToday ?? []).length,
                products: prods.length,
                lowStock: prods.filter(p => p.stock < 10).length,
                expensesToday: (expensesToday ?? []).reduce((s, e) => s + Number(e.amount), 0),
                paymentsToday: todayPays.reduce((s, p) => s + Number(p.amount), 0),
                pendingApprovals: pendingCount ?? 0,
            })
            setRecentPayments(ps.slice(0, 5))
            setRecentCheckins(checkins ?? [])
            setLoading(false)
        })()
    }, [])

    const isStaff = role === 'admin' || role === 'cashier'
    const isAdmin = role === 'admin'
    const show = (v: string | number) => (loading ? '—' : v)
    const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`
    const when = (d: string) => new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

    return (
        <div className="min-h-screen bg-[#F3F6F6] text-[#0F2A2E] tabular-nums">
            <header className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex flex-wrap items-end justify-between gap-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                    </p>
                </div>
                {isStaff && (
                    <div className="sm:text-right">
                        <p className="text-sm text-slate-500">Today's sales (approved)</p>
                        <p className="text-3xl font-semibold tracking-tight text-teal-700">{show(peso(stats.paymentsToday))}</p>
                        <p className="text-sm text-slate-500">Expenses {show(peso(stats.expensesToday))}</p>
                    </div>
                )}
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-8 pb-10 space-y-6">
                {isAdmin && stats.pendingApprovals > 0 && (
                    <Link to="/admin" className="block bg-amber-50 border border-amber-300 rounded-xl p-4 hover:bg-amber-100 transition">
                        <div className="flex items-center justify-between flex-wrap gap-3">
                            <div className="flex items-center gap-3">
                                <ShieldAlert className="w-6 h-6 text-amber-600" />
                                <div>
                                    <p className="font-semibold text-amber-900">
                                        {stats.pendingApprovals} pending approval{stats.pendingApprovals > 1 ? 's' : ''}
                                    </p>
                                    <p className="text-sm text-amber-800">Transactions are waiting for your review</p>
                                </div>
                            </div>
                            <span className="text-amber-700 font-medium inline-flex items-center gap-1">
                                Review <ArrowRight className="w-4 h-4" />
                            </span>
                        </div>
                    </Link>
                )}

                <div className="bg-white rounded-xl border border-[#DDE6E6] shadow-sm grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
                    <Stat label="Active members" value={show(stats.active)} sub={`${stats.members} total`} dot="bg-teal-600" />
                    <Stat label="Expiring soon" value={show(stats.expiring)} sub="Within 7 days" dot="bg-amber-500" />
                    <Stat label="Expired" value={show(stats.expired)} sub="Need renewal" dot="bg-red-600" />
                    <Stat label="Total sales" value={show(peso(stats.sales))} sub="All time (approved)" dot="bg-slate-500" />
                </div>

                {isStaff && (
                    <div className="grid sm:grid-cols-2 gap-4">
                        <div className="flex items-center justify-between rounded-xl border border-[#DDE6E6] bg-white px-5 py-4">
                            <p className="text-sm text-slate-600 flex items-center gap-2"><CheckCircle className="w-4 h-4 text-teal-600" /> Check-ins today</p>
                            <p className="text-xl font-semibold">{show(stats.checkinsToday)}</p>
                        </div>
                        <div className={`flex items-center justify-between rounded-xl border px-5 py-4 ${stats.lowStock > 0 ? 'bg-amber-50 border-amber-300' : 'bg-white border-[#DDE6E6]'}`}>
                            <p className={`text-sm flex items-center gap-2 ${stats.lowStock > 0 ? 'text-amber-900' : 'text-slate-600'}`}>
                                <Package className={`w-4 h-4 ${stats.lowStock > 0 ? 'text-amber-600' : 'text-slate-400'}`} /> Low stock items
                            </p>
                            <p className={`text-xl font-semibold ${stats.lowStock > 0 ? 'text-amber-800' : ''}`}>{show(stats.lowStock)}</p>
                        </div>
                    </div>
                )}

                <Card className="p-5">
                    <h2 className="font-semibold mb-2">Recent activity</h2>
                    {loading ? (
                        <Spinner label="Loading activity…" />
                    ) : recentPayments.length === 0 && recentCheckins.length === 0 ? (
                        <p className="text-sm text-slate-500">No activity yet.</p>
                    ) : (
                        <ul className="divide-y divide-[#DDE6E6]">
                            {recentPayments.slice(0, 3).map(p => (
                                <li key={`p-${p.id}`} className="flex items-center gap-3 py-3">
                                    <span className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-teal-50 text-teal-700">
                                        <CreditCard className="w-4 h-4" />
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium truncate capitalize">{p.type} payment</p>
                                        <p className="text-xs text-slate-500">{p.method}, {when(p.created_at)}</p>
                                    </div>
                                    <span className="text-sm font-semibold">{peso(Number(p.amount))}</span>
                                </li>
                            ))}
                            {recentCheckins.slice(0, 3).map(c => (
                                <li key={`c-${c.id}`} className="flex items-center gap-3 py-3">
                                    <span className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-slate-100 text-slate-600">
                                        <CheckCircle className="w-4 h-4" />
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium truncate">{c.members?.full_name ?? 'Member'} checked in</p>
                                        <p className="text-xs text-slate-500">Via {c.type}, {when(c.created_at)}</p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </main>
        </div>
    )
}

function Stat({ label, value, sub, dot }: any) {
    return (
        <div className="bg-white p-5">
            <p className="flex items-center gap-2 text-sm text-slate-600">
                <span className={`w-2 h-2 rounded-full ${dot}`} />{label}
            </p>
            <p className="text-3xl font-semibold tracking-tight mt-2">{value}</p>
            <p className="text-xs text-slate-500 mt-1">{sub}</p>
        </div>
    )
}

function InfoCard({ label, value, tone, icon }: { label: string; value: any; tone?: 'red' | 'amber' | 'teal'; icon?: React.ReactNode }) {
    const cls =
        tone === 'red' ? 'text-red-600' :
            tone === 'amber' ? 'text-amber-600' :
                tone === 'teal' ? 'text-teal-700' : 'text-[#0F2A2E]'
    const iconCls =
        tone === 'red' ? 'text-red-500 bg-red-50' :
            tone === 'amber' ? 'text-amber-500 bg-amber-50' :
                tone === 'teal' ? 'text-teal-600 bg-teal-50' : 'text-slate-500 bg-slate-50'
    return (
        <div className="bg-white border border-[#DDE6E6] rounded-xl p-5 flex items-start justify-between">
            <div>
                <p className="text-xs uppercase tracking-wider text-slate-500">{label}</p>
                <p className={`text-2xl font-semibold mt-1 ${cls}`}>{value}</p>
            </div>
            {icon && <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${iconCls}`}>{icon}</div>}
        </div>
    )
}