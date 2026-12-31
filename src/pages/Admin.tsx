import { useEffect, useState } from 'react'
import { Users, CheckCircle, XCircle, FileText, Shield, QrCode, Printer, Download } from 'lucide-react'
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

    function exportToExcel() {
        // Prepare rows with proper types
        const data = members.map(m => ({
            'Member Code': m.member_code ?? '',
            'Full Name': m.full_name ?? '',
            'Email': m.email ?? '',
            'Phone': m.phone ?? '',
            'Plan': m.plans?.name ?? '',
            'Start Date': m.start_date ?? '',
            'Expiry Date': m.expiry_date ?? '',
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

        // Auto column widths
        const colWidths = [
            { wch: 12 }, // Member Code
            { wch: 22 }, // Full Name
            { wch: 28 }, // Email
            { wch: 15 }, // Phone
            { wch: 12 }, // Plan
            { wch: 14 }, // Start Date
            { wch: 14 }, // Expiry Date
            { wch: 10 }, // Status
            { wch: 16 }, // Payment Status
            { wch: 18 }, // Remaining Sessions
            { wch: 40 }, // Photo URL
            { wch: 22 }, // Created At
        ]
        worksheet['!cols'] = colWidths

        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Members')

        const fileName = `members-${new Date().toISOString().slice(0, 10)}.xlsx`
        XLSX.writeFile(workbook, fileName)

        toast(`Exported ${members.length} members to Excel`, 'success')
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
        { id: 'qrcodes', label: 'QR Codes', icon: <QrCode className="w-4 h-4" /> },
    ] as const

    return (
        <div className="p-6 space-y-6">
            <PageHeader title="Admin Panel" subtitle="Members, approvals, voids, audit and QR codes" />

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
                <div className="space-y-4">
                    <div className="flex justify-end">
                        <button
                            onClick={exportToExcel}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-semibold shadow-md shadow-teal-500/25"
                        >
                            <Download className="w-4 h-4" /> Export to Excel
                        </button>
                    </div>
                    <div className="grid md:grid-cols-3 gap-4">
                        <Group title="Active" list={active} tone="green" />
                        <Group title="Expired" list={expired} tone="red" />
                        <Group title="Expiring (7d)" list={expiring} tone="amber" />
                    </div>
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
                                {a.members?.user_id && a.status === 'pending' && (
                                    <div className="text-[10px] text-amber-700 mt-1">
                                        Member account will be activated upon approval
                                    </div>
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

            {!loading && tab === 'qrcodes' && <QRCodes products={products} />}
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
                    <div className="text-xs text-slate-500">
                        {m.member_code} · {m.plans?.name ?? '—'} · exp {m.expiry_date}
                    </div>
                </div>
            ))}
        </div>
    )
}

/* ============ QR CODES TAB ============ */
function QRCodes({ products }: { products: any[] }) {
    const baseUrl = import.meta.env.VITE_APP_URL || 'https://gym-management-system-livid-alpha.vercel.app'
    const registerUrl = `${baseUrl}/register`

    function printGymQR() {
        const w = window.open('', '_blank', 'width=600,height=800')
        if (!w) return
        const canvas = document.getElementById('gym-qr-canvas') as HTMLCanvasElement | null
        const dataUrl = canvas ? canvas.toDataURL('image/png') : ''
        w.document.write(`
      <html>
      <head><title>Gym Registration QR</title>
      <style>
        body { font-family: system-ui, sans-serif; text-align: center; padding: 60px 20px; }
        h1 { font-size: 28px; margin: 0 0 8px; }
        p { color: #555; margin: 0 0 24px; }
        img { width: 320px; height: 320px; }
        .url { font-size: 11px; color: #888; word-break: break-all; margin-top: 20px; }
      </style>
      </head>
      <body>
        <h1>Join Our Gym</h1>
        <p>Scan to register as a new member</p>
        <img src="${dataUrl}" />
        <div class="url">${registerUrl}</div>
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
                        <QRCodeCanvas
                            id="gym-qr-canvas"
                            value={registerUrl}
                            size={220}
                            level="H"
                            includeMargin
                        />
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
                            onClick={printGymQR}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-semibold shadow-md shadow-teal-500/25"
                        >
                            <Printer className="w-4 h-4" /> Print QR Sticker
                        </button>
                    </div>
                </div>
            </Card>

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
                                <QRCodeCanvas
                                    id={`prd-qr-${p.id}`}
                                    value={`${baseUrl}/product/${p.qr_code}`}
                                    size={80}
                                    level="H"
                                />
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