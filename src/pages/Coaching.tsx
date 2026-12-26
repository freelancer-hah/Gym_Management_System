import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export default function Coaching() {
    const [packages, setPackages] = useState<any[]>([])
    const [members, setMembers] = useState<any[]>([])
    const [coaches, setCoaches] = useState<any[]>([])
    const [form, setForm] = useState({ member_id: '', package_id: '', coach_id: '' })
    const [msg, setMsg] = useState('')

    useEffect(() => {
        supabase.from('coaching_packages').select('*').eq('active', true).then(({ data }) => setPackages(data ?? []))
        supabase.from('members').select('*').then(({ data }) => setMembers(data ?? []))
        supabase.from('profiles').select('*').eq('role', 'coach').then(({ data }) => setCoaches(data ?? []))
    }, [])

    async function sell(e: React.FormEvent) {
        e.preventDefault(); setMsg('')
        const pkg = packages.find(p => p.id === Number(form.package_id))
        if (!pkg) return setMsg('Select package')
        const { data: s } = await supabase.from('settings').select('*').single()
        const coachPct = s?.coach_split_pct ?? 40
        const coachShare = (pkg.price * coachPct) / 100

        await supabase.from('members').update({
            remaining_sessions: pkg.sessions, coach_id: form.coach_id || null
        }).eq('id', form.member_id)

        await supabase.from('payments').insert({
            member_id: form.member_id, type: 'coaching', amount: pkg.price,
            method: 'cash', receipt_no: 'C' + Date.now()
        })

        setMsg(`✅ ${pkg.name} sold — ₱${pkg.price} | Coach share: ₱${coachShare.toFixed(2)} (${coachPct}%)`)
        setForm({ member_id: '', package_id: '', coach_id: '' })
    }

    return (
        <div className="p-6 space-y-4">
            <h1 className="text-2xl font-bold">Coaching</h1>
            <form onSubmit={sell} className="bg-white p-6 rounded-xl space-y-3 max-w-lg">
                <select className="border p-2 w-full rounded" value={form.member_id} onChange={e => setForm({ ...form, member_id: e.target.value })} required>
                    <option value="">Select Member</option>
                    {members.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                </select>
                <select className="border p-2 w-full rounded" value={form.coach_id} onChange={e => setForm({ ...form, coach_id: e.target.value })}>
                    <option value="">No Coach</option>
                    {coaches.map(c => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                </select>
                <select className="border p-2 w-full rounded" value={form.package_id} onChange={e => setForm({ ...form, package_id: e.target.value })} required>
                    <option value="">Select Package</option>
                    {packages.map(p => <option key={p.id} value={p.id}>{p.name} — ₱{p.price}</option>)}
                </select>
                <button className="bg-blue-600 text-white px-4 py-2 rounded">Sell Package</button>
                {msg && <p className="text-green-700 text-sm">{msg}</p>}
            </form>
        </div>
    )
}