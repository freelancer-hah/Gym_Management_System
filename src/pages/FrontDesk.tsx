import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export default function FrontDesk() {
    const [tab, setTab] = useState<'register' | 'renew' | 'checkin' | 'walkin' | 'pending' | 'orders'>('register')

    const tabs: { id: typeof tab; label: string }[] = [
        { id: 'register', label: 'Register' },
        { id: 'renew', label: 'Renew' },
        { id: 'checkin', label: 'Check-in' },
        { id: 'walkin', label: 'Walk-in' },
        { id: 'pending', label: 'Pending payments' },
        { id: 'orders', label: 'Pending orders' },
    ]

    return (
        <div className="p-6 space-y-4">
            <h1 className="text-2xl font-bold">Front Desk</h1>
            <div className="flex gap-2 flex-wrap">
                {tabs.map(t => (
                    <button
                        key={t.id}
                        onClick={() => setTab(t.id)}
                        className={`px-4 py-2 rounded ${tab === t.id ? 'bg-teal-700 text-white' : 'bg-white border border-[#DDE6E6]'}`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>
            {tab === 'register' && <Register />}
            {tab === 'renew' && <Renew />}
            {tab === 'checkin' && <CheckIn />}
            {tab === 'walkin' && <WalkIn />}
            {tab === 'pending' && <PendingPayments />}
            {tab === 'orders' && <PendingOrders />}
        </div>
    )
}

/* ================= REGISTER ================= */
function Register() {
    const [plans, setPlans] = useState<any[]>([])
    const [form, setForm] = useState({ full_name: '', phone: '', plan_id: '', method: 'cash', gcash_ref: '' })
    const [msg, setMsg] = useState('')

    useEffect(() => {
        supabase.from('plans').select('*').eq('active', true).then(({ data }) => setPlans(data ?? []))
    }, [])

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        setMsg('')
        const plan = plans.find(p => p.id === Number(form.plan_id))
        if (!plan) return setMsg('Select plan')

        const code = 'M' + Date.now().toString().slice(-8)
        const expiry = new Date(Date.now() + plan.duration_days * 86400000).toISOString().slice(0, 10)

        const { data: m, error } = await supabase.from('members').insert({
            member_code: code,
            full_name: form.full_name,
            phone: form.phone,
            plan_id: plan.id,
            expiry_date: expiry,
            status: 'active',
            payment_status: 'paid',
        }).select().single()
        if (error) return setMsg(error.message)

        const receipt = 'R' + Date.now()
        const { error: pe } = await supabase.from('payments').insert({
            member_id: m.id,
            type: 'registration',
            amount: plan.price,
            method: form.method,
            gcash_ref: form.gcash_ref || null,
            receipt_no: receipt,
        })
        if (pe) return setMsg(pe.message)

        setMsg(`Registered ${m.full_name} | Code: ${code} | Receipt: ${receipt} | ₱${plan.price}`)
        setForm({ full_name: '', phone: '', plan_id: '', method: 'cash', gcash_ref: '' })
    }

    return (
        <form onSubmit={submit} className="bg-white p-6 rounded-xl space-y-3 max-w-lg border border-[#DDE6E6]">
            <h2 className="font-semibold">New Member Registration</h2>
            <input className="border p-2 w-full rounded" placeholder="Full Name" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required />
            <input className="border p-2 w-full rounded" placeholder="Phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
            <select className="border p-2 w-full rounded" value={form.plan_id} onChange={e => setForm({ ...form, plan_id: e.target.value })} required>
                <option value="">Select Plan</option>
                {plans.map(p => <option key={p.id} value={p.id}>{p.name} — ₱{p.price} / {p.duration_days}d</option>)}
            </select>
            <select className="border p-2 w-full rounded" value={form.method} onChange={e => setForm({ ...form, method: e.target.value })}>
                <option value="cash">Cash</option>
                <option value="gcash">GCash</option>
            </select>
            {form.method === 'gcash' && (
                <input className="border p-2 w-full rounded" placeholder="GCash Ref#" value={form.gcash_ref} onChange={e => setForm({ ...form, gcash_ref: e.target.value })} />
            )}
            <button className="bg-teal-700 text-white px-4 py-2 rounded">Register & Pay</button>
            {msg && <p className="text-sm text-green-700">{msg}</p>}
        </form>
    )
}

/* ================= RENEW ================= */
function Renew() {
    const [q, setQ] = useState('')
    const [members, setMembers] = useState<any[]>([])
    const [msg, setMsg] = useState('')

    async function search() {
        const { data } = await supabase
            .from('members')
            .select('*, plans(*)')
            .or(`full_name.ilike.%${q}%,member_code.ilike.%${q}%`)
        setMembers(data ?? [])
    }

    async function renew(m: any) {
        const price = m.plans?.price ?? 1200
        const days = m.plans?.duration_days ?? 30
        const base = new Date(m.expiry_date) > new Date() ? new Date(m.expiry_date) : new Date()
        const newExpiry = new Date(base.getTime() + days * 86400000).toISOString().slice(0, 10)

        await supabase.from('members').update({ expiry_date: newExpiry, status: 'active' }).eq('id', m.id)
        await supabase.from('payments').insert({
            member_id: m.id, type: 'renewal', amount: price,
            method: 'cash', receipt_no: 'R' + Date.now(),
        })
        setMsg(`Renewed ${m.full_name} to ${newExpiry}`)
        search()
    }

    return (
        <div className="bg-white p-6 rounded-xl space-y-3 max-w-2xl border border-[#DDE6E6]">
            <div className="flex gap-2">
                <input className="border p-2 flex-1 rounded" placeholder="Search name or code" value={q} onChange={e => setQ(e.target.value)} />
                <button onClick={search} className="bg-teal-700 text-white px-4 rounded">Search</button>
            </div>
            {msg && <p className="text-green-700 text-sm">{msg}</p>}
            {members.map(m => (
                <div key={m.id} className="border p-3 rounded flex justify-between items-center">
                    <div>
                        <b>{m.full_name}</b> <span className="text-xs text-slate-500">{m.member_code}</span><br />
                        <span className="text-sm">Expiry: {m.expiry_date} — {m.status}</span>
                    </div>
                    <button onClick={() => renew(m)} className="bg-green-600 text-white px-3 py-1 rounded">Renew</button>
                </div>
            ))}
        </div>
    )
}

/* ================= CHECK-IN ================= */
function CheckIn() {
    const [code, setCode] = useState('')
    const [msg, setMsg] = useState('')

    async function checkin(type: 'qr' | 'fingerprint' | 'manual') {
        setMsg('')
        const { data: m } = await supabase.from('members').select('*').eq('member_code', code).single()
        if (!m) return setMsg('Member not found')
        if (new Date(m.expiry_date) < new Date()) return setMsg(`Expired: ${m.full_name}`)
        await supabase.from('checkins').insert({ member_id: m.id, type })
        setMsg(`Checked in: ${m.full_name} (${type})`)
    }

    return (
        <div className="bg-white p-6 rounded-xl space-y-3 max-w-lg border border-[#DDE6E6]">
            <input className="border p-2 w-full rounded" placeholder="Member Code (QR payload)" value={code} onChange={e => setCode(e.target.value)} />
            <div className="flex gap-2">
                <button onClick={() => checkin('qr')} className="bg-teal-700 text-white px-4 py-2 rounded">Scan QR (mock)</button>
                <button onClick={() => checkin('fingerprint')} className="bg-purple-600 text-white px-4 py-2 rounded">Fingerprint (mock)</button>
            </div>
            {msg && <p className="text-sm">{msg}</p>}
        </div>
    )
}

/* ================= WALK-IN ================= */
function WalkIn() {
    const [form, setForm] = useState({ amount: '', method: 'cash', ref: '' })
    const [msg, setMsg] = useState('')

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        await supabase.from('payments').insert({
            type: 'walkin',
            amount: Number(form.amount),
            method: form.method,
            gcash_ref: form.ref || null,
            receipt_no: 'W' + Date.now(),
        })
        setMsg(`Walk-in ₱${form.amount} (${form.method})`)
        setForm({ amount: '', method: 'cash', ref: '' })
    }

    return (
        <form onSubmit={submit} className="bg-white p-6 rounded-xl space-y-3 max-w-lg border border-[#DDE6E6]">
            <h2 className="font-semibold">Walk-in</h2>
            <input className="border p-2 w-full rounded" type="number" placeholder="Amount" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
            <select className="border p-2 w-full rounded" value={form.method} onChange={e => setForm({ ...form, method: e.target.value })}>
                <option value="cash">Cash</option>
                <option value="gcash">GCash</option>
            </select>
            {form.method === 'gcash' && (
                <input className="border p-2 w-full rounded" placeholder="GCash Ref#" value={form.ref} onChange={e => setForm({ ...form, ref: e.target.value })} />
            )}
            <button className="bg-teal-700 text-white px-4 py-2 rounded">Save Walk-in</button>
            {msg && <p className="text-green-700 text-sm">{msg}</p>}
        </form>
    )
}

/* ================= PENDING PAYMENTS (member registration) ================= */
function PendingPayments() {
    const [members, setMembers] = useState<any[]>([])
    const [msg, setMsg] = useState('')
    const [refs, setRefs] = useState<Record<string, string>>({})

    async function load() {
        const { data } = await supabase
            .from('members')
            .select('*, plans(*)')
            .eq('payment_status', 'pending')
            .order('created_at', { ascending: false })
        setMembers(data ?? [])
    }
    useEffect(() => { load() }, [])

    async function confirm(m: any, method: 'cash' | 'gcash') {
        setMsg('')
        const ref = refs[m.id] || null
        if (method === 'gcash' && !ref) return setMsg('GCash reference number is required')
        const { data, error } = await supabase.rpc('confirm_member_payment', {
            p_member_id: m.id,
            p_method: method,
            p_gcash_ref: ref,
        })
        if (error) return setMsg(error.message)
        setMsg(`Payment confirmed — Receipt: ${data.receipt_no} | ₱${data.amount}`)
        load()
    }

    return (
        <div className="bg-white p-6 rounded-xl space-y-3 max-w-3xl border border-[#DDE6E6]">
            <h2 className="font-semibold">Pending Payments</h2>
            {msg && <p className="text-sm text-green-700">{msg}</p>}
            {members.length === 0 && <p className="text-sm text-slate-500">No pending payments.</p>}
            {members.map(m => (
                <div key={m.id} className="border p-3 rounded flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1">
                        <b>{m.full_name}</b>
                        <div className="text-xs text-slate-500">
                            {m.member_code} · {m.plans?.name} · ₱{m.plans?.price} · exp {m.expiry_date}
                        </div>
                    </div>
                    <input
                        className="border p-1.5 rounded text-sm w-40"
                        placeholder="GCash Ref (optional)"
                        value={refs[m.id] || ''}
                        onChange={e => setRefs({ ...refs, [m.id]: e.target.value })}
                    />
                    <div className="flex gap-1">
                        <button onClick={() => confirm(m, 'cash')} className="bg-teal-700 text-white px-3 py-1.5 rounded text-sm">Cash</button>
                        <button onClick={() => confirm(m, 'gcash')} className="bg-blue-600 text-white px-3 py-1.5 rounded text-sm">GCash</button>
                    </div>
                </div>
            ))}
        </div>
    )
}

/* ================= PENDING PRODUCT ORDERS ================= */
function PendingOrders() {
    const [orders, setOrders] = useState<any[]>([])
    const [msg, setMsg] = useState('')

    async function load() {
        const { data } = await supabase
            .from('product_orders')
            .select('*, members(full_name, member_code), products(name, price)')
            .eq('status', 'pending')
            .order('created_at', { ascending: false })
        setOrders(data ?? [])
    }
    useEffect(() => { load() }, [])

    async function confirm(id: number) {
        setMsg('')
        const { data, error } = await supabase.rpc('confirm_product_order', { p_order_id: id })
        if (error) return setMsg(error.message)
        setMsg(`Payment confirmed — Receipt: ${data.receipt_no} | ₱${data.total}`)
        load()
    }

    return (
        <div className="bg-white p-6 rounded-xl space-y-3 max-w-3xl border border-[#DDE6E6]">
            <h2 className="font-semibold">Pending Product Orders</h2>
            {msg && <p className="text-sm text-green-700">{msg}</p>}
            {orders.length === 0 && <p className="text-sm text-slate-500">No pending orders.</p>}
            {orders.map(o => (
                <div key={o.id} className="border p-3 rounded flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1">
                        <b>{o.members?.full_name ?? 'Member'}</b>
                        <div className="text-xs text-slate-500">
                            {o.members?.member_code} · {o.products?.name} ×{o.qty} · ₱{o.total} · {o.receipt_no}
                        </div>
                    </div>
                    <button
                        onClick={() => confirm(o.id)}
                        className="bg-teal-700 text-white px-3 py-1.5 rounded text-sm"
                    >
                        Confirm Cash Payment
                    </button>
                </div>
            ))}
        </div>
    )
}