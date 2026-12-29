import { useEffect, useState } from 'react'
import { Users, CheckCircle, XCircle, FileText, Shield } from 'lucide-react'
import { supabase } from '../supabase'
import { useToast } from '../components/Toast'
import { Card, PageHeader, Button, Badge, Spinner, EmptyState } from '../components/ui'

export default function Admin() {
    const [members, setMembers] = useState<any[]>([])
    const [payments, setPayments] = useState<any[]>([])
    const [approvals, setApprovals] = useState<any[]>([])
    const [audit, setAudit] = useState<any[]>([])
    const [tab, setTab] = useState<'members' | 'approvals' | 'void' | 'audit'>('members')
    const [loading, setLoading] = useState(true)
    const { toast } = useToast()

    async function load() {
        setLoading(true)
        const { data: m } = await supabase.from('members').select('*').order('expiry_date')
        setMembers(m ?? [])
        const { data: p } = await supabase.from('payments').select('*').order('created_at', { ascending: false })
        setPayments(p ?? [])
        const { data: ap } = await supabase
            .from('pending_approvals')
            .select('*, members(full_name, member_code), profiles:requested_by(full_name)')
            .order('created_at', { ascending: false })
        setApprovals(ap ?? [])
        const { data: a } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false })
        setAudit(a ?? [])
        setLoading(false)
    }
    useEffect(() => { load() }, [])

    async function voidPayment(id: number) {
        const reason = prompt('Void reason?') || ''
        await supabase.from('payments').update({ voided: true, void_reason: reason }).eq('id', id)
        await supabase.from('audit_logs').insert({ action: 'void_payment', entity: 'payments', entity_id: String(id), meta: { reason } })
        toast('Payment voided', 'success')
        load()
    }

    async function review(id: number, decision: 'approved' | 'rejected') {
        const reason = decision === 'rejected' ? prompt('Rejection reason?') || '' : null
        const { data, error } = await supabase.rpc('review_payment_request', {
            p_approval_id: id,
            p_decision: decision,
            p_reason: reason,
        })
        if (error) return toast(error.message, 'error')
        toast(decision === 'approved' ? `Approved — Receipt: ${data.receipt_no}` : 'Request rejected', decision === 'approved' ? 'success' : 'info')
        load()
    }

    const active = members.filter(m => m.status === 'active')
    const expired = members.filter(m => new Date(m.expiry_date) < new Date())
    const expiring = members.filter(m => {
        const d = (new Date(m.expiry_date).getTime() - Date.now()) / 86400000
        return d > 0 && d <= 7
    })
    const pendingApprovals = approvals.filter(a => a.status === 'pending')

    const tabs = [
        { id: 'members', label: 'Members', icon: <Users className="w-4 h-4" /> },
        { id: 'approvals', label: `Approvals (${pendingApprovals.length})`, icon: <CheckCircle className="w-4 h-4" /> },
        { id: 'void', label: 'Void', icon: <XCircle className="w-4 h-4" /> },
        { id: 'audit', label: 'Audit', icon: <FileText className="w-4 h-4" /> },
    ] as const

    return (
        <div className="p-6 space-y-6">
            <PageHeader title="Admin Panel" subtitle="Members, approvals, voids and audit log" />

            <div className="flex gap-2 flex-wrap">
                {tabs.map(t => (
                    <button
                        key={t.id}
                        onClick={() => setTab(t.id)}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${tab === t.id ? 'bg-teal-700 text-white shadow-sm' : 'bg-white border border-[#DDE6E6] text-slate-700 hover:bg-slate-50'
                            }`}
                    >
                        {t.icon}{t.label}
                    </button>
                ))}
            </div>

            {loading && <Spinner />}

            {!loading && tab === 'members' && (
                <div className="grid md:grid-cols-3 gap-4">
                    <Group title="Active" list={active} tone="green" />
                    <Group title="Expired" list={expired} tone="red" />
                    <Group title="Expiring (7d)" list={expiring} tone="amber" />
                </div>
            )}

            {!loading && tab === 'approvals' && (
                <Card className="p-5 space-y-3">
                    {approvals.length === 0 && (
                        <EmptyState icon={<Shield className="w-10 h-10" />} title="No approval requests" description="Cashier payments will appear here for review." />
                    )}
                    {approvals.map(a => (
                        <div key={a.id} className={`border border-[#DDE6E6] p-4 rounded-lg flex flex-col sm:flex-row sm:items-center gap-3 ${a.status === 'pending' ? '' : 'opacity-70'}`}>
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <b className="capitalize">{a.type}</b>
                                    <Badge tone={a.status === 'pending' ? 'amber' : a.status === 'approved' ? 'teal' : 'red'}>{a.status}</Badge>
                                </div>
                                <div className="text-sm text-slate-700">₱{Number(a.amount).toLocaleString()} · {a.method}{a.gcash_ref && ` · Ref: ${a.gcash_ref}`}</div>
                                <div className="text-xs text-slate-500 mt-1">
                                    {a.members?.full_name ?? 'Walk-in'} {a.members?.member_code && `(${a.members.member_code})`}
                                    {' · '}Requested by {a.profiles?.full_name ?? 'staff'} · {new Date(a.created_at).toLocaleString()}
                                </div>
                                {a.review_reason && <div className="text-xs text-slate-600 mt-1">Reason: {a.review_reason}</div>}
                            </div>
                            {a.status === 'pending' && (
                                <div className="flex gap-2">
                                    <Button variant="primary" onClick={() => review(a.id, 'approved')} icon={<CheckCircle className="w-4 h-4" />}>Approve</Button>
                                    <Button variant="danger" onClick={() => review(a.id, 'rejected')} icon={<XCircle className="w-4 h-4" />}>Reject</Button>
                                </div>
                            )}
                        </div>
                    ))}
                </Card>
            )}

            {!loading && tab === 'void' && (
                <Card className="p-5 space-y-2">
                    {payments.length === 0 && <EmptyState icon={<XCircle className="w-10 h-10" />} title="No payments yet" />}
                    {payments.map(p => (
                        <div key={p.id} className={`flex justify-between items-center p-3 border border-[#DDE6E6] rounded-lg ${p.voided ? 'opacity-50 line-through' : ''}`}>
                            <div>
                                <b>₱{Number(p.amount).toLocaleString()}</b> · <span className="capitalize">{p.type}</span> · {p.method} · {p.receipt_no}
                                <div className="text-xs text-slate-500">{new Date(p.created_at).toLocaleString()}</div>
                            </div>
                            {!p.voided && <Button variant="danger" onClick={() => voidPayment(p.id)}>Void</Button>}
                        </div>
                    ))}
                </Card>
            )}

            {!loading && tab === 'audit' && (
                <Card className="p-5 space-y-2">
                    {audit.length === 0 && <EmptyState icon={<FileText className="w-10 h-10" />} title="No audit entries" />}
                    {audit.map(a => (
                        <div key={a.id} className="border-b border-[#DDE6E6] py-2 text-sm">
                            <div className="flex items-center gap-2">
                                <Badge tone="blue">{a.action}</Badge>
                                <span className="text-slate-600">{a.entity}#{a.entity_id}</span>
                            </div>
                            <div className="text-xs text-slate-500 mt-1">{new Date(a.created_at).toLocaleString()} {a.meta && JSON.stringify(a.meta)}</div>
                        </div>
                    ))}
                </Card>
            )}
        </div>
    )
}

function Group({ title, list, tone }: { title: string; list: any[]; tone: 'green' | 'red' | 'amber' }) {
    const colors = {
        green: 'bg-green-50 border-green-200',
        red: 'bg-red-50 border-red-200',
        amber: 'bg-amber-50 border-amber-200',
    }
    return (
        <div className={`${colors[tone]} border rounded-xl p-4`}>
            <h2 className="font-semibold mb-3 flex items-center gap-2 text-[#0F2A2E]">
                {title} <Badge tone={tone}>{list.length}</Badge>
            </h2>
            {list.length === 0 && <p className="text-xs text-slate-500">No members</p>}
            {list.map(m => (
                <div key={m.id} className="bg-white p-2 rounded-lg mb-1.5 text-sm border border-[#DDE6E6]">
                    <b>{m.full_name}</b>
                    <div className="text-xs text-slate-500">{m.member_code} · exp {m.expiry_date}</div>
                </div>
            ))}
        </div>
    )
}