import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export default function Closing() {
    const [expenses, setExpenses] = useState<any[]>([])
    const [closing, setClosing] = useState<any>(null)
    const [form, setForm] = useState({ description: '', amount: '' })
    const today = new Date().toISOString().slice(0, 10)

    async function load() {
        const { data: e } = await supabase.from('expenses').select('*').gte('created_at', today)
        setExpenses(e ?? [])
        const { data: c } = await supabase.from('daily_closings').select('*').eq('close_date', today).maybeSingle()
        setClosing(c)
    }
    useEffect(() => { load() }, [])

    async function addExpense(e: React.FormEvent) {
        e.preventDefault()
        await supabase.from('expenses').insert({ description: form.description, amount: Number(form.amount) })
        setForm({ description: '', amount: '' }); load()
    }

    async function doClosing() {
        const { data: pays } = await supabase.from('payments').select('*').eq('voided', false).gte('created_at', today)
        const all = pays ?? []
        const grand = all.reduce((s, p) => s + Number(p.amount), 0)
        const online = all.filter(p => p.method === 'gcash').reduce((s, p) => s + Number(p.amount), 0)
        const cash = all.filter(p => p.method === 'cash').reduce((s, p) => s + Number(p.amount), 0)
        const exp = expenses.reduce((s, e) => s + Number(e.amount), 0)
        const balance = grand - exp
        const { error } = await supabase.from('daily_closings').upsert({
            close_date: today, grand_sales: grand, total_expenses: exp,
            balance, online_amount: online, cash_amount: cash
        }, { onConflict: 'close_date' })
        if (!error) load()
    }

    return (
        <div className="p-6 space-y-4">
            <h1 className="text-2xl font-bold">Daily Closing — {today}</h1>
            <form onSubmit={addExpense} className="bg-white p-4 rounded-xl flex gap-2 max-w-2xl">
                <input className="border p-2 flex-1 rounded" placeholder="Expense description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} required />
                <input className="border p-2 w-32 rounded" type="number" placeholder="Amount" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} required />
                <button className="bg-blue-600 text-white px-4 rounded">Add</button>
            </form>
            <div className="bg-white p-4 rounded-xl max-w-2xl">
                <h2 className="font-semibold mb-2">Today's Expenses ({expenses.length})</h2>
                {expenses.map(e => <div key={e.id} className="flex justify-between text-sm py-1 border-b"><span>{e.description}</span><span>₱{e.amount}</span></div>)}
                {!expenses.length && <p className="text-sm text-slate-500">No expenses yet</p>}
            </div>
            <button onClick={doClosing} className="bg-purple-600 text-white px-6 py-2 rounded">Run Daily Closing</button>
            {closing && (
                <div className="bg-green-50 p-4 rounded-xl max-w-2xl space-y-1">
                    <h2 className="font-semibold">Closing Summary — {closing.close_date}</h2>
                    <div>Grand Sales: ₱{closing.grand_sales}</div>
                    <div>Expenses: ₱{closing.total_expenses}</div>
                    <div>Balance: ₱{closing.balance}</div>
                    <div>Cash: ₱{closing.cash_amount}</div>
                    <div>Online (GCash): ₱{closing.online_amount}</div>
                </div>
            )}
        </div>
    )
}