import { useEffect, useState } from 'react'
import {
    Users, CheckCircle, XCircle, FileText, Shield, QrCode, Printer,
    Download, Search, Phone, Mail, Clock, Calendar, CreditCard,
    Package, CheckCircle2, ExternalLink, X
} from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import * as XLSX from 'xlsx'
import { supabase } from '../supabase'
import { useToast } from '../components/Toast'
import { Card, PageHeader, Button, Badge, Spinner, EmptyState } from '../components/ui'

export default function Admin() {
    const [members, setMembers] = useState<any[]>([])
    const [payments, setPayments] = useState<any[]>([])
    const [approvals, setApprovals] = useState<any[]>([])
    const [audit, setAudit] = useState<any[]>([])
    const [products, setProducts] = useState<any[]>([])
    const [tab, setTab] = useState<'members' | 'approvals' | 'void' | 'audit' | 'qrcodes'>('members')
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [filter, setFilter] = useState<'all' | 'active' | 'expiring' | 'expired'>('all')
    const [selectedMember, setSelectedMember] = useState<any>(null)
    const { toast } = useToast()

    async function load() {
        setLoading(true)
        const { data: m } = await supabase
            .from('members')
            .select('*, plans(*)')
            .order('expiry_date')
        setMembers(m ?? [])
        const { data: p } = await supabase.from('payments').select('*').order('created_at', { ascending: false })
        setPayments(p ?? [])
        const { data: ap } = await supabase
            .from('pending_approvals')
            .select('*, members(full_name, member_code, user_id), profiles:requested_by(full_name)')
            .order('created_at', { ascending: false })
        setApprovals(ap ?? [])
        const { data: a } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false })
        setAudit(a ?? [])
        const { data: pr } = await supabase.from('products').select('*').eq('active', true).order('name')
        setProducts(pr ?? [])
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
        toast(
            decision === 'approved'
                ? `Approved — Receipt: ${data.receipt_no} — Account activated`
                : 'Request rejected',
            decision === 'approved' ? 'success' : 'info'
        )
        load()
    }

    /* ============ EXCEL EXPORT ============ */
    function exportToExcel() {
        const data = filteredMembers.map(m => ({
            'Member Code': m.member_code ?? '',
            'Full Name': m.full_name ?? '',
            'Email': m.email ?? '',
            'Phone': m.phone ?? '',
            'Plan': m.plans?.name ?? '',
            'Start Date': m.start_date ?? '',
            'Expiry Date': m.expiry_date ?? '',
            'Days Left': getDaysLabel(m.expiry_date).text,
            'Status': m.status ?? '',
            'Payment Status': m.payment_status ?? '',
            'Remaining Sessions': Number(m.remaining_sessions ?? 0),
            'Photo URL': m.photo_url ?? '',
            'Created At': m.created_at
                ? new Date(m.created_at).toLocaleString('en-GB', {
                    day: '2-digit', month: 'short', year: 'numeric',
                    hour: '2-digit', minute: '2-digit'
                })
                : ''
        }))

        const worksheet = XLSX.utils.json_to_sheet(data)
        worksheet['!cols'] = [
            { wch: 14 }, { wch: 22 }, { wch: 28 }, { wch: 15 }, { wch: 12 },
            { wch: 14 }, { wch: 14 }, { wch: 18 }, { wch: 12 }, { wch: 16 },
            { wch: 18 }, { wch: 40 }, { wch: 22 },
        ]

        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Members')
        XLSX.writeFile(workbook, `members-${new Date().toISOString().slice(0, 10)}.xlsx`)
        toast(`Exported ${filteredMembers.length} members to Excel`, 'success')
    }

    /* ============ DAYS LEFT CALCULATION ============ */
    function getDaysLabel(expiryDate: string) {
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const exp = new Date(expiryDate)
        exp.setHours(0, 0, 0, 0)
        const diff = Math.round((exp.getTime() - today.getTime()) / 86400000)

        if (diff < 0) return { text: `Expired ${Math.abs(diff)}d ago`, tone: 'red' as const, days: diff }
        if (diff === 0) return { text: 'Expires today', tone: 'amber' as const, days: 0 }
        if (diff <= 7) return { text: `${diff} day${diff === 1 ? '' : 's'} left`, tone: 'amber' as const, days: diff }
        return { text: `${diff} days left`, tone: 'teal' as const, days: diff }
    }

    /* ============ FILTERING ============ */
    const filteredMembers = members.filter(m => {
        const q = search.trim().toLowerCase()
        const matchSearch =
            !q ||
            (m.full_name ?? '').toLowerCase().includes(q) ||
            (m.member_code ?? '').toLowerCase().includes(q) ||
            (m.email ?? '').toLowerCase().includes(q) ||
            (m.phone ?? '').toLowerCase().includes(q) ||
            (m.plans?.name ?? '').toLowerCase().includes(q)

        if (!matchSearch) return false
        if (filter === 'all') return true

        const days = getDaysLabel(m.expiry_date).days
        if (filter === 'active') return days >= 0 && m.status === 'active'
        if (filter === 'expiring') return days >= 0 && days <= 7
        if (filter === 'expired') return days < 0
        return true
    })

    const active = members.filter(m => getDaysLabel(m.expiry_date).days >= 0 && m.status === 'active')
    const expired = members.filter(m => getDaysLabel(m.expiry_date).days < 0)
    const expiring = members.filter(m => {
        const d = getDaysLabel(m.expiry_date).days
        return d >= 0 && d <= 7
    })
    const pendingApprovals = approvals.filter(a => a.status === 'pending')

    const tabs = [
        { id: 'members', label: 'Members', icon: <Users className="w-4 h-4" /> },
        { id: 'approvals', label: `Approvals (${pendingApprovals.length})`, icon: <CheckCircle className="w-4 h-4" /> },
        { id: 'void', label: 'Void', icon: <XCircle className="w-4 h-4" /> },
        { id: 'audit', label: 'Audit', icon: <FileText className="w-4 h-4" /> },
        { id: 'qrcodes', label: 'QR Codes', icon: <QrCode className="w-4 h-4" /> },
    ] as const

    return (
        <div className="p-6 space-y-6">
            <PageHeader title="Admin Panel" subtitle="Members, approvals, voids, audit and QR codes" />

            {/* Tabs */}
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

            {/* ============ MEMBERS TAB ============ */}
            {!loading && tab === 'members' && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <Card className="p-4">
                            <p className="text-xs text-slate-500 font-medium">Total Members</p>
                            <p className="text-2xl font-bold text-slate-900 mt-1">{members.length}</p>
                        </Card>
                        <Card className="p-4">
                            <p className="text-xs text-teal-600 font-medium">Active</p>
                            <p className="text-2xl font-bold text-teal-700 mt-1">{active.length}</p>
                        </Card>
                        <Card className="p-4">
                            <p className="text-xs text-amber-600 font-medium">Expiring Soon (7d)</p>
                            <p className="text-2xl font-bold text-amber-600 mt-1">{expiring.length}</p>
                        </Card>
                        <Card className="p-4">
                            <p className="text-xs text-red-600 font-medium">Expired</p>
                            <p className="text-2xl font-bold text-red-600 mt-1">{expired.length}</p>
                        </Card>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 justify-between items-start sm:items-center">
                        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                            <div className="relative">
                                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-teal-500 w-full sm:w-64"
                                    placeholder="Search name, code, email, phone..."
                                    value={search}
                                    onChange={e => setSearch(e.target.value)}
                                />
                            </div>
                            <div className="flex gap-1 bg-white border border-slate-200 rounded-xl p-1">
                                {(['all', 'active', 'expiring', 'expired'] as const).map(f => (
                                    <button
                                        key={f}
                                        onClick={() => setFilter(f)}
                                        className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition ${filter === f ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                                            }`}
                                    >
                                        {f}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <button
                            onClick={exportToExcel}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-semibold shadow-md shadow-teal-500/25 shrink-0"
                        >
                            <Download className="w-4 h-4" /> Export to Excel ({filteredMembers.length})
                        </button>
                    </div>

                    <Card className="overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                        <th className="px-4 py-3">Member</th>
                                        <th className="px-4 py-3">Contact</th>
                                        <th className="px-4 py-3">Plan</th>
                                        <th className="px-4 py-3">Start Date</th>
                                        <th className="px-4 py-3">Expiry Date</th>
                                        <th className="px-4 py-3">Days Left</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Payment</th>
                                        <th className="px-4 py-3">Sessions</th>
                                        <th className="px-4 py-3"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm">
                                    {filteredMembers.length === 0 && (
                                        <tr>
                                            <td colSpan={10} className="px-4 py-10 text-center text-slate-400">
                                                No members found matching your filter.
                                            </td>
                                        </tr>
                                    )}
                                    {filteredMembers.map(m => {
                                        const daysInfo = getDaysLabel(m.expiry_date)
                                        return (
                                            <tr
                                                key={m.id}
                                                onClick={() => setSelectedMember(m)}
                                                className="hover:bg-teal-50/40 transition cursor-pointer"
                                            >
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        {m.photo_url ? (
                                                            <img src={m.photo_url} alt={m.full_name} className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0" />
                                                        ) : (
                                                            <div className="w-10 h-10 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center font-semibold text-sm border border-teal-100 shrink-0">
                                                                {(m.full_name ?? '?').charAt(0).toUpperCase()}
                                                            </div>
                                                        )}
                                                        <div className="min-w-0">
                                                            <div className="font-semibold text-slate-900 truncate">{m.full_name}</div>
                                                            <div className="text-xs text-slate-500 font-mono">{m.member_code}</div>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3">
                                                    <div className="space-y-0.5 text-xs">
                                                        {m.email && (
                                                            <div className="flex items-center gap-1.5 text-slate-700">
                                                                <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                                                <span className="truncate max-w-[160px]">{m.email}</span>
                                                            </div>
                                                        )}
                                                        {m.phone && (
                                                            <div className="flex items-center gap-1.5 text-slate-500">
                                                                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                                                                <span>{m.phone}</span>
                                                            </div>
                                                        )}
                                                        {!m.email && !m.phone && <span className="text-slate-400">—</span>}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3">
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
                                                        {m.plans?.name ?? '—'}
                                                    </span>
                                                </td>

                                                <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{m.start_date ?? '—'}</td>
                                                <td className="px-4 py-3 text-xs text-slate-700 font-medium whitespace-nowrap">{m.expiry_date ?? '—'}</td>

                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold ${daysInfo.tone === 'red' ? 'bg-red-100 text-red-700' :
                                                            daysInfo.tone === 'amber' ? 'bg-amber-100 text-amber-700' :
                                                                'bg-teal-100 text-teal-700'
                                                        }`}>
                                                        <Clock className="w-3 h-3" />{daysInfo.text}
                                                    </span>
                                                </td>

                                                <td className="px-4 py-3">
                                                    <Badge tone={daysInfo.days < 0 ? 'red' : daysInfo.days <= 7 ? 'amber' : 'green'}>
                                                        {daysInfo.days < 0 ? 'Expired' : daysInfo.days <= 7 ? 'Expiring' : 'Active'}
                                                    </Badge>
                                                </td>

                                                <td className="px-4 py-3">
                                                    <Badge tone={m.payment_status === 'paid' ? 'teal' : 'amber'}>
                                                        {m.payment_status ?? 'pending'}
                                                    </Badge>
                                                </td>

                                                <td className="px-4 py-3 text-xs text-slate-700 font-medium">{m.remaining_sessions ?? 0}</td>

                                                <td className="px-4 py-3 text-right">
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); setSelectedMember(m) }}
                                                        className="text-xs text-teal-700 hover:underline font-semibold inline-flex items-center gap-1"
                                                    >
                                                        View <ExternalLink className="w-3 h-3" />
                                                    </button>
                                                </td>
                                            </tr>
                                        )
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            )}

            {/* ============ APPROVALS TAB ============ */}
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
                                {a.members?.user_id && a.status === 'pending' && (
                                    <div className="text-[10px] text-amber-700 mt-1">Member account will be activated upon approval</div>
                                )}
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

            {/* ============ VOID TAB ============ */}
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

            {/* ============ AUDIT TAB ============ */}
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

            {/* ============ QR CODES TAB ============ */}
            {!loading && tab === 'qrcodes' && <QRCodes products={products} />}

            {/* ============ MEMBER DETAIL DRAWER ============ */}
            {selectedMember && (
                <MemberDetailDrawer
                    member={selectedMember}
                    payments={payments.filter(p => p.member_id === selectedMember.id)}
                    onClose={() => setSelectedMember(null)}
                />
            )}
        </div>
    )
}

/* ============ MEMBER DETAIL DRAWER ============ */
function MemberDetailDrawer({ member, payments, onClose }: { member: any; payments: any[]; onClose: () => void }) {
    const [checkins, setCheckins] = useState<any[]>([])
    const [orders, setOrders] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        (async () => {
            setLoading(true)
            const { data: chk } = await supabase
                .from('checkins').select('*').eq('member_id', member.id)
                .order('created_at', { ascending: false }).limit(20)
            setCheckins(chk ?? [])

            const { data: ord } = await supabase
                .from('product_orders').select('*, products(name, price)')
                .eq('member_id', member.id).order('created_at', { ascending: false }).limit(20)
            setOrders(ord ?? [])
            setLoading(false)
        })()
    }, [member.id])

    function getDaysLabel(expiryDate: string) {
        const today = new Date(); today.setHours(0, 0, 0, 0)
        const exp = new Date(expiryDate); exp.setHours(0, 0, 0, 0)
        const diff = Math.round((exp.getTime() - today.getTime()) / 86400000)
        if (diff < 0) return { text: `Expired ${Math.abs(diff)} days ago`, tone: 'red' as const, days: diff }
        if (diff === 0) return { text: 'Expires today', tone: 'amber' as const, days: 0 }
        if (diff <= 7) return { text: `${diff} day${diff === 1 ? '' : 's'} left`, tone: 'amber' as const, days: diff }
        return { text: `${diff} days left`, tone: 'teal' as const, days: diff }
    }

    const daysInfo = getDaysLabel(member.expiry_date)
    const totalPaid = payments.filter(p => !p.voided).reduce((s, p) => s + Number(p.amount), 0)

    return (
        <div className="fixed inset-0 z-50 flex justify-end">
            <div className="fixed inset-0 bg-black/40" onClick={onClose} />
            <div className="relative bg-[#F3F6F6] w-full max-w-2xl h-full overflow-y-auto shadow-2xl flex flex-col">
                <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        {member.photo_url ? (
                            <img src={member.photo_url} alt={member.full_name} className="w-12 h-12 rounded-full object-cover border border-slate-200" />
                        ) : (
                            <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center font-bold text-lg border border-teal-100">
                                {(member.full_name ?? '?').charAt(0).toUpperCase()}
                            </div>
                        )}
                        <div>
                            <h2 className="font-bold text-slate-900 text-lg">{member.full_name}</h2>
                            <p className="text-xs text-slate-500 font-mono">{member.member_code}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 text-slate-500">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-5 space-y-5 flex-1">
                    <div className="flex flex-wrap gap-2">
                        <Badge tone={daysInfo.days < 0 ? 'red' : daysInfo.days <= 7 ? 'amber' : 'green'}>
                            {daysInfo.days < 0 ? 'Expired' : daysInfo.days <= 7 ? 'Expiring soon' : 'Active'}
                        </Badge>
                        <Badge tone={daysInfo.tone === 'red' ? 'red' : daysInfo.tone === 'amber' ? 'amber' : 'teal'}>
                            {daysInfo.text}
                        </Badge>
                        <Badge tone={member.payment_status === 'paid' ? 'teal' : 'amber'}>
                            Payment: {member.payment_status ?? 'pending'}
                        </Badge>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                        <Card className="p-4">
                            <p className="text-xs text-slate-500 mb-2 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Contact</p>
                            <div className="space-y-1 text-sm">
                                <div className="text-slate-800 break-all">{member.email || '—'}</div>
                                <div className="text-slate-600 flex items-center gap-1.5"><Phone className="w-3 h-3" /> {member.phone || '—'}</div>
                            </div>
                        </Card>

                        <Card className="p-4">
                            <p className="text-xs text-slate-500 mb-2 flex items-center gap-1.5"><Package className="w-3.5 h-3.5" /> Plan</p>
                            <div className="text-sm font-semibold text-slate-900">{member.plans?.name ?? '—'}</div>
                            <div className="text-xs text-slate-500 mt-0.5">
                                ₱{Number(member.plans?.price ?? 0).toLocaleString()} · {member.plans?.duration_days ?? '—'} days
                            </div>
                        </Card>

                        <Card className="p-4">
                            <p className="text-xs text-slate-500 mb-2 flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Dates</p>
                            <div className="space-y-1 text-sm">
                                <div className="flex justify-between"><span className="text-slate-500">Start</span><span className="text-slate-800 font-medium">{member.start_date ?? '—'}</span></div>
                                <div className="flex justify-between"><span className="text-slate-500">Expiry</span><span className="text-slate-800 font-medium">{member.expiry_date ?? '—'}</span></div>
                            </div>
                        </Card>

                        <Card className="p-4">
                            <p className="text-xs text-slate-500 mb-2 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5" /> Sessions & Total Paid</p>
                            <div className="space-y-1 text-sm">
                                <div className="flex justify-between"><span className="text-slate-500">Sessions left</span><span className="text-slate-800 font-medium">{member.remaining_sessions ?? 0}</span></div>
                                <div className="flex justify-between"><span className="text-slate-500">Total paid</span><span className="text-teal-700 font-bold">₱{totalPaid.toLocaleString()}</span></div>
                            </div>
                        </Card>
                    </div>

                    <Card className="p-5 flex items-center gap-4">
                        <div className="bg-white p-2 rounded-xl border border-slate-200">
                            <QRCodeCanvas value={member.member_code} size={90} />
                        </div>
                        <div>
                            <p className="text-xs text-slate-500 font-medium">Member Check-in QR</p>
                            <p className="text-sm font-semibold text-slate-900 mt-0.5">{member.member_code}</p>
                            <p className="text-xs text-slate-400 mt-1">Member shows this at the counter to check in</p>
                        </div>
                    </Card>

                    <div>
                        <h3 className="font-semibold text-slate-900 text-sm mb-2 flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-teal-600" /> Recent Transactions ({payments.length})
                        </h3>
                        <Card className="p-2">
                            {payments.length === 0 && <p className="text-xs text-slate-400 p-3">No transactions yet.</p>}
                            <div className="divide-y divide-slate-100">
                                {payments.slice(0, 15).map(p => (
                                    <div key={p.id} className="flex items-center justify-between py-2.5 px-2 text-sm">
                                        <div>
                                            <div className="font-medium text-slate-800 capitalize">
                                                {p.type} {p.voided && <span className="text-[10px] text-red-600 font-semibold">(VOIDED)</span>}
                                            </div>
                                            <div className="text-[11px] text-slate-500">
                                                {p.method}{p.gcash_ref ? ` · Ref: ${p.gcash_ref}` : ''} · {p.receipt_no}
                                            </div>
                                            <div className="text-[10px] text-slate-400">{new Date(p.created_at).toLocaleString()}</div>
                                        </div>
                                        <div className={`font-bold ${p.voided ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                                            ₱{Number(p.amount).toLocaleString()}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>

                    <div>
                        <h3 className="font-semibold text-slate-900 text-sm mb-2 flex items-center gap-2">
                            <Package className="w-4 h-4 text-purple-600" /> Product Orders ({orders.length})
                        </h3>
                        <Card className="p-2">
                            {loading ? <p className="text-xs text-slate-400 p-3">Loading…</p> :
                                orders.length === 0 ? <p className="text-xs text-slate-400 p-3">No product orders yet.</p> : (
                                    <div className="divide-y divide-slate-100">
                                        {orders.map(o => (
                                            <div key={o.id} className="flex items-center justify-between py-2.5 px-2 text-sm">
                                                <div>
                                                    <div className="font-medium text-slate-800">{o.products?.name ?? 'Product'} ×{o.qty}</div>
                                                    <div className="text-[11px] text-slate-500">
                                                        {o.payment_method} · {o.receipt_no} · {new Date(o.created_at).toLocaleString()}
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="font-bold text-slate-900">₱{Number(o.total).toLocaleString()}</div>
                                                    <Badge tone={o.status === 'paid' ? 'teal' : o.status === 'pending' ? 'amber' : 'red'}>{o.status}</Badge>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                        </Card>
                    </div>

                    <div>
                        <h3 className="font-semibold text-slate-900 text-sm mb-2 flex items-center gap-2">
                            <Clock className="w-4 h-4 text-blue-600" /> Recent Check-ins ({checkins.length})
                        </h3>
                        <Card className="p-2">
                            {loading ? <p className="text-xs text-slate-400 p-3">Loading…</p> :
                                checkins.length === 0 ? <p className="text-xs text-slate-400 p-3">No check-ins yet.</p> : (
                                    <div className="divide-y divide-slate-100">
                                        {checkins.map(c => (
                                            <div key={c.id} className="flex items-center justify-between py-2 px-2 text-xs">
                                                <span className="text-slate-700">{new Date(c.created_at).toLocaleString()}</span>
                                                <span className="text-slate-500 capitalize px-2 py-0.5 bg-slate-100 rounded">{c.type}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    )
}

/* ============ QR CODES TAB ============ */
function QRCodes({ products }: { products: any[] }) {
    const baseUrl = import.meta.env.VITE_APP_URL || 'https://gym-management-system-livid-alpha.vercel.app'
    const registerUrl = `${baseUrl}/register`
    const walkinUrl = `${baseUrl}/walkin`

    function printQR(canvasId: string, title: string, subtitle: string, url: string) {
        const w = window.open('', '_blank', 'width=600,height=800')
        if (!w) return
        const canvas = document.getElementById(canvasId) as HTMLCanvasElement | null
        const dataUrl = canvas ? canvas.toDataURL('image/png') : ''
        w.document.write(`
      <html>
      <head><title>${title}</title>
      <style>
        body { font-family: system-ui, sans-serif; text-align: center; padding: 60px 20px; }
        h1 { font-size: 28px; margin: 0 0 8px; }
        p { color: #555; margin: 0 0 24px; }
        img { width: 320px; height: 320px; }
        .url { font-size: 11px; color: #888; word-break: break-all; margin-top: 20px; }
      </style>
      </head>
      <body>
        <h1>${title}</h1>
        <p>${subtitle}</p>
        <img src="${dataUrl}" />
        <div class="url">${url}</div>
        <script>window.onload = () => setTimeout(() => window.print(), 300)</script>
      </body>
      </html>
    `)
        w.document.close()
    }

    function printProductQR(p: any) {
        const w = window.open('', '_blank', 'width=600,height=800')
        if (!w) return
        const canvas = document.getElementById(`prd-qr-${p.id}`) as HTMLCanvasElement | null
        const dataUrl = canvas ? canvas.toDataURL('image/png') : ''
        const productUrl = `${baseUrl}/product/${p.qr_code}`
        w.document.write(`
      <html>
      <head><title>${p.name} QR</title>
      <style>
        body { font-family: system-ui, sans-serif; text-align: center; padding: 60px 20px; }
        h1 { font-size: 28px; margin: 0 0 8px; }
        .price { font-size: 22px; color: #0f766e; font-weight: bold; margin: 12px 0; }
        p { color: #555; margin: 0 0 24px; }
        img { width: 300px; height: 300px; }
        .url { font-size: 11px; color: #888; word-break: break-all; margin-top: 20px; }
      </style>
      </head>
      <body>
        <h1>${p.name}</h1>
        <div class="price">₱${Number(p.price).toLocaleString()}</div>
        <p>Scan to view and buy</p>
        <img src="${dataUrl}" />
        <div class="url">${productUrl}</div>
        <script>window.onload = () => setTimeout(() => window.print(), 300)</script>
      </body>
      </html>
    `)
        w.document.close()
    }

    return (
        <div className="space-y-6">
            {/* Gym Registration QR */}
            <Card className="p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
                        <QrCode className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="font-bold text-slate-900">Gym Registration QR</h2>
                        <p className="text-xs text-slate-500">Print and place at the gym wall or counter — new members scan to register</p>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row items-start gap-6">
                    <div className="bg-white p-4 rounded-xl border border-slate-200">
                        <QRCodeCanvas id="gym-qr-canvas" value={registerUrl} size={220} level="H" includeMargin />
                    </div>
                    <div className="flex-1 space-y-3">
                        <div>
                            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">URL</p>
                            <p className="text-sm text-slate-700 break-all">{registerUrl}</p>
                        </div>
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900">
                            <b>How it works:</b>
                            <ol className="list-decimal ml-4 mt-1 space-y-0.5">
                                <li>A new member scans the QR code</li>
                                <li>The registration form opens</li>
                                <li>They fill in name, email, phone, plan, and password</li>
                                <li>They receive an account and member code</li>
                                <li>They complete payment at the counter</li>
                            </ol>
                        </div>
                        <button
                            onClick={() => printQR('gym-qr-canvas', 'Join Our Gym', 'Scan to register as a new member', registerUrl)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-semibold shadow-md shadow-teal-500/25"
                        >
                            <Printer className="w-4 h-4" /> Print QR Sticker
                        </button>
                    </div>
                </div>
            </Card>

            {/* Walk-in QR */}
            <Card className="p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                        <QrCode className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="font-bold text-slate-900">Walk-in QR</h2>
                        <p className="text-xs text-slate-500">Print and place at the entrance — walk-in customers scan to see the rate</p>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row items-start gap-6">
                    <div className="bg-white p-4 rounded-xl border border-slate-200">
                        <QRCodeCanvas id="walkin-qr-canvas" value={walkinUrl} size={220} level="H" includeMargin />
                    </div>
                    <div className="flex-1 space-y-3">
                        <div>
                            <p className="text-xs uppercase tracking-wide text-slate-500 font-semibold">URL</p>
                            <p className="text-sm text-slate-700 break-all">{walkinUrl}</p>
                        </div>
                        <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-xs text-purple-900">
                            <b>How it works:</b>
                            <ol className="list-decimal ml-4 mt-1 space-y-0.5">
                                <li>Customer scans the QR at the entrance</li>
                                <li>Walk-in rate is displayed</li>
                                <li>Customer proceeds to the counter</li>
                                <li>Cashier confirms the walk-in and prints receipt</li>
                            </ol>
                        </div>
                        <button
                            onClick={() => printQR('walkin-qr-canvas', 'Walk-in Entry', 'Scan to see the walk-in rate', walkinUrl)}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white text-sm font-semibold shadow-md shadow-purple-500/25"
                        >
                            <Printer className="w-4 h-4" /> Print Walk-in QR Sticker
                        </button>
                    </div>
                </div>
            </Card>

            {/* Product QRs */}
            <Card className="p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                        <QrCode className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="font-bold text-slate-900">Product QRs ({products.length})</h2>
                        <p className="text-xs text-slate-500">Print these and stick on shelves — members scan to view and buy</p>
                    </div>
                </div>

                {products.length === 0 && (
                    <p className="text-sm text-slate-500">No products yet. Add products from the Products → Inventory tab.</p>
                )}

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {products.map(p => (
                        <div key={p.id} className="border border-slate-200 rounded-xl p-4 flex gap-3 items-center">
                            <div className="bg-white p-2 rounded-lg border border-slate-200">
                                <QRCodeCanvas id={`prd-qr-${p.id}`} value={`${baseUrl}/product/${p.qr_code}`} size={80} level="H" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <b className="text-slate-900 text-sm block truncate">{p.name}</b>
                                <div className="text-xs text-slate-500">₱{Number(p.price).toLocaleString()}</div>
                                <button
                                    onClick={() => printProductQR(p)}
                                    className="mt-2 inline-flex items-center gap-1 text-[11px] text-teal-700 hover:underline font-semibold"
                                >
                                    <Printer className="w-3 h-3" /> Print sticker
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </Card>
        </div>
    )
}