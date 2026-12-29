import { useEffect, useState } from 'react'
import { Receipt, Plus, AlertTriangle, CheckCircle } from 'lucide-react'
import { supabase } from '../supabase'
import { useToast } from '../components/Toast'
import { Card, PageHeader, Button, Input, Spinner, EmptyState } from '../components/ui'

export default function Closing() {
    const [expenses, setExpenses] = useState<any[]>([])
    const [closing, setClosing] = useState<any>(null)
    const [pendingCount, setPendingCount] = useState(0)
    const [pendingAmount, setPendingAmount] = useState(0)
    const [form, setForm] = useState({ description: '', amount: '' })
    const [busy, setBusy] = useState(false)
    const { toast } = useToast()
    const today = new Date().toISOString().slice(0, 10)

    async function load() {
        const { data: e } = await supabase.from('expenses').select('*').gte('created_at', today)
        setExpenses(e ?? [])
        const { data: c } = await supabase.from('daily_closings').select('*').eq('close_date', today).maybeSingle()
        setClosing(c)
        const { data: pa } = await supabase
            .from('pending_approvals').select('amount').eq('status', 'pending').gte('created_at', today)
        const list = pa ?? []
        setPendingCount(list.length)
        setPendingAmount(list.reduce((s, x) => s + Number(x.amount), 0))
    }
    useEffect(() => { load() }, [])

    async function addExpense(e: React.FormEvent) {
        e.preventDefault()
        await supabase.from('expenses').insert({ description: form.description, amount: Number(form.amount) })
        toast('Expense added', 'success')
        setForm({ description: '', amount: '' })
        load()
    }

    async function doClosing() {
        setBusy(true)
        const { data: pays } = await supabase.from('payments').select('*').eq('voided', false).gte('created_at', today)
        const all = pays ?? []
        const grand = all.reduce((s, p) => s + Number(p.amount), 0)
        const online = all.filter(p => p.method === 'gcash').reduce((s, p) => s + Number(p.amount), 0)
        const cash = all.filter(p => p.method === 'cash').reduce((s, p) => s + Number(p.amount), 0)
        const exp = expenses.reduce((s, e) => s + Number(e.amount), 0)
        const balance = grand - exp
        const { error } = await supabase.from('daily_closings').upsert({
            close_date: today, grand_sales: grand, total_expenses: exp, balance, online_amount: online, cash_amount: cash,
        }, { onConflict: 'close_date' })
        setBusy(false)
        if (error) return toast(error.message, 'error')
        toast('Daily closing saved', 'success')
        load()
    }

    return (
        <div className="p-6 space-y-6">
            <PageHeader title={`Daily Closing`} subtitle={today} />

            {pendingCount > 0 && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 max-w-2xl flex gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                        <p className="font-medium text-amber-900">
                            {pendingCount} pending approval{pendingCount > 1 ? 's' : ''} totalling ₱{pendingAmount.toLocaleString()}
                        </p>
                        <p className="text-sm text-amber-800 mt-1">
                            These are not included in today's closing until approved. Please review them in Admin → Approvals.
                        </p>
                    </div>
                </div>
            )}

            <Card className="p-5 max-w-2xl">
                <form onSubmit={addExpense} className="flex gap-2">
                    <Input placeholder="Expense description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required />
                    <Input className="w-32" type="number" placeholder="Amount" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
                    <Button type="submit" icon={<Plus className="w-4 h-4" />}>Add</Button>
                </form>
            </Card>

            <Card className="p-5 max-w-2xl">
                <h2 className="font-semibold mb-3 text-[#0F2A2E]">Today's Expenses ({expenses.length})</h2>
                {expenses.length === 0 && <EmptyState icon={<Receipt className="w-10 h-10" />} title="No expenses yet" />}
                {expenses.map(e => (
                    <div key={e.id} className="flex justify-between text-sm py-2 border-b border-[#DDE6E6]">
                        <span>{e.description}</span>
                        <span className="font-medium">₱{Number(e.amount).toLocaleString()}</span>
                    </div>
                ))}
            </Card>

            <Button onClick={doClosing} disabled={busy} icon={<CheckCircle className="w-4 h-4" />}>
                {busy ? 'Processing…' : 'Run Daily Closing'}
            </Button>

            {closing && (
                <Card className="p-5 max-w-2xl bg-green-50 border-green-200">
                    <h2 className="font-semibold mb-3 text-green-900">Closing Summary — {closing.close_date}</h2>
                    <div className="space-y-1 text-sm">
                        <Row label="Grand Sales" value={`₱${Number(closing.grand_sales).toLocaleString()}`} />
                        <Row label="Expenses" value={`₱${Number(closing.total_expenses).toLocaleString()}`} />
                        <Row label="Balance" value={`₱${Number(closing.balance).toLocaleString()}`} bold />
                        <Row label="Cash" value={`₱${Number(closing.cash_amount).toLocaleString()}`} />
                        <Row label="Online (GCash)" value={`₱${Number(closing.online_amount).toLocaleString()}`} />
                    </div>
                </Card>
            )}
        </div>
    )
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
    return (
        <div className={`flex justify-between ${bold ? 'font-semibold text-green-900 pt-1' : 'text-slate-700'}`}>
            <span>{label}</span><span>{value}</span>
        </div>
    )
}