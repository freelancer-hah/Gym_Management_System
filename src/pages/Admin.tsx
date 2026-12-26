import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export default function Admin() {
    const [members, setMembers] = useState<any[]>([])
    const [payments, setPayments] = useState<any[]>([])
    const [audit, setAudit] = useState<any[]>([])
    const [tab, setTab] = useState<'members' | 'void' | 'audit'>('members')
    const today = new Date().toISOString().slice(0, 10)

    async function load() {
        const { data: m } = await supabase.from('members').select('*').order('expiry_date')
        setMembers(m ?? [])
        const { data: p } = await supabase.from('payments').select('*').order('created_at', { ascending: false })
        setPayments(p ?? [])
        const { data: a } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false })
        setAudit(a ?? [])
    }
    useEffect(() => { load() }, [])

    async function voidPayment(id: number) {
        const reason = prompt('Void reason?') || ''
        await supabase.from('payments').update({ voided: true, void_reason: reason }).eq('id', id)
        await supabase.from('audit_logs').insert({ action: 'void_payment', entity: 'payments', entity_id: String(id), meta: { reason } })
        load()
    }

    const active = members.filter(m => m.status === 'active')
    const expired = members.filter(m => new Date(m.expiry_date) < new Date())
    const expiring = members.filter(m => {
        const d = (new Date(m.expiry_date).getTime() - Date.now()) / 86400000
        return d > 0 && d <= 7
    })

    return (
        <div className="p-6 space-y-4">
            <h1 className="text-2xl font-bold">Admin</h1>
            <div className="flex gap-2">
                {(['members', 'void', 'audit'] as const).map(t => (
                    <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded ${tab === t ? 'bg-blue-600 text-white' : 'bg-white border'}`}>{t}</button>
                ))}
            </div>
            {tab === 'members' && (
                <div className="grid md:grid-cols-3 gap-4">
                    <Group title="Active" list={active} color="bg-green-50" />
                    <Group title="Expired" list={expired} color="bg-red-50" />
                    <Group title="Expiring (7d)" list={expiring} color="bg-yellow-50" />
                </div>
            )}
            {tab === 'void' && (
                <div className="bg-white rounded-xl p-4 space-y-2">
                    {payments.map(p => (
                        <div key={p.id} className={`flex justify-between items-center p-2 border-b ${p.voided ? 'opacity-50 line-through' : ''}`}>
                            <div><b>₱{p.amount}</b> · {p.type} · {p.method} · {p.receipt_no}<br /><span className="text-xs text-slate-500">{new Date(p.created_at).toLocaleString()}</span></div>
                            {!p.voided && <button onClick={() => voidPayment(p.id)} className="bg-red-600 text-white px-3 py-1 rounded">Void</button>}
                        </div>
                    ))}
                </div>
            )}
            {tab === 'audit' && (
                <div className="bg-white rounded-xl p-4 space-y-2">
                    {audit.map(a => (
                        <div key={a.id} className="border-b p-2 text-sm">
                            <b>{a.action}</b> · {a.entity}#{a.entity_id} <br />
                            <span className="text-xs text-slate-500">{new Date(a.created_at).toLocaleString()} {a.meta && JSON.stringify(a.meta)}</span>
                        </div>
                    ))}
                    {!audit.length && <p className="text-sm text-slate-500">No audit entries</p>}
                </div>
            )}
        </div>
    )
}

function Group({ title, list, color }: any) {
    return (
        <div className={`${color} p-4 rounded-xl`}>
            <h2 className="font-semibold mb-2">{title} ({list.length})</h2>
            {list.map((m: any) => <div key={m.id} className="bg-white p-2 rounded mb-1 text-sm"><b>{m.full_name}</b><br /><span className="text-xs text-slate-500">{m.member_code} · exp {m.expiry_date}</span></div>)}
        </div>
    )
}