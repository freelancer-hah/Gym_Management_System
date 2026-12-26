import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { Link } from 'react-router-dom'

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
}

export default function Dashboard({ role }: { role: string }) {
    // Member ko alag view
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
            const { data: m } = await supabase
                .from('members').select('*').eq('user_id', user.id).maybeSingle()
            setMember(m)
            setLoading(false)
        })()
    }, [])

    if (loading) return <div className="p-8 text-slate-500">Loading…</div>

    if (!member) {
        return (
            <div className="min-h-screen bg-[#F3F6F6] p-8">
                <div className="max-w-2xl bg-white border border-[#DDE6E6] rounded-xl p-6">
                    <h1 className="text-lg font-semibold text-[#0F2A2E]">Welcome!</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Aapka account abhi kisi member profile se linked nahi hai. Front desk par rabta karein ya gym registration QR scan karein.
                    </p>
                </div>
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
                    <h1 className="text-2xl font-semibold tracking-tight">Hi, {member.full_name} 👋</h1>
                    <p className="text-sm text-slate-500 mt-1">Yeh aapka membership overview hai</p>
                </header>

                {pending && (
                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-4">
                        <p className="font-medium text-amber-900">⏳ Payment pending</p>
                        <p className="text-sm text-amber-800 mt-1">
                            Counter par apna QR dikha kar payment complete karein.
                        </p>
                    </div>
                )}

                <div className="grid sm:grid-cols-3 gap-4">
                    <InfoCard label="Status" value={
                        isExpired ? 'Expired' : isExpiring ? 'Expiring soon' : 'Active'
                    } tone={isExpired ? 'red' : isExpiring ? 'amber' : 'teal'} />
                    <InfoCard label="Days remaining" value={isExpired ? '0' : daysLeft} tone={isExpiring ? 'amber' : 'teal'} />
                    <InfoCard label="Remaining sessions" value={member.remaining_sessions ?? 0} />
                </div>

                <div className="bg-white border border-[#DDE6E6] rounded-xl p-6 flex items-center justify-between gap-4">
                    <div>
                        <p className="text-xs uppercase tracking-wider text-slate-500">Member code</p>
                        <p className="text-lg font-semibold">{member.member_code}</p>
                        <p className="text-sm text-slate-500 mt-2">Expiry: {member.expiry_date}</p>
                    </div>
                    <Link to="/portal" className="bg-teal-700 hover:bg-teal-800 text-white px-4 py-2.5 rounded-lg font-medium">
                        Open My Portal →
                    </Link>
                </div>
            </div>
        </div>
    )
}

/* ================= STAFF DASHBOARD ================= */
function StaffDashboard({ role }: { role: string }) {
    const [stats, setStats] = useState<Stats>({
        active: 0, expired: 0, expiring: 0, sales: 0,
        members: 0, checkinsToday: 0, products: 0, lowStock: 0,
        expensesToday: 0, paymentsToday: 0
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
            })
            setRecentPayments(ps.slice(0, 5))
            setRecentCheckins(checkins ?? [])
            setLoading(false)
        })()
    }, [])

    const isStaff = role === 'admin' || role === 'cashier'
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
                        <p className="text-sm text-slate-500">Today's sales</p>
                        <p className="text-3xl font-semibold tracking-tight text-teal-700">{show(peso(stats.paymentsToday))}</p>
                        <p className="text-sm text-slate-500">Expenses {show(peso(stats.expensesToday))}</p>
                    </div>
                )}
            </header>

            <main className="max-w-7xl mx-auto px-4 sm:px-8 pb-10 space-y-6">
                <div className="bg-white rounded-xl border border-[#DDE6E6] shadow-sm grid grid-cols-2 lg:grid-cols-4 gap-px overflow-hidden">
                    <Stat label="Active members" value={show(stats.active)} sub={`${stats.members} total`} dot="bg-teal-600" />
                    <Stat label="Expiring soon" value={show(stats.expiring)} sub="Within 7 days" dot="bg-amber-500" />
                    <Stat label="Expired" value={show(stats.expired)} sub="Need renewal" dot="bg-red-600" />
                    <Stat label="Total sales" value={show(peso(stats.sales))} sub="All time" dot="bg-slate-500" />
                </div>

                {isStaff && (
                    <div className="grid sm:grid-cols-2 gap-4">
                        <div className="flex items-center justify-between rounded-xl border border-[#DDE6E6] bg-white px-5 py-4">
                            <p className="text-sm text-slate-600">Check-ins today</p>
                            <p className="text-xl font-semibold">{show(stats.checkinsToday)}</p>
                        </div>
                        <div className={`flex items-center justify-between rounded-xl border px-5 py-4 ${stats.lowStock > 0 ? 'bg-amber-50 border-amber-300' : 'bg-white border-[#DDE6E6]'}`}>
                            <p className={`text-sm ${stats.lowStock > 0 ? 'text-amber-900' : 'text-slate-600'}`}>Low stock items</p>
                            <p className={`text-xl font-semibold ${stats.lowStock > 0 ? 'text-amber-800' : ''}`}>{show(stats.lowStock)}</p>
                        </div>
                    </div>
                )}

                <section className="bg-white rounded-xl border border-[#DDE6E6] p-5">
                    <h2 className="font-semibold mb-2">Recent activity</h2>
                    {loading ? (
                        <p className="text-sm text-slate-500">Loading activity…</p>
                    ) : recentPayments.length === 0 && recentCheckins.length === 0 ? (
                        <p className="text-sm text-slate-500">No activity yet.</p>
                    ) : (
                        <ul className="divide-y divide-[#DDE6E6]">
                            {recentPayments.slice(0, 3).map(p => (
                                <li key={`p-${p.id}`} className="flex items-center gap-3 py-3">
                                    <span className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-teal-50 text-teal-700">💳</span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium truncate capitalize">{p.type} payment</p>
                                        <p className="text-xs text-slate-500">{p.method}, {when(p.created_at)}</p>
                                    </div>
                                    <span className="text-sm font-semibold">{peso(Number(p.amount))}</span>
                                </li>
                            ))}
                            {recentCheckins.slice(0, 3).map(c => (
                                <li key={`c-${c.id}`} className="flex items-center gap-3 py-3">
                                    <span className="w-9 h-9 shrink-0 rounded-lg flex items-center justify-center bg-slate-100 text-slate-600">✅</span>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium truncate">{c.members?.full_name ?? 'Member'} checked in</p>
                                        <p className="text-xs text-slate-500">Via {c.type}, {when(c.created_at)}</p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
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

function InfoCard({ label, value, tone }: { label: string; value: any; tone?: 'red' | 'amber' | 'teal' }) {
    const cls =
        tone === 'red' ? 'text-red-600' :
            tone === 'amber' ? 'text-amber-600' :
                tone === 'teal' ? 'text-teal-700' : 'text-[#0F2A2E]'
    return (
        <div className="bg-white border border-[#DDE6E6] rounded-xl p-5">
            <p className="text-xs uppercase tracking-wider text-slate-500">{label}</p>
            <p className={`text-2xl font-semibold mt-1 ${cls}`}>{value}</p>
        </div>
    )
}