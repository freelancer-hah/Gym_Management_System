import { useEffect, useState } from 'react'
import {
    FileBarChart, Download, Calendar, TrendingUp, Users, Package,
    Footprints, Dumbbell, Receipt, Clock
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { supabase } from '../supabase'
import { useToast } from '../components/Toast'
import { Card, Badge, Spinner } from '../components/ui'

type ReportTab = 'sales' | 'products' | 'members' | 'walkin' | 'coaching' | 'expenses' | 'attendance' | 'audit'

export default function Reports() {
    const [tab, setTab] = useState<ReportTab>('sales')
    const [fromDate, setFromDate] = useState(() => {
        const d = new Date(); d.setDate(d.getDate() - 30)
        return d.toISOString().slice(0, 10)
    })
    const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10))
    const [preset, setPreset] = useState<'today' | 'week' | 'month' | 'year' | 'custom'>('month')
    const [data, setData] = useState<any>({
        payments: [], members: [], products: [], walkin: [], expenses: [],
        checkins: [], closing: [], approvals: [], product_orders: []
    })
    const [loading, setLoading] = useState(true)

    function applyPreset(p: typeof preset) {
        setPreset(p)
        const now = new Date()
        if (p === 'today') {
            const t = now.toISOString().slice(0, 10)
            setFromDate(t); setToDate(t)
        } else if (p === 'week') {
            const d = new Date(now); d.setDate(d.getDate() - 6)
            setFromDate(d.toISOString().slice(0, 10)); setToDate(now.toISOString().slice(0, 10))
        } else if (p === 'month') {
            const d = new Date(now); d.setDate(d.getDate() - 29)
            setFromDate(d.toISOString().slice(0, 10)); setToDate(now.toISOString().slice(0, 10))
        } else if (p === 'year') {
            const d = new Date(now); d.setFullYear(d.getFullYear() - 1)
            setFromDate(d.toISOString().slice(0, 10)); setToDate(now.toISOString().slice(0, 10))
        }
    }

    async function load() {
        setLoading(true)
        const from = new Date(fromDate).toISOString()
        const to = new Date(toDate + 'T23:59:59').toISOString()

        const [pays, mems, prods, wks, exps, chks, clos, apps, orders] = await Promise.all([
            supabase.from('payments').select('*').eq('voided', false).gte('created_at', from).lte('created_at', to).order('created_at', { ascending: false }),
            supabase.from('members').select('*, plans(*)'),
            supabase.from('products').select('*'),
            supabase.from('walkin_entries').select('*').gte('created_at', from).lte('created_at', to).order('created_at', { ascending: false }),
            supabase.from('expenses').select('*').gte('created_at', from).lte('created_at', to).order('created_at', { ascending: false }),
            supabase.from('checkins').select('*, members(full_name)').gte('created_at', from).lte('created_at', to),
            supabase.from('daily_closings').select('*').gte('close_date', fromDate).lte('close_date', toDate).order('close_date', { ascending: false }),
            supabase.from('pending_approvals').select('*').eq('status', 'pending'),
            supabase.from('product_orders').select('*, products(name, price)').eq('status', 'paid').gte('created_at', from).lte('created_at', to),
        ])

        setData({
            payments: pays.data ?? [],
            members: mems.data ?? [],
            products: prods.data ?? [],
            walkin: wks.data ?? [],
            expenses: exps.data ?? [],
            checkins: chks.data ?? [],
            closing: clos.data ?? [],
            approvals: apps.data ?? [],
            product_orders: orders.data ?? [],
        })
        setLoading(false)
    }

    useEffect(() => { load() }, [fromDate, toDate])

    const tabs: { id: ReportTab; label: string; icon: any }[] = [
        { id: 'sales', label: 'Sales', icon: TrendingUp },
        { id: 'products', label: 'Products', icon: Package },
        { id: 'members', label: 'Members', icon: Users },
        { id: 'walkin', label: 'Walk-in', icon: Footprints },
        { id: 'coaching', label: 'Coaching', icon: Dumbbell },
        { id: 'expenses', label: 'Expenses', icon: Receipt },
        { id: 'attendance', label: 'Attendance', icon: Clock },
        { id: 'audit', label: 'Audit', icon: FileBarChart },
    ]

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-50 to-teal-50/30">
            <div className="max-w-7xl mx-auto px-4 py-4 space-y-4">
                <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
                        <FileBarChart className="w-5 h-5 text-teal-600" /> Reports
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">Business insights, sales, products, members and more</p>
                </div>

                <Card className="p-4">
                    <div className="flex flex-wrap items-end gap-3">
                        <div className="flex gap-1 bg-slate-100 rounded-xl p-1">
                            {(['today', 'week', 'month', 'year', 'custom'] as const).map(p => (
                                <button key={p} onClick={() => applyPreset(p)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${preset === p ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-white'
                                        }`}>
                                    {p === 'week' ? '7 days' : p === 'month' ? '30 days' : p === 'year' ? '1 year' : p}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-slate-400" />
                            <input type="date" value={fromDate} onChange={e => { setFromDate(e.target.value); setPreset('custom') }}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-teal-500" />
                            <span className="text-slate-400 text-xs">to</span>
                            <input type="date" value={toDate} onChange={e => { setToDate(e.target.value); setPreset('custom') }}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-teal-500" />
                        </div>
                    </div>
                </Card>

                <div className="flex gap-1.5 flex-wrap">
                    {tabs.map(t => {
                        const Icon = t.icon
                        const active = tab === t.id
                        return (
                            <button key={t.id} onClick={() => setTab(t.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${active
                                        ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-500/25'
                                        : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300 hover:text-teal-700'
                                    }`}>
                                <Icon className="w-3.5 h-3.5" />{t.label}
                            </button>
                        )
                    })}
                </div>

                {loading && <Spinner />}

                {!loading && tab === 'sales' && <SalesReport data={data} fromDate={fromDate} toDate={toDate} />}
                {!loading && tab === 'products' && <ProductsReport data={data} fromDate={fromDate} toDate={toDate} />}
                {!loading && tab === 'members' && <MembersReport data={data} />}
                {!loading && tab === 'walkin' && <WalkinReport data={data} />}
                {!loading && tab === 'coaching' && <CoachingReport data={data} />}
                {!loading && tab === 'expenses' && <ExpensesReport data={data} fromDate={fromDate} toDate={toDate} />}
                {!loading && tab === 'attendance' && <AttendanceReport data={data} />}
                {!loading && tab === 'audit' && <AuditReport data={data} />}
            </div>
        </div>
    )
}

/* ============ SALES REPORT ============ */
function SalesReport({ data, fromDate, toDate }: any) {
    const { toast } = useToast()
    const pays = data.payments
    const totalSales = pays.reduce((s: number, p: any) => s + Number(p.amount), 0)
    const cash = pays.filter((p: any) => p.method === 'cash').reduce((s: number, p: any) => s + Number(p.amount), 0)
    const gcash = pays.filter((p: any) => p.method === 'gcash').reduce((s: number, p: any) => s + Number(p.amount), 0)

    const byType = ['registration', 'renewal', 'walkin', 'coaching', 'product'].map(type => ({
        type, count: pays.filter((p: any) => p.type === type).length,
        total: pays.filter((p: any) => p.type === type).reduce((s: number, p: any) => s + Number(p.amount), 0),
    }))

    function exportExcel() {
        const ws = XLSX.utils.json_to_sheet(pays.map((p: any) => ({
            Date: new Date(p.created_at).toLocaleString(),
            Type: p.type, Amount: Number(p.amount), Method: p.method,
            'GCash Ref': p.gcash_ref ?? '', Receipt: p.receipt_no ?? '',
        })))
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, 'Sales')
        XLSX.writeFile(wb, `sales-${fromDate}-to-${toDate}.xlsx`)
        toast('Sales report exported', 'success')
    }

    return (
        <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-3">
                <Card className="p-4"><p className="text-xs text-slate-500">Total Sales</p><p className="text-2xl font-bold text-slate-900 mt-1">₱{totalSales.toLocaleString()}</p><p className="text-xs text-slate-400 mt-1">{pays.length} transactions</p></Card>
                <Card className="p-4"><p className="text-xs text-teal-600">Cash</p><p className="text-2xl font-bold text-teal-700 mt-1">₱{cash.toLocaleString()}</p></Card>
                <Card className="p-4"><p className="text-xs text-blue-600">GCash</p><p className="text-2xl font-bold text-blue-700 mt-1">₱{gcash.toLocaleString()}</p></Card>
            </div>

            <Card className="p-5">
                <div className="flex justify-between items-center mb-3">
                    <h3 className="font-semibold text-slate-900 text-sm">Sales by Type</h3>
                    <button onClick={exportExcel} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">
                        <Download className="w-3.5 h-3.5" /> Export
                    </button>
                </div>
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">Type</th><th className="py-2">Count</th><th className="py-2 text-right">Total</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {byType.map(t => (
                            <tr key={t.type}><td className="py-2 capitalize font-medium">{t.type}</td><td className="py-2 text-slate-600">{t.count}</td><td className="py-2 text-right font-semibold">₱{t.total.toLocaleString()}</td></tr>
                        ))}
                    </tbody>
                </table>
            </Card>

            <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-3">Recent Transactions ({pays.length})</h3>
                {pays.length === 0 && <p className="text-xs text-slate-400">No sales in this period.</p>}
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">Date</th><th className="py-2">Type</th><th className="py-2">Method</th><th className="py-2">Receipt</th><th className="py-2 text-right">Amount</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {pays.slice(0, 30).map((p: any) => (
                            <tr key={p.id}>
                                <td className="py-2 text-xs text-slate-600">{new Date(p.created_at).toLocaleString()}</td>
                                <td className="py-2 capitalize">{p.type}</td>
                                <td className="py-2 text-xs">{p.method}{p.gcash_ref && ` · ${p.gcash_ref}`}</td>
                                <td className="py-2 text-xs font-mono text-slate-500">{p.receipt_no}</td>
                                <td className="py-2 text-right font-semibold">₱{Number(p.amount).toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    )
}

/* ============ PRODUCTS REPORT (product_orders se) ============ */
function ProductsReport({ data, fromDate, toDate }: any) {
    const { toast } = useToast()
    const orders = data.product_orders
    const products = data.products

    const byProduct: Record<string, { name: string; qty: number; revenue: number }> = {}
    orders.forEach((o: any) => {
        const key = String(o.product_id)
        if (!byProduct[key]) byProduct[key] = { name: o.products?.name ?? 'Unknown', qty: 0, revenue: 0 }
        byProduct[key].qty += o.qty
        byProduct[key].revenue += Number(o.total)
    })

    const sorted = Object.values(byProduct).sort((a, b) => b.revenue - a.revenue)
    const totalRevenue = sorted.reduce((s, x) => s + x.revenue, 0)
    const totalQty = sorted.reduce((s, x) => s + x.qty, 0)

    function exportExcel() {
        const ws = XLSX.utils.json_to_sheet(sorted.map(s => ({
            Product: s.name, 'Qty Sold': s.qty, Revenue: s.revenue
        })))
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, 'Product Sales')
        XLSX.writeFile(wb, `products-${fromDate}-to-${toDate}.xlsx`)
        toast('Products report exported', 'success')
    }

    return (
        <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-3">
                <Card className="p-4"><p className="text-xs text-slate-500">Product Revenue</p><p className="text-2xl font-bold text-slate-900 mt-1">₱{totalRevenue.toLocaleString()}</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Items Sold</p><p className="text-2xl font-bold text-slate-900 mt-1">{totalQty}</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Catalog</p><p className="text-2xl font-bold text-slate-900 mt-1">{products.length}</p></Card>
            </div>

            <Card className="p-5">
                <div className="flex justify-between items-center mb-3">
                    <h3 className="font-semibold text-slate-900 text-sm flex items-center gap-2">
                        <Package className="w-4 h-4 text-purple-600" /> Best Sellers
                    </h3>
                    <button onClick={exportExcel} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">
                        <Download className="w-3.5 h-3.5" /> Export
                    </button>
                </div>
                {sorted.length === 0 && <p className="text-xs text-slate-400">No product sales in this period.</p>}
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">#</th><th className="py-2">Product</th><th className="py-2">Qty</th><th className="py-2 text-right">Revenue</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {sorted.map((s, i) => (
                            <tr key={s.name}><td className="py-2 text-xs text-slate-400">{i + 1}</td><td className="py-2 font-medium">{s.name}</td><td className="py-2 text-slate-600">{s.qty}</td><td className="py-2 text-right font-semibold">₱{s.revenue.toLocaleString()}</td></tr>
                        ))}
                    </tbody>
                </table>
            </Card>

            <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-3">Current Stock ({products.length})</h3>
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">Product</th><th className="py-2">Price</th><th className="py-2">Stock</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {products.map((p: any) => (
                            <tr key={p.id}>
                                <td className="py-2 font-medium">{p.name}</td>
                                <td className="py-2 text-slate-600">₱{Number(p.price).toLocaleString()}</td>
                                <td className="py-2"><span className={`px-2 py-0.5 rounded text-xs font-semibold ${p.stock <= 0 ? 'bg-red-100 text-red-700' :
                                        p.stock < 10 ? 'bg-amber-100 text-amber-700' : 'bg-teal-100 text-teal-700'
                                    }`}>{p.stock}</span></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    )
}

/* ============ MEMBERS REPORT ============ */
function MembersReport({ data }: any) {
    const members = data.members
    const now = new Date()
    const active = members.filter((m: any) => new Date(m.expiry_date) >= now)
    const expired = members.filter((m: any) => new Date(m.expiry_date) < now)

    const byPlan: Record<string, number> = {}
    members.forEach((m: any) => {
        const p = m.plans?.name ?? 'Unknown'
        byPlan[p] = (byPlan[p] ?? 0) + 1
    })

    return (
        <div className="space-y-4">
            <div className="grid sm:grid-cols-4 gap-3">
                <Card className="p-4"><p className="text-xs text-slate-500">Total Members</p><p className="text-2xl font-bold mt-1">{members.length}</p></Card>
                <Card className="p-4"><p className="text-xs text-teal-600">Active</p><p className="text-2xl font-bold text-teal-700 mt-1">{active.length}</p></Card>
                <Card className="p-4"><p className="text-xs text-red-600">Expired</p><p className="text-2xl font-bold text-red-600 mt-1">{expired.length}</p></Card>
                <Card className="p-4"><p className="text-xs text-amber-600">Expiring (7d)</p>
                    <p className="text-2xl font-bold text-amber-600 mt-1">{members.filter((m: any) => { const d = (new Date(m.expiry_date).getTime() - now.getTime()) / 86400000; return d >= 0 && d <= 7 }).length}</p>
                </Card>
            </div>

            <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-3">Plan Popularity</h3>
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">Plan</th><th className="py-2 text-right">Members</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {Object.entries(byPlan).map(([plan, count]) => (
                            <tr key={plan}><td className="py-2 font-medium">{plan}</td><td className="py-2 text-right font-semibold">{count}</td></tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    )
}

/* ============ WALK-IN REPORT ============ */
function WalkinReport({ data }: any) {
    const walkin = data.walkin
    const total = walkin.reduce((s: number, w: any) => s + Number(w.amount), 0)
    const cash = walkin.filter((w: any) => w.method === 'cash').reduce((s: number, w: any) => s + Number(w.amount), 0)
    const gcash = total - cash

    return (
        <div className="space-y-4">
            <div className="grid sm:grid-cols-4 gap-3">
                <Card className="p-4"><p className="text-xs text-slate-500">Walk-ins</p><p className="text-2xl font-bold mt-1">{walkin.length}</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Revenue</p><p className="text-2xl font-bold text-teal-700 mt-1">₱{total.toLocaleString()}</p></Card>
                <Card className="p-4"><p className="text-xs text-teal-600">Cash</p><p className="text-2xl font-bold text-teal-700 mt-1">₱{cash.toLocaleString()}</p></Card>
                <Card className="p-4"><p className="text-xs text-blue-600">GCash</p><p className="text-2xl font-bold text-blue-700 mt-1">₱{gcash.toLocaleString()}</p></Card>
            </div>

            <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-3">Recent Walk-ins ({walkin.length})</h3>
                {walkin.length === 0 && <p className="text-xs text-slate-400">No walk-ins in this period.</p>}
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">Entry Code</th><th className="py-2">Date</th><th className="py-2">Method</th><th className="py-2 text-right">Amount</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {walkin.slice(0, 30).map((w: any) => (
                            <tr key={w.id}>
                                <td className="py-2 font-mono text-xs">{w.entry_code}</td>
                                <td className="py-2 text-xs text-slate-600">{new Date(w.created_at).toLocaleString()}</td>
                                <td className="py-2 text-xs">{w.method}</td>
                                <td className="py-2 text-right font-semibold">₱{Number(w.amount).toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    )
}

/* ============ COACHING REPORT ============ */
function CoachingReport({ data }: any) {
    const pays = data.payments.filter((p: any) => p.type === 'coaching')
    const total = pays.reduce((s: number, p: any) => s + Number(p.amount), 0)

    return (
        <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-3">
                <Card className="p-4"><p className="text-xs text-slate-500">Coaching Sales</p><p className="text-2xl font-bold mt-1">{pays.length}</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Revenue</p><p className="text-2xl font-bold text-teal-700 mt-1">₱{total.toLocaleString()}</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Coach 40%</p><p className="text-2xl font-bold text-purple-700 mt-1">₱{(total * 0.4).toLocaleString()}</p></Card>
            </div>

            <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-3">Coaching Transactions ({pays.length})</h3>
                {pays.length === 0 && <p className="text-xs text-slate-400">No coaching sales in this period.</p>}
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">Date</th><th className="py-2">Method</th><th className="py-2">Receipt</th><th className="py-2 text-right">Amount</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {pays.map((p: any) => (
                            <tr key={p.id}>
                                <td className="py-2 text-xs text-slate-600">{new Date(p.created_at).toLocaleString()}</td>
                                <td className="py-2 text-xs">{p.method}</td>
                                <td className="py-2 text-xs font-mono">{p.receipt_no}</td>
                                <td className="py-2 text-right font-semibold">₱{Number(p.amount).toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    )
}

/* ============ EXPENSES REPORT ============ */
function ExpensesReport({ data, fromDate, toDate }: any) {
    const expenses = data.expenses
    const payments = data.payments
    const totalExp = expenses.reduce((s: number, e: any) => s + Number(e.amount), 0)
    const totalSales = payments.reduce((s: number, p: any) => s + Number(p.amount), 0)
    const net = totalSales - totalExp

    return (
        <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-3">
                <Card className="p-4"><p className="text-xs text-slate-500">Expenses</p><p className="text-2xl font-bold text-red-600 mt-1">₱{totalExp.toLocaleString()}</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Sales</p><p className="text-2xl font-bold text-teal-700 mt-1">₱{totalSales.toLocaleString()}</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Net</p><p className={`text-2xl font-bold mt-1 ${net >= 0 ? 'text-teal-700' : 'text-red-600'}`}>₱{net.toLocaleString()}</p></Card>
            </div>

            <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-3">Expenses ({expenses.length})</h3>
                {expenses.length === 0 && <p className="text-xs text-slate-400">No expenses in this period.</p>}
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">Date</th><th className="py-2">Description</th><th className="py-2 text-right">Amount</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {expenses.map((e: any) => (
                            <tr key={e.id}>
                                <td className="py-2 text-xs text-slate-600">{new Date(e.created_at).toLocaleString()}</td>
                                <td className="py-2">{e.description}</td>
                                <td className="py-2 text-right font-semibold">₱{Number(e.amount).toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    )
}

/* ============ ATTENDANCE REPORT ============ */
function AttendanceReport({ data }: any) {
    const checkins = data.checkins
    const byDay: Record<string, number> = {}
    checkins.forEach((c: any) => {
        const day = new Date(c.created_at).toISOString().slice(0, 10)
        byDay[day] = (byDay[day] ?? 0) + 1
    })
    const sortedDays = Object.entries(byDay).sort((a, b) => b[0].localeCompare(a[0]))

    return (
        <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
                <Card className="p-4"><p className="text-xs text-slate-500">Total Check-ins</p><p className="text-2xl font-bold mt-1">{checkins.length}</p></Card>
                <Card className="p-4"><p className="text-xs text-slate-500">Active Days</p><p className="text-2xl font-bold mt-1">{sortedDays.length}</p></Card>
            </div>

            <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-3">Check-ins by Day</h3>
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">Date</th><th className="py-2 text-right">Check-ins</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {sortedDays.map(([day, count]) => (
                            <tr key={day}><td className="py-2">{day}</td><td className="py-2 text-right font-semibold">{count}</td></tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    )
}

/* ============ AUDIT REPORT ============ */
function AuditReport({ data }: any) {
    const approvals = data.approvals
    const pendingTotal = approvals.reduce((s: number, a: any) => s + Number(a.amount), 0)

    return (
        <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
                <Card className="p-4"><p className="text-xs text-amber-600">Pending Approvals</p><p className="text-2xl font-bold text-amber-600 mt-1">{approvals.length}</p></Card>
                <Card className="p-4"><p className="text-xs text-amber-600">Pending Amount</p><p className="text-2xl font-bold text-amber-600 mt-1">₱{pendingTotal.toLocaleString()}</p></Card>
            </div>

            <Card className="p-5">
                <h3 className="font-semibold text-slate-900 text-sm mb-3">Pending Requests</h3>
                {approvals.length === 0 && <p className="text-xs text-slate-400">No pending approvals.</p>}
                <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-200 text-left text-[11px] uppercase text-slate-500"><th className="py-2">Date</th><th className="py-2">Type</th><th className="py-2">Method</th><th className="py-2 text-right">Amount</th></tr></thead>
                    <tbody className="divide-y divide-slate-100">
                        {approvals.map((a: any) => (
                            <tr key={a.id}>
                                <td className="py-2 text-xs text-slate-600">{new Date(a.created_at).toLocaleString()}</td>
                                <td className="py-2 capitalize">{a.type}</td>
                                <td className="py-2 text-xs">{a.method}</td>
                                <td className="py-2 text-right font-semibold">₱{Number(a.amount).toLocaleString()}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </Card>
        </div>
    )
}