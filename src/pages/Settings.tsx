import { useEffect, useState } from 'react'
import {
    Save, Plus, Trash2, Edit3, X, Tag, Percent, Dumbbell,
    Settings as SettingsIcon
} from 'lucide-react'
import { supabase } from '../supabase'
import { useToast } from '../components/Toast'

const cardBase = 'bg-white rounded-2xl border border-slate-200/80 shadow-sm'
const inputBase = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition placeholder:text-slate-400'
const labelBase = 'text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1 block'

export default function Settings() {
    const [tab, setTab] = useState<'general' | 'plans' | 'packages' | 'discounts'>('general')

    const tabs = [
        { id: 'general', label: 'General', icon: SettingsIcon },
        { id: 'plans', label: 'Plans', icon: Tag },
        { id: 'packages', label: 'Coaching Packages', icon: Dumbbell },
        { id: 'discounts', label: 'Discounts', icon: Percent },
    ] as const

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-50 to-teal-50/30">
            <div className="max-w-7xl mx-auto px-4 py-4 space-y-3">

                <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900">Settings</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Gym configuration, plans, packages and discounts</p>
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
                                <Icon className="w-3.5 h-3.5" />{t.label}
                            </button>
                        )
                    })}
                </div>

                {tab === 'general' && <General />}
                {tab === 'plans' && <Plans />}
                {tab === 'packages' && <Packages />}
                {tab === 'discounts' && <Discounts />}
            </div>
        </div>
    )
}

/* ============ GENERAL ============ */
function General() {
    const [s, setS] = useState<any>(null)
    const [busy, setBusy] = useState(false)
    const { toast } = useToast()

    useEffect(() => {
        supabase.from('settings').select('*').single().then(({ data }) => setS(data))
    }, [])

    async function save() {
        setBusy(true)
        const { error } = await supabase.from('settings').update({
            gym_name: s.gym_name,
            coach_split_pct: s.coach_split_pct,
            gym_split_pct: s.gym_split_pct,
            expiring_days: s.expiring_days,
            walkin_rate: s.walkin_rate,
        }).eq('id', 1)
        setBusy(false)
        if (error) return toast(error.message, 'error')
        toast('Settings saved', 'success')
    }

    if (!s) return <p className="text-sm text-slate-500">Loading…</p>

    return (
        <div className={`${cardBase} p-5 max-w-lg space-y-4`}>
            <div>
                <h2 className="font-bold text-slate-900 text-sm">General Settings</h2>
                <p className="text-[11px] text-slate-500 mt-0.5">Gym info, split percentages, expiring window and walk-in rate</p>
            </div>

            <div>
                <label className={labelBase}>Gym Name</label>
                <input className={inputBase} value={s.gym_name || ''}
                    onChange={e => setS({ ...s, gym_name: e.target.value })} />
            </div>

            <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className={labelBase}>Coach Split %</label>
                    <input className={inputBase} type="number" value={s.coach_split_pct || 0}
                        onChange={e => setS({ ...s, coach_split_pct: Number(e.target.value) })} />
                </div>
                <div>
                    <label className={labelBase}>Gym Split %</label>
                    <input className={inputBase} type="number" value={s.gym_split_pct || 0}
                        onChange={e => setS({ ...s, gym_split_pct: Number(e.target.value) })} />
                </div>
            </div>

            <div>
                <label className={labelBase}>Expiring Window (days)</label>
                <input className={inputBase} type="number" value={s.expiring_days || 7}
                    onChange={e => setS({ ...s, expiring_days: Number(e.target.value) })} />
                <p className="text-[10px] text-slate-400 mt-1">Members expiring within this many days are shown as "Expiring soon"</p>
            </div>

            {/* Walk-in Rate */}
            <div>
                <label className={labelBase}>Walk-in Rate (₱)</label>
                <input className={inputBase} type="number" value={s.walkin_rate || 200}
                    onChange={e => setS({ ...s, walkin_rate: Number(e.target.value) })} />
                <p className="text-[10px] text-slate-400 mt-1">Default amount for walk-in customers (shown on QR page)</p>
            </div>

            <button onClick={save} disabled={busy}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-semibold shadow-md shadow-teal-500/25 disabled:opacity-50">
                <Save className="w-4 h-4" />
                {busy ? 'Saving…' : 'Save Settings'}
            </button>
        </div>
    )
}

/* ============ PLANS ============ */
function Plans() {
    const [plans, setPlans] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [showForm, setShowForm] = useState(false)
    const [editing, setEditing] = useState<any>(null)
    const { toast } = useToast()

    async function load() {
        setLoading(true)
        const { data } = await supabase.from('plans').select('*').order('id')
        setPlans(data ?? [])
        setLoading(false)
    }
    useEffect(() => { load() }, [])

    async function remove(p: any) {
        if (!confirm(`Delete plan "${p.name}"?`)) return
        const { error } = await supabase.from('plans').delete().eq('id', p.id)
        if (error) return toast(error.message, 'error')
        toast(`Deleted ${p.name}`, 'success')
        load()
    }

    async function toggle(p: any) {
        const { error } = await supabase.from('plans').update({ active: !p.active }).eq('id', p.id)
        if (error) return toast(error.message, 'error')
        load()
    }

    return (
        <div className="space-y-3">
            <div className="flex justify-between items-center">
                <p className="text-xs text-slate-500">{plans.length} plan{plans.length === 1 ? '' : 's'}</p>
                <button onClick={() => { setEditing(null); setShowForm(true) }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-semibold shadow-md shadow-teal-500/25">
                    <Plus className="w-3.5 h-3.5" /> Add Plan
                </button>
            </div>

            {loading && <p className="text-sm text-slate-500">Loading…</p>}

            {!loading && plans.length === 0 && (
                <div className={`${cardBase} p-8 text-center`}>
                    <Tag className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-600">No plans yet</p>
                    <p className="text-xs text-slate-400">Click "Add Plan" to create membership plans.</p>
                </div>
            )}

            <div className="space-y-2">
                {plans.map(p => (
                    <div key={p.id} className={`${cardBase} p-3 flex items-center gap-3`}>
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${p.active ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-400'
                            }`}>
                            <Tag className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <b className="text-slate-900 text-sm">{p.name}</b>
                                {!p.active && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">Inactive</span>}
                            </div>
                            <div className="text-[11px] text-slate-500">
                                ₱{Number(p.price).toLocaleString()} · {p.duration_days} days
                            </div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                            <button onClick={() => toggle(p)}
                                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold">
                                {p.active ? 'Disable' : 'Enable'}
                            </button>
                            <button onClick={() => { setEditing(p); setShowForm(true) }}
                                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700">
                                <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => remove(p)}
                                className="px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600">
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {showForm && (
                <SimpleForm
                    title={editing ? 'Edit Plan' : 'Add Plan'}
                    fields={[
                        { key: 'name', label: 'Plan Name', type: 'text', placeholder: 'e.g., Regular' },
                        { key: 'price', label: 'Price (₱)', type: 'number', placeholder: '0' },
                        { key: 'duration_days', label: 'Duration (days)', type: 'number', placeholder: '30' },
                    ]}
                    initial={editing ?? { name: '', price: '', duration_days: 30, active: true }}
                    table="plans"
                    onClose={() => setShowForm(false)}
                    onSaved={() => { setShowForm(false); load() }}
                />
            )}
        </div>
    )
}

/* ============ COACHING PACKAGES ============ */
function Packages() {
    const [packages, setPackages] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [showForm, setShowForm] = useState(false)
    const [editing, setEditing] = useState<any>(null)
    const { toast } = useToast()

    async function load() {
        setLoading(true)
        const { data } = await supabase.from('coaching_packages').select('*').order('id')
        setPackages(data ?? [])
        setLoading(false)
    }
    useEffect(() => { load() }, [])

    async function remove(p: any) {
        if (!confirm(`Delete package "${p.name}"?`)) return
        const { error } = await supabase.from('coaching_packages').delete().eq('id', p.id)
        if (error) return toast(error.message, 'error')
        toast(`Deleted ${p.name}`, 'success')
        load()
    }

    async function toggle(p: any) {
        const { error } = await supabase.from('coaching_packages').update({ active: !p.active }).eq('id', p.id)
        if (error) return toast(error.message, 'error')
        load()
    }

    return (
        <div className="space-y-3">
            <div className="flex justify-between items-center">
                <p className="text-xs text-slate-500">{packages.length} package{packages.length === 1 ? '' : 's'}</p>
                <button onClick={() => { setEditing(null); setShowForm(true) }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-semibold shadow-md shadow-teal-500/25">
                    <Plus className="w-3.5 h-3.5" /> Add Package
                </button>
            </div>

            {loading && <p className="text-sm text-slate-500">Loading…</p>}

            {!loading && packages.length === 0 && (
                <div className={`${cardBase} p-8 text-center`}>
                    <Dumbbell className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-600">No coaching packages yet</p>
                    <p className="text-xs text-slate-400">Click "Add Package" to create packages.</p>
                </div>
            )}

            <div className="space-y-2">
                {packages.map(p => (
                    <div key={p.id} className={`${cardBase} p-3 flex items-center gap-3`}>
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${p.active ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-400'
                            }`}>
                            <Dumbbell className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <b className="text-slate-900 text-sm">{p.name}</b>
                                {!p.active && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">Inactive</span>}
                            </div>
                            <div className="text-[11px] text-slate-500">
                                ₱{Number(p.price).toLocaleString()} · {p.sessions} sessions
                            </div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                            <button onClick={() => toggle(p)}
                                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold">
                                {p.active ? 'Disable' : 'Enable'}
                            </button>
                            <button onClick={() => { setEditing(p); setShowForm(true) }}
                                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700">
                                <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => remove(p)}
                                className="px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600">
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {showForm && (
                <SimpleForm
                    title={editing ? 'Edit Package' : 'Add Package'}
                    fields={[
                        { key: 'name', label: 'Package Name', type: 'text', placeholder: 'e.g., 12 Session' },
                        { key: 'sessions', label: 'Sessions', type: 'number', placeholder: '12' },
                        { key: 'price', label: 'Price (₱)', type: 'number', placeholder: '0' },
                    ]}
                    initial={editing ?? { name: '', sessions: 12, price: '', active: true }}
                    table="coaching_packages"
                    onClose={() => setShowForm(false)}
                    onSaved={() => { setShowForm(false); load() }}
                />
            )}
        </div>
    )
}

/* ============ DISCOUNTS ============ */
function Discounts() {
    const [discounts, setDiscounts] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [showForm, setShowForm] = useState(false)
    const [editing, setEditing] = useState<any>(null)
    const { toast } = useToast()

    async function load() {
        setLoading(true)
        const { data } = await supabase.from('discounts').select('*').order('id')
        setDiscounts(data ?? [])
        setLoading(false)
    }
    useEffect(() => { load() }, [])

    async function remove(d: any) {
        if (!confirm(`Delete discount "${d.name}"?`)) return
        const { error } = await supabase.from('discounts').delete().eq('id', d.id)
        if (error) return toast(error.message, 'error')
        toast(`Deleted ${d.name}`, 'success')
        load()
    }

    async function toggle(d: any) {
        const { error } = await supabase.from('discounts').update({ active: !d.active }).eq('id', d.id)
        if (error) return toast(error.message, 'error')
        load()
    }

    return (
        <div className="space-y-3">
            <div className="flex justify-between items-center">
                <p className="text-xs text-slate-500">{discounts.length} discount{discounts.length === 1 ? '' : 's'}</p>
                <button onClick={() => { setEditing(null); setShowForm(true) }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-semibold shadow-md shadow-teal-500/25">
                    <Plus className="w-3.5 h-3.5" /> Add Discount
                </button>
            </div>

            {loading && <p className="text-sm text-slate-500">Loading…</p>}

            {!loading && discounts.length === 0 && (
                <div className={`${cardBase} p-8 text-center`}>
                    <Percent className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-600">No discounts yet</p>
                    <p className="text-xs text-slate-400">Click "Add Discount" to create discounts.</p>
                </div>
            )}

            <div className="space-y-2">
                {discounts.map(d => (
                    <div key={d.id} className={`${cardBase} p-3 flex items-center gap-3`}>
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${d.active ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-400'
                            }`}>
                            <Percent className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                                <b className="text-slate-900 text-sm">{d.name}</b>
                                {!d.active && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">Inactive</span>}
                            </div>
                            <div className="text-[11px] text-slate-500">{d.percent}% off</div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                            <button onClick={() => toggle(d)}
                                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold">
                                {d.active ? 'Disable' : 'Enable'}
                            </button>
                            <button onClick={() => { setEditing(d); setShowForm(true) }}
                                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700">
                                <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => remove(d)}
                                className="px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600">
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {showForm && (
                <SimpleForm
                    title={editing ? 'Edit Discount' : 'Add Discount'}
                    fields={[
                        { key: 'name', label: 'Discount Name', type: 'text', placeholder: 'e.g., Student' },
                        { key: 'percent', label: 'Percent (%)', type: 'number', placeholder: '10' },
                    ]}
                    initial={editing ?? { name: '', percent: 10, active: true }}
                    table="discounts"
                    onClose={() => setShowForm(false)}
                    onSaved={() => { setShowForm(false); load() }}
                />
            )}
        </div>
    )
}

/* ============ SIMPLE FORM (reusable for plans/packages/discounts) ============ */
function SimpleForm({
    title, fields, initial, table, onClose, onSaved
}: {
    title: string
    fields: { key: string; label: string; type: 'text' | 'number'; placeholder: string }[]
    initial: any
    table: 'plans' | 'coaching_packages' | 'discounts'
    onClose: () => void
    onSaved: () => void
}) {
    const isEdit = !!initial?.id
    const [form, setForm] = useState<any>(initial)
    const [busy, setBusy] = useState(false)
    const { toast } = useToast()

    async function save(e: React.FormEvent) {
        e.preventDefault()
        setBusy(true)

        const payload: any = { active: form.active ?? true }
        fields.forEach(f => {
            payload[f.key] = f.type === 'number' ? Number(form[f.key]) : form[f.key]
        })

        if (isEdit) {
            const { error } = await supabase.from(table).update(payload).eq('id', initial.id)
            if (error) { setBusy(false); return toast(error.message, 'error') }
        } else {
            const { error } = await supabase.from(table).insert(payload)
            if (error) { setBusy(false); return toast(error.message, 'error') }
        }

        setBusy(false)
        toast(isEdit ? 'Updated' : 'Added', 'success')
        onSaved()
    }

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <form onSubmit={save} className="bg-white rounded-2xl w-full max-w-md overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="font-bold text-slate-900 text-sm">{title}</h2>
                    <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-5 space-y-3">
                    {fields.map(f => (
                        <div key={f.key}>
                            <label className={labelBase}>{f.label}</label>
                            <input
                                className={inputBase}
                                type={f.type}
                                placeholder={f.placeholder}
                                value={form[f.key] ?? ''}
                                onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                                required
                            />
                        </div>
                    ))}

                    <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input type="checkbox" checked={form.active ?? true}
                            onChange={e => setForm({ ...form, active: e.target.checked })} />
                        Active
                    </label>
                </div>

                <div className="px-5 py-3 border-t border-slate-100 flex gap-2 justify-end">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">
                        Cancel
                    </button>
                    <button type="submit" disabled={busy}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-semibold shadow-md shadow-teal-500/25 disabled:opacity-50">
                        <Save className="w-3.5 h-3.5" />
                        {busy ? 'Saving…' : isEdit ? 'Save Changes' : 'Add'}
                    </button>
                </div>
            </form>
        </div>
    )
}