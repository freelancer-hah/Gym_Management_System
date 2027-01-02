import { useEffect, useState } from 'react'
import {
    UserPlus, RefreshCw, QrCode, Footprints, Clock, Package,
    ListChecks, CreditCard, Users, Calendar, Phone, CheckCircle2,
    Sparkles, Printer
} from 'lucide-react'
import { supabase } from '../supabase'
import { useToast } from '../components/Toast'
import { uploadMemberPhoto } from '../utils/uploadPhoto'

const cardBase = 'bg-white rounded-2xl border border-slate-200/80 shadow-sm'
const inputBase = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition placeholder:text-slate-400'
const labelBase = 'text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1 block'

export default function FrontDesk() {
    const [tab, setTab] = useState<'register' | 'renew' | 'checkin' | 'walkin' | 'pending' | 'orders' | 'myrequests'>('register')

    const tabs = [
        { id: 'register', label: 'Register', icon: UserPlus },
        { id: 'renew', label: 'Renew', icon: RefreshCw },
        { id: 'checkin', label: 'Check-in', icon: QrCode },
        { id: 'walkin', label: 'Walk-in', icon: Footprints },
        { id: 'pending', label: 'Pending payments', icon: Clock },
        { id: 'orders', label: 'Pending orders', icon: Package },
        { id: 'myrequests', label: 'My requests', icon: ListChecks },
    ] as const

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-50 to-teal-50/30">
            <div className="max-w-7xl mx-auto px-4 py-4 space-y-3">
                <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-[10px] font-semibold mb-1">
                        <Sparkles className="w-3 h-3" /> Front Desk
                    </div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900">Operations</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Register members, renew plans, check-in and process payments</p>
                </div>

                <div className="flex gap-1.5 flex-wrap">
                    {tabs.map(t => {
                        const Icon = t.icon
                        const active = tab === t.id
                        return (
                            <button
                                key={t.id}
                                onClick={() => setTab(t.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${active
                                        ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-500/25'
                                        : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300 hover:text-teal-700'
                                    }`}
                            >
                                <Icon className="w-3.5 h-3.5" />
                                {t.label}
                            </button>
                        )
                    })}
                </div>

                {tab === 'register' && <Register />}
                {tab === 'renew' && <Renew />}
                {tab === 'checkin' && <CheckIn />}
                {tab === 'walkin' && <WalkIn />}
                {tab === 'pending' && <PendingPayments />}
                {tab === 'orders' && <PendingOrders />}
                {tab === 'myrequests' && <MyRequests />}
            </div>
        </div>
    )
}

/* ============ REGISTER ============ */
function Register() {
    const [plans, setPlans] = useState<any[]>([])
    const [form, setForm] = useState({ full_name: '', phone: '', plan_id: '', method: 'cash', gcash_ref: '' })
    const [photo, setPhoto] = useState<File | null>(null)
    const [photoPreview, setPhotoPreview] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)
    const { toast } = useToast()

    useEffect(() => {
        supabase.from('plans').select('*').eq('active', true).then(({ data }) => setPlans(data ?? []))
    }, [])

    const selectedPlan = plans.find(p => p.id === Number(form.plan_id))
    const expiryPreview = selectedPlan
        ? new Date(Date.now() + selectedPlan.duration_days * 86400000).toISOString().slice(0, 10)
        : null

    function handlePhoto(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        if (!file) return
        if (!file.type.startsWith('image/')) return toast('Please select an image file', 'warning')
        if (file.size > 5 * 1024 * 1024) return toast('Image must be under 5MB', 'warning')
        setPhoto(file)
        setPhotoPreview(URL.createObjectURL(file))
    }

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        if (!selectedPlan) return toast('Please select a plan', 'warning')
        if (form.method === 'gcash' && !form.gcash_ref) return toast('GCash reference number is required', 'warning')

        setBusy(true)
        const code = 'M' + Date.now().toString().slice(-8)
        const expiry = new Date(Date.now() + selectedPlan.duration_days * 86400000).toISOString().slice(0, 10)

        const { data: m, error } = await supabase.from('members').insert({
            member_code: code, full_name: form.full_name, phone: form.phone,
            plan_id: selectedPlan.id, expiry_date: expiry, status: 'active', payment_status: 'pending',
        }).select().single()
        if (error) { setBusy(false); return toast(error.message, 'error') }

        if (photo) {
            try {
                const photoUrl = await uploadMemberPhoto(photo, code)
                await supabase.from('members').update({ photo_url: photoUrl }).eq('id', m.id)
            } catch (err: any) { toast('Photo upload failed: ' + err.message, 'error') }
        }

        const { error: apErr } = await supabase.rpc('submit_payment_request', {
            p_type: 'registration', p_amount: selectedPlan.price,
            p_method: form.method, p_gcash_ref: form.gcash_ref || null,
            p_member_id: m.id, p_payload: { plan_id: selectedPlan.id },
        })
        setBusy(false)
        if (apErr) return toast(apErr.message, 'error')

        toast(`Registered ${m.full_name}. Request sent for admin approval. Code: ${code}`, 'success')
        setForm({ full_name: '', phone: '', plan_id: '', method: 'cash', gcash_ref: '' })
        setPhoto(null); setPhotoPreview(null)
    }

    return (
        <div className="grid lg:grid-cols-3 gap-3 items-stretch">
            <div className={`${cardBase} lg:col-span-2 flex flex-col overflow-hidden`}>
                <div className="px-4 py-3 border-b border-slate-100 bg-gradient-to-r from-teal-50/60 to-transparent flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shadow-md shadow-teal-500/25 shrink-0">
                        <UserPlus className="w-4 h-4" />
                    </div>
                    <div>
                        <h2 className="font-bold text-slate-900 text-sm">New Member Registration</h2>
                        <p className="text-[11px] text-slate-500">Payment goes to admin for approval</p>
                    </div>
                </div>

                <form onSubmit={submit} className="p-4 flex-1 flex flex-col gap-3">
                    <div className="flex gap-3 items-end">
                        <div className="shrink-0">
                            <label className={labelBase}>Photo</label>
                            <label className="w-[60px] h-[60px] rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50 flex items-center justify-center cursor-pointer overflow-hidden transition">
                                {photoPreview ? <img src={photoPreview} alt="preview" className="w-full h-full object-cover" /> : (
                                    <div className="text-center">
                                        <UserPlus className="w-4 h-4 text-slate-400 mx-auto" />
                                        <p className="text-[8px] text-slate-400 mt-0.5">Upload</p>
                                    </div>
                                )}
                                <input type="file" accept="image/*" className="hidden" onChange={handlePhoto} />
                            </label>
                        </div>
                        <div className="flex-1 grid sm:grid-cols-2 gap-3">
                            <div>
                                <label className={labelBase}>Full Name</label>
                                <input className={inputBase} placeholder="John Doe" value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} required />
                            </div>
                            <div>
                                <label className={labelBase}>Phone</label>
                                <input className={inputBase} placeholder="09xx xxx xxxx" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className={labelBase}>Plan</label>
                        <select className={inputBase} value={form.plan_id} onChange={e => setForm({ ...form, plan_id: e.target.value })} required>
                            <option value="">Select Plan</option>
                            {plans.map(p => <option key={p.id} value={p.id}>{p.name} — ₱{Number(p.price).toLocaleString()} ({p.duration_days} days)</option>)}
                        </select>
                    </div>

                    <div>
                        <label className={labelBase}>Payment Method</label>
                        <div className="grid grid-cols-2 gap-2">
                            {(['cash', 'gcash'] as const).map(m => {
                                const active = form.method === m
                                return (
                                    <button key={m} type="button" onClick={() => setForm({ ...form, method: m })}
                                        className={`h-[40px] flex items-center justify-center gap-1.5 rounded-xl border-2 font-semibold text-xs transition-all ${active
                                                ? m === 'cash' ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-blue-500 bg-blue-50 text-blue-700'
                                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                            }`}>
                                        <CreditCard className="w-3.5 h-3.5" />{m === 'cash' ? 'Cash' : 'GCash'}
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    {form.method === 'gcash' && (
                        <div>
                            <label className={labelBase}>GCash Reference Number</label>
                            <input className={inputBase} placeholder="e.g., 1234567890" value={form.gcash_ref} onChange={e => setForm({ ...form, gcash_ref: e.target.value })} />
                        </div>
                    )}

                    <div className="mt-auto pt-1">
                        <button type="submit" disabled={busy}
                            className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-semibold shadow-md shadow-teal-500/25 transition-all disabled:opacity-50">
                            <UserPlus className="w-4 h-4" />{busy ? 'Registering…' : 'Register & Send for Approval'}
                        </button>
                    </div>
                </form>
            </div>

            <div className={`${cardBase} flex flex-col overflow-hidden`}>
                <div className="px-4 py-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-transparent">
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-teal-600" /> Summary
                    </h3>
                </div>

                <div className="px-4 pt-4 flex justify-center">
                    <div className="w-24 h-24 rounded-2xl bg-slate-100 overflow-hidden flex items-center justify-center border border-slate-200">
                        {photoPreview ? <img src={photoPreview} alt="preview" className="w-full h-full object-cover" /> : (
                            <div className="text-center">
                                <UserPlus className="w-6 h-6 text-slate-300 mx-auto" />
                                <p className="text-[10px] text-slate-400 mt-1">No photo</p>
                            </div>
                        )}
                    </div>
                </div>

                <div className="p-4 space-y-2.5 text-xs flex-1">
                    <SummaryRow icon={Users} label="Member" value={form.full_name || '—'} />
                    <SummaryRow icon={Phone} label="Phone" value={form.phone || '—'} />
                    <SummaryRow icon={Calendar} label="Plan" value={selectedPlan ? selectedPlan.name : '—'} />
                    <SummaryRow icon={Calendar} label="Expiry" value={expiryPreview ?? '—'} />
                    <SummaryRow icon={CreditCard} label="Method" value={form.method === 'gcash' ? 'GCash' : 'Cash'} />
                    {form.method === 'gcash' && <SummaryRow icon={CheckCircle2} label="GCash Ref" value={form.gcash_ref || '—'} />}
                </div>

                <div className="px-4 py-3.5 bg-gradient-to-r from-teal-50 to-emerald-50 border-t border-teal-100 mt-auto">
                    <div className="flex justify-between items-center">
                        <span className="text-xs font-medium text-slate-600">Amount</span>
                        <span className="text-2xl font-bold text-teal-700">
                            {selectedPlan ? `₱${Number(selectedPlan.price).toLocaleString()}` : '—'}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    )
}

function SummaryRow({ icon: Icon, label, value }: { icon: any; label: string; value: string }) {
    return (
        <div className="flex justify-between items-center gap-2">
            <span className="text-slate-500 flex items-center gap-1.5 text-[10px] uppercase tracking-wide">
                <Icon className="w-3 h-3" />{label}
            </span>
            <span className="font-semibold text-slate-900 text-right truncate max-w-[55%]">{value}</span>
        </div>
    )
}

/* ============ RENEW ============ */
function Renew() {
    const [q, setQ] = useState('')
    const [members, setMembers] = useState<any[]>([])
    const [loading, setLoading] = useState(false)
    const { toast } = useToast()

    async function search() {
        setLoading(true)
        const { data } = await supabase
            .from('members')
            .select('*, plans(*)')
            .or(`full_name.ilike.%${q}%,member_code.ilike.%${q}%,email.ilike.%${q}%`)
        setMembers(data ?? [])
        setLoading(false)
    }

    async function renew(m: any) {
        const price = m.plans?.price ?? 1200
        const { error } = await supabase.rpc('submit_payment_request', {
            p_type: 'renewal', p_amount: price, p_method: 'cash',
            p_gcash_ref: null, p_member_id: m.id, p_payload: { plan_id: m.plan_id },
        })
        if (error) return toast(error.message, 'error')
        toast(`Renewal request sent for ${m.full_name}. Awaiting admin approval.`, 'success')
        search()
    }

    return (
        <div className={`${cardBase} max-w-3xl p-4 space-y-3`}>
            <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                    <RefreshCw className="w-4 h-4" />
                </div>
                <div>
                    <h2 className="font-bold text-slate-900 text-sm">Renew Membership</h2>
                    <p className="text-[11px] text-slate-500">Renewal requires admin approval before it takes effect.</p>
                </div>
            </div>

            <div className="flex gap-2">
                <input className={inputBase} placeholder="Search by name, code or email"
                    value={q} onChange={e => setQ(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && search()} />
                <button onClick={search}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs shadow-md shadow-teal-500/20 transition shrink-0">
                    <RefreshCw className="w-3.5 h-3.5" /> Search
                </button>
            </div>

            {loading && <p className="text-xs text-slate-500">Searching…</p>}

            {!loading && members.length === 0 && (
                <div className="py-6 text-center">
                    <div className="w-12 h-12 mx-auto mb-2 rounded-2xl bg-slate-100 flex items-center justify-center">
                        <Users className="w-6 h-6 text-slate-400" />
                    </div>
                    <p className="text-sm font-medium text-slate-600">No members found</p>
                    <p className="text-xs text-slate-400 mt-0.5">Try a different name, code or email.</p>
                </div>
            )}

            <div className="space-y-2">
                {members.map(m => (
                    <div key={m.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50/30 transition">
                        <div>
                            <div className="font-semibold text-slate-900 text-sm">{m.full_name}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                                {m.member_code}{m.email ? ` · ${m.email}` : ''} · Exp: {m.expiry_date} · {m.status}
                            </div>
                        </div>
                        <button onClick={() => renew(m)}
                            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm transition">
                            Request Renewal
                        </button>
                    </div>
                ))}
            </div>
        </div>
    )
}

/* ============ CHECK-IN ============ */
function CheckIn() {
    const [code, setCode] = useState('')
    const { toast } = useToast()

    async function checkin(type: 'qr' | 'fingerprint' | 'manual') {
        const { data: m } = await supabase.from('members').select('*').eq('member_code', code).single()
        if (!m) return toast('Member not found', 'error')
        if (new Date(m.expiry_date) < new Date()) return toast(`Expired: ${m.full_name}`, 'error')
        await supabase.from('checkins').insert({ member_id: m.id, type })
        toast(`Checked in: ${m.full_name} (${type})`, 'success')
    }

    return (
        <div className={`${cardBase} max-w-xl p-4 space-y-3`}>
            <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                    <QrCode className="w-4 h-4" />
                </div>
                <div>
                    <h2 className="font-bold text-slate-900 text-sm">Member Check-in</h2>
                    <p className="text-[11px] text-slate-500">Scan QR or use fingerprint (mock)</p>
                </div>
            </div>

            <div>
                <label className={labelBase}>Member Code</label>
                <input className={inputBase} placeholder="e.g., M12345678"
                    value={code} onChange={e => setCode(e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-2">
                <button onClick={() => checkin('qr')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-semibold shadow-md shadow-blue-500/20 transition">
                    <QrCode className="w-3.5 h-3.5" /> Scan QR
                </button>
                <button onClick={() => checkin('fingerprint')}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition">
                    <Footprints className="w-3.5 h-3.5" /> Fingerprint
                </button>
            </div>
        </div>
    )
}

/* ============ WALK-IN (DIRECT CONFIRM — QR scan optional, manual entry supported) ============ */
function WalkIn() {
    const [rate, setRate] = useState<number>(200)
    const [form, setForm] = useState({ amount: '', method: 'cash', ref: '' })
    const [entries, setEntries] = useState<any[]>([])
    const [busy, setBusy] = useState(false)
    const [lastReceipt, setLastReceipt] = useState<any>(null)
    const { toast } = useToast()

    useEffect(() => {
        supabase.from('settings').select('walkin_rate').single().then(({ data }) => {
            const r = Number(data?.walkin_rate ?? 200)
            setRate(r)
            setForm(f => ({ ...f, amount: String(r) }))
        })
        loadEntries()
    }, [])

    async function loadEntries() {
        const { data } = await supabase
            .from('walkin_entries')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(10)
        setEntries(data ?? [])
    }

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        if (form.method === 'gcash' && !form.ref) return toast('GCash reference number is required', 'warning')
        setBusy(true)

        const { data, error } = await supabase.rpc('confirm_walkin_direct', {
            p_amount: Number(form.amount),
            p_method: form.method,
            p_gcash_ref: form.ref || null,
        })
        setBusy(false)
        if (error) return toast(error.message, 'error')

        setLastReceipt({ ...data, created_at: new Date().toISOString(), gcash_ref: form.ref || null })
        toast(`Walk-in confirmed. Receipt: ${data.receipt_no}`, 'success')
        setForm({ amount: String(rate), method: 'cash', ref: '' })
        loadEntries()
    }

    function printReceipt(entry: any) {
        const w = window.open('', '_blank', 'width=400,height=600')
        if (!w) return
        w.document.write(`
      <html><head><title>Walk-in Receipt</title>
      <style>
        body { font-family: monospace; padding: 20px; max-width: 300px; margin: auto; }
        h2 { text-align: center; margin-bottom: 4px; }
        hr { border: none; border-top: 1px dashed #000; margin: 10px 0; }
        .row { display: flex; justify-content: space-between; font-size: 13px; margin: 4px 0; }
        .total { font-weight: bold; font-size: 16px; }
        .center { text-align: center; font-size: 11px; margin-top: 15px; color: #555; }
      </style></head><body>
        <h2>GYM WALK-IN</h2>
        <div class="center">Receipt</div>
        <hr />
        <div class="row"><span>Entry Code</span><span>${entry.entry_code}</span></div>
        <div class="row"><span>Date</span><span>${new Date(entry.created_at || Date.now()).toLocaleString()}</span></div>
        <div class="row"><span>Method</span><span>${entry.method}${entry.gcash_ref ? ' · ' + entry.gcash_ref : ''}</span></div>
        <div class="row"><span>Receipt #</span><span>${entry.receipt_no || '—'}</span></div>
        <hr />
        <div class="row total"><span>Amount</span><span>₱${Number(entry.amount).toLocaleString()}</span></div>
        <hr />
        <div class="center">Thank you for visiting!</div>
        <script>window.onload = () => setTimeout(() => window.print(), 300)</script>
      </body></html>
    `)
        w.document.close()
    }

    return (
        <div className={`${cardBase} max-w-2xl p-4 space-y-3`}>
            <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center">
                    <Footprints className="w-4 h-4" />
                </div>
                <div>
                    <h2 className="font-bold text-slate-900 text-sm">Walk-in Entry</h2>
                    <p className="text-[11px] text-slate-500">Direct confirm — QR scan optional, manual entry supported, receipt immediate</p>
                </div>
            </div>

            <form onSubmit={submit} className="space-y-3">
                <div>
                    <label className={labelBase}>Amount (₱)</label>
                    <input className={inputBase} type="number" placeholder="200"
                        value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
                    <p className="text-[10px] text-slate-400 mt-1">Default walk-in rate: ₱{rate}</p>
                </div>

                <div>
                    <label className={labelBase}>Payment Method</label>
                    <div className="grid grid-cols-2 gap-2">
                        {(['cash', 'gcash'] as const).map(m => {
                            const active = form.method === m
                            return (
                                <button key={m} type="button" onClick={() => setForm({ ...form, method: m })}
                                    className={`h-[40px] flex items-center justify-center gap-1.5 rounded-xl border-2 font-semibold text-xs transition-all ${active
                                            ? m === 'cash' ? 'border-teal-500 bg-teal-50 text-teal-700' : 'border-blue-500 bg-blue-50 text-blue-700'
                                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                        }`}>
                                    <CreditCard className="w-3.5 h-3.5" />{m === 'cash' ? 'Cash' : 'GCash'}
                                </button>
                            )
                        })}
                    </div>
                </div>

                {form.method === 'gcash' && (
                    <div>
                        <label className={labelBase}>GCash Reference Number</label>
                        <input className={inputBase} placeholder="e.g., 1234567890"
                            value={form.ref} onChange={e => setForm({ ...form, ref: e.target.value })} />
                    </div>
                )}

                <button type="submit" disabled={busy}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-700 hover:to-fuchsia-700 text-white text-sm font-semibold shadow-md shadow-purple-500/25 transition disabled:opacity-50">
                    <Footprints className="w-4 h-4" />{busy ? 'Confirming…' : 'Confirm Walk-in & Generate Receipt'}
                </button>
            </form>

            {lastReceipt && (
                <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div className="text-xs">
                        <div className="font-semibold text-teal-900">Last walk-in confirmed</div>
                        <div className="text-teal-700 font-mono">{lastReceipt.entry_code}</div>
                        <div className="text-teal-600">Receipt: {lastReceipt.receipt_no} · ₱{Number(lastReceipt.amount).toLocaleString()}</div>
                    </div>
                    <button onClick={() => printReceipt(lastReceipt)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0">
                        <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                </div>
            )}

            {entries.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Recent walk-ins</p>
                    <div className="space-y-1.5">
                        {entries.map(e => (
                            <div key={e.id} className="flex justify-between items-center text-xs p-2 rounded-lg bg-slate-50">
                                <div>
                                    <div className="font-mono font-semibold text-slate-800">{e.entry_code}</div>
                                    <div className="text-slate-500">{e.method} · {new Date(e.created_at).toLocaleString()}</div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="text-right">
                                        <div className="font-bold text-slate-900">₱{Number(e.amount).toLocaleString()}</div>
                                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-100 text-teal-700">{e.payment_status}</span>
                                    </div>
                                    <button onClick={() => printReceipt(e)}
                                        className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700">
                                        <Printer className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}

/* ============ PENDING PAYMENTS (self-registration) ============ */
function PendingPayments() {
    const [members, setMembers] = useState<any[]>([])
    const [refs, setRefs] = useState<Record<string, string>>({})
    const { toast } = useToast()

    async function load() {
        const { data } = await supabase
            .from('members').select('*, plans(*)')
            .eq('payment_status', 'pending')
            .order('created_at', { ascending: false })
        setMembers(data ?? [])
    }
    useEffect(() => { load() }, [])

    async function confirm(m: any, method: 'cash' | 'gcash') {
        const ref = refs[m.id] || null
        if (method === 'gcash' && !ref) return toast('GCash reference number is required', 'warning')
        const { error } = await supabase.rpc('submit_payment_request', {
            p_type: 'registration', p_amount: m.plans?.price ?? 0,
            p_method: method, p_gcash_ref: ref, p_member_id: m.id,
            p_payload: { plan_id: m.plan_id },
        })
        if (error) return toast(error.message, 'error')
        toast('Payment request sent for admin approval.', 'success')
        load()
    }

    return (
        <div className={`${cardBase} max-w-4xl p-4 space-y-3`}>
            <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                </div>
                <div>
                    <h2 className="font-bold text-slate-900 text-sm">Pending Payments</h2>
                    <p className="text-[11px] text-slate-500">Self-registered members awaiting payment</p>
                </div>
            </div>

            {members.length === 0 && (
                <div className="py-6 text-center">
                    <div className="w-12 h-12 mx-auto mb-2 rounded-2xl bg-slate-100 flex items-center justify-center">
                        <Clock className="w-6 h-6 text-slate-400" />
                    </div>
                    <p className="text-sm font-medium text-slate-600">No pending payments</p>
                    <p className="text-xs text-slate-400 mt-0.5">All self-registrations are paid.</p>
                </div>
            )}

            <div className="space-y-2">
                {members.map(m => (
                    <div key={m.id} className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl border border-slate-200 hover:border-amber-300 hover:bg-amber-50/30 transition">
                        <div className="flex-1">
                            <div className="font-semibold text-slate-900 text-sm">{m.full_name}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                                {m.member_code} · {m.plans?.name} · ₱{m.plans?.price} · exp {m.expiry_date}
                            </div>
                        </div>
                        <input className="w-40 px-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-teal-500"
                            placeholder="GCash ref (optional)"
                            value={refs[m.id] || ''} onChange={e => setRefs({ ...refs, [m.id]: e.target.value })} />
                        <div className="flex gap-1.5">
                            <button onClick={() => confirm(m, 'cash')}
                                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition">
                                Cash
                            </button>
                            <button onClick={() => confirm(m, 'gcash')}
                                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition">
                                GCash
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

/* ============ PENDING ORDERS (Cashier direct confirm + receipt) ============ */
function PendingOrders() {
    const [orders, setOrders] = useState<any[]>([])
    const [refs, setRefs] = useState<Record<number, string>>({})
    const [methods, setMethods] = useState<Record<number, 'cash' | 'gcash'>>({})
    const [busy, setBusy] = useState<number | null>(null)
    const [lastReceipt, setLastReceipt] = useState<any>(null)
    const { toast } = useToast()

    async function load() {
        const { data } = await supabase
            .from('product_orders')
            .select('*, members(full_name, member_code), products(name, price)')
            .eq('status', 'pending')
            .order('created_at', { ascending: false })
        setOrders(data ?? [])
    }
    useEffect(() => { load() }, [])

    async function confirm(o: any) {
        const method = methods[o.id] ?? 'cash'
        const ref = refs[o.id] || null
        if (method === 'gcash' && !ref) return toast('GCash reference number is required', 'warning')

        setBusy(o.id)
        const { data, error } = await supabase.rpc('confirm_product_order_direct', {
            p_order_id: o.id,
            p_method: method,
            p_gcash_ref: ref,
        })
        setBusy(null)
        if (error) return toast(error.message, 'error')

        setLastReceipt({
            ...data,
            product_name: o.products?.name,
            qty: o.qty,
            order_code: o.order_code,
            customer: o.members?.full_name ?? o.guest_name ?? 'Guest',
            gcash_ref: ref,
        })
        toast(`Order confirmed. Receipt: ${data.receipt_no}`, 'success')
        load()
    }

    function printReceipt(r: any) {
        const w = window.open('', '_blank', 'width=400,height=600')
        if (!w) return
        w.document.write(`
      <html><head><title>Product Order Receipt</title>
      <style>
        body { font-family: monospace; padding: 20px; max-width: 300px; margin: auto; }
        h2 { text-align: center; margin-bottom: 4px; }
        hr { border: none; border-top: 1px dashed #000; margin: 10px 0; }
        .row { display: flex; justify-content: space-between; font-size: 13px; margin: 4px 4px; }
        .total { font-weight: bold; font-size: 16px; }
        .center { text-align: center; font-size: 11px; margin-top: 15px; color: #555; }
      </style></head><body>
        <h2>GYM PRODUCT ORDER</h2>
        <div class="center">Receipt</div>
        <hr />
        <div class="row"><span>Date</span><span>${new Date().toLocaleString()}</span></div>
        <div class="row"><span>Order Code</span><span>${r.order_code}</span></div>
        <div class="row"><span>Customer</span><span>${r.customer}</span></div>
        <div class="row"><span>Product</span><span>${r.product_name} ×${r.qty}</span></div>
        <div class="row"><span>Method</span><span>${r.method}${r.gcash_ref ? ' · ' + r.gcash_ref : ''}</span></div>
        <div class="row"><span>Receipt #</span><span>${r.receipt_no}</span></div>
        <hr />
        <div class="row total"><span>Amount</span><span>₱${Number(r.amount).toLocaleString()}</span></div>
        <hr />
        <div class="center">Thank you!</div>
        <script>window.onload = () => setTimeout(() => window.print(), 300)</script>
      </body></html>
    `)
        w.document.close()
    }

    return (
        <div className={`${cardBase} max-w-4xl p-4 space-y-3`}>
            <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center">
                    <Package className="w-4 h-4" />
                </div>
                <div>
                    <h2 className="font-bold text-slate-900 text-sm">Pending Product Orders</h2>
                    <p className="text-[11px] text-slate-500">Confirm cashier payment & generate receipt</p>
                </div>
            </div>

            {lastReceipt && (
                <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div className="text-xs">
                        <div className="font-semibold text-teal-900">Order confirmed</div>
                        <div className="text-teal-700 font-mono">{lastReceipt.order_code}</div>
                        <div className="text-teal-600">Receipt: {lastReceipt.receipt_no} · ₱{Number(lastReceipt.amount).toLocaleString()}</div>
                    </div>
                    <button onClick={() => printReceipt(lastReceipt)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shrink-0">
                        <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                </div>
            )}

            {orders.length === 0 && (
                <div className="py-6 text-center">
                    <div className="w-12 h-12 mx-auto mb-2 rounded-2xl bg-slate-100 flex items-center justify-center">
                        <Package className="w-6 h-6 text-slate-400" />
                    </div>
                    <p className="text-sm font-medium text-slate-600">No pending orders</p>
                    <p className="text-xs text-slate-400 mt-0.5">All product orders have been processed.</p>
                </div>
            )}

            <div className="space-y-2">
                {orders.map(o => {
                    const method = methods[o.id] ?? 'cash'
                    return (
                        <div key={o.id} className="p-3 rounded-xl border border-slate-200 hover:border-teal-300 hover:bg-teal-50/30 transition space-y-2">
                            <div className="flex justify-between items-start gap-2">
                                <div>
                                    <div className="font-semibold text-slate-900 text-sm">
                                        {o.products?.name ?? 'Product'} ×{o.qty}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                        <span className="font-mono font-semibold text-teal-700">{o.order_code}</span> ·{' '}
                                        {o.members?.full_name ?? o.guest_name ?? 'Guest'}
                                        {(o.members?.member_code || o.guest_phone) && ` (${o.members?.member_code ?? o.guest_phone})`}
                                        {' · '}{new Date(o.created_at).toLocaleString()}
                                    </div>
                                </div>
                                <div className="text-right shrink-0">
                                    <div className="font-bold text-slate-900">₱{Number(o.total).toLocaleString()}</div>
                                </div>
                            </div>

                            <div className="flex gap-2 items-center">
                                <div className="flex gap-1 bg-slate-100 rounded-lg p-0.5">
                                    {(['cash', 'gcash'] as const).map(m => (
                                        <button key={m} onClick={() => setMethods({ ...methods, [o.id]: m })}
                                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize transition ${method === m ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600'
                                                }`}>
                                            {m}
                                        </button>
                                    ))}
                                </div>
                                {method === 'gcash' && (
                                    <input className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-teal-500"
                                        placeholder="GCash ref #" value={refs[o.id] || ''}
                                        onChange={e => setRefs({ ...refs, [o.id]: e.target.value })} />
                                )}
                                <button onClick={() => confirm(o)} disabled={busy === o.id}
                                    className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50 shrink-0">
                                    {busy === o.id ? 'Confirming…' : 'Confirm & Receipt'}
                                </button>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

/* ============ MY REQUESTS ============ */
function MyRequests() {
    const [requests, setRequests] = useState<any[]>([])
    const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')

    async function load() {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return
        const { data } = await supabase
            .from('pending_approvals')
            .select('*, members(full_name, member_code)')
            .eq('requested_by', user.id)
            .order('created_at', { ascending: false })
        setRequests(data ?? [])
    }
    useEffect(() => { load() }, [])

    const filtered = filter === 'all' ? requests : requests.filter(r => r.status === filter)

    return (
        <div className={`${cardBase} max-w-4xl p-4 space-y-3`}>
            <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                        <ListChecks className="w-4 h-4" />
                    </div>
                    <div>
                        <h2 className="font-bold text-slate-900 text-sm">My Requests</h2>
                        <p className="text-[11px] text-slate-500">All payment requests you have submitted</p>
                    </div>
                </div>
                <div className="flex gap-1 flex-wrap">
                    {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
                        <button key={f} onClick={() => setFilter(f)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold capitalize transition ${filter === f ? 'bg-teal-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}>
                            {f}
                        </button>
                    ))}
                </div>
            </div>

            {filtered.length === 0 && (
                <div className="py-6 text-center">
                    <div className="w-12 h-12 mx-auto mb-2 rounded-2xl bg-slate-100 flex items-center justify-center">
                        <ListChecks className="w-6 h-6 text-slate-400" />
                    </div>
                    <p className="text-sm font-medium text-slate-600">No requests found</p>
                    <p className="text-xs text-slate-400 mt-0.5">Try a different filter.</p>
                </div>
            )}

            <div className="space-y-2">
                {filtered.map(r => (
                    <div key={r.id} className="p-3 rounded-xl border border-slate-200 hover:border-slate-300 transition">
                        <div className="flex justify-between items-start gap-3">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-0.5">
                                    <span className="font-semibold text-slate-900 text-sm capitalize">{r.type}</span>
                                    <span className="text-slate-900 font-bold text-sm">₱{Number(r.amount).toLocaleString()}</span>
                                </div>
                                <div className="text-[11px] text-slate-500">
                                    {r.method}{r.gcash_ref && ` · Ref: ${r.gcash_ref}`}
                                    {' · '}{r.members?.full_name ?? 'Walk-in'}
                                    {r.members?.member_code && ` (${r.members.member_code})`}
                                </div>
                                <div className="text-[10px] text-slate-400 mt-0.5">{new Date(r.created_at).toLocaleString()}</div>
                                {r.review_reason && <div className="text-[11px] text-slate-600 mt-0.5">Reason: {r.review_reason}</div>}
                            </div>
                            <span className={`px-2 py-1 rounded-lg text-[10px] font-semibold ${r.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                                    r.status === 'approved' ? 'bg-teal-100 text-teal-700' :
                                        'bg-red-100 text-red-700'
                                }`}>
                                {r.status}
                            </span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}