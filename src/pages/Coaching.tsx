import { useEffect, useState } from 'react'
import { Dumbbell, User, Package, CreditCard } from 'lucide-react'
import { supabase } from '../supabase'
import { useToast } from '../components/Toast'
import { Card, PageHeader, Button, Spinner, Input, Select } from '../components/ui'

export default function Coaching() {
    const [packages, setPackages] = useState<any[]>([])
    const [members, setMembers] = useState<any[]>([])
    const [coaches, setCoaches] = useState<any[]>([])
    const [form, setForm] = useState({ member_id: '', package_id: '', coach_id: '', method: 'cash', gcash_ref: '' })
    const [loading, setLoading] = useState(true)
    const [busy, setBusy] = useState(false)
    const { toast } = useToast()

    useEffect(() => {
        (async () => {
            const { data: pkg } = await supabase.from('coaching_packages').select('*').eq('active', true)
            setPackages(pkg ?? [])
            const { data: mem } = await supabase.from('members').select('*').order('full_name')
            setMembers(mem ?? [])
            const { data: co } = await supabase.from('profiles').select('*').eq('role', 'coach')
            setCoaches(co ?? [])
            setLoading(false)
        })()
    }, [])

    async function sell(e: React.FormEvent) {
        e.preventDefault()
        const pkg = packages.find(p => p.id === Number(form.package_id))
        if (!pkg) return toast('Please select a package', 'warning')
        if (!form.member_id) return toast('Please select a member', 'warning')
        if (form.method === 'gcash' && !form.gcash_ref) return toast('GCash reference number is required', 'warning')

        setBusy(true)
        const { error } = await supabase.rpc('submit_payment_request', {
            p_type: 'coaching',
            p_amount: pkg.price,
            p_method: form.method,
            p_gcash_ref: form.method === 'gcash' ? form.gcash_ref : null,
            p_member_id: form.member_id,
            p_payload: { package_id: pkg.id, sessions: pkg.sessions, coach_id: form.coach_id || null },
        })
        setBusy(false)
        if (error) return toast(error.message, 'error')

        toast(`Coaching request sent for approval: ${pkg.name} — ₱${pkg.price}`, 'success')
        setForm({ member_id: '', package_id: '', coach_id: '', method: 'cash', gcash_ref: '' })
    }

    if (loading) return <div className="p-6"><Spinner /></div>

    return (
        <div className="p-6 space-y-6">
            <PageHeader title="Coaching" subtitle="Sell coaching packages — requests go to admin for approval" />

            <Card className="p-6 max-w-lg space-y-4">
                <div>
                    <h2 className="font-semibold text-[#0F2A2E]">Sell Coaching Package</h2>
                    <p className="text-xs text-slate-500 mt-1">Payment will be sent to admin for approval before activation.</p>
                </div>

                <div>
                    <label className="text-xs font-medium text-slate-600 flex items-center gap-1"><User className="w-3 h-3" /> Member</label>
                    <Select value={form.member_id} onChange={e => setForm({ ...form, member_id: e.target.value })} required>
                        <option value="">Select Member</option>
                        {members.map(m => <option key={m.id} value={m.id}>{m.full_name} {m.member_code ? `(${m.member_code})` : ''}</option>)}
                    </Select>
                </div>

                <div>
                    <label className="text-xs font-medium text-slate-600 flex items-center gap-1"><User className="w-3 h-3" /> Coach</label>
                    <Select value={form.coach_id} onChange={e => setForm({ ...form, coach_id: e.target.value })}>
                        <option value="">No Coach</option>
                        {coaches.map(c => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                    </Select>
                </div>

                <div>
                    <label className="text-xs font-medium text-slate-600 flex items-center gap-1"><Package className="w-3 h-3" /> Package</label>
                    <Select value={form.package_id} onChange={e => setForm({ ...form, package_id: e.target.value })} required>
                        <option value="">Select Package</option>
                        {packages.map(p => <option key={p.id} value={p.id}>{p.name} — ₱{p.price} ({p.sessions} sessions)</option>)}
                    </Select>
                </div>

                <div>
                    <label className="text-xs font-medium text-slate-600 flex items-center gap-1"><CreditCard className="w-3 h-3" /> Payment Method</label>
                    <Select value={form.method} onChange={e => setForm({ ...form, method: e.target.value })}>
                        <option value="cash">Cash</option>
                        <option value="gcash">GCash</option>
                    </Select>
                </div>

                {form.method === 'gcash' && (
                    <Input placeholder="GCash reference number" value={form.gcash_ref} onChange={e => setForm({ ...form, gcash_ref: e.target.value })} />
                )}

                <Button disabled={busy} onClick={sell as any} icon={<Dumbbell className="w-4 h-4" />}>
                    {busy ? 'Sending…' : 'Send for Approval'}
                </Button>
            </Card>
        </div>
    )
}