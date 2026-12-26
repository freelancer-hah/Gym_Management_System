import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { QRCodeCanvas } from 'qrcode.react'

export default function MemberPortal({ userId }: { userId: string }) {
    const [member, setMember] = useState<any>(null)
    const [plan, setPlan] = useState<any>(null)
    const [payments, setPayments] = useState<any[]>([])
    const [checkins, setCheckins] = useState<any[]>([])
    const [orders, setOrders] = useState<any[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        (async () => {
            const { data: m } = await supabase
                .from('members')
                .select('*')
                .eq('user_id', userId)
                .maybeSingle()

            if (m) {
                setMember(m)
                if (m.plan_id) {
                    const { data: p } = await supabase
                        .from('plans')
                        .select('*')
                        .eq('id', m.plan_id)
                        .single()
                    setPlan(p)
                }
                const { data: pay } = await supabase
                    .from('payments')
                    .select('*')
                    .eq('member_id', m.id)
                    .order('created_at', { ascending: false })
                setPayments(pay ?? [])

                const { data: chk } = await supabase
                    .from('checkins')
                    .select('*')
                    .eq('member_id', m.id)
                    .order('created_at', { ascending: false })
                setCheckins(chk ?? [])

                const { data: ord } = await supabase
                    .from('product_orders')
                    .select('*, products(name, price)')
                    .eq('member_id', m.id)
                    .order('created_at', { ascending: false })
                setOrders(ord ?? [])
            }
            setLoading(false)
        })()
    }, [userId])

    if (loading) return <div className="p-8 text-slate-500">Loading…</div>

    if (!member) {
        return (
            <div className="p-8 max-w-2xl">
                <div className="bg-white border border-[#DDE6E6] rounded-xl p-6">
                    <h1 className="text-lg font-semibold text-[#0F2A2E]">No member record found</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Your account is not linked to a member profile yet. Please scan the gym registration QR or contact the front desk.
                    </p>
                </div>
            </div>
        )
    }

    const daysLeft = Math.ceil((new Date(member.expiry_date).getTime() - Date.now()) / 86400000)
    const isExpired = daysLeft < 0
    const isExpiring = daysLeft >= 0 && daysLeft <= 7
    const pending = member.payment_status === 'pending'

    return (
        <div className="min-h-screen bg-[#F3F6F6] text-[#0F2A2E]">
            <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8 space-y-6">

                {/* Header */}
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">My Portal</h1>
                    <p className="text-sm text-slate-500 mt-1">Your membership details, QR and history</p>
                </div>

                {/* Pending payment banner */}
                {pending && (
                    <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3">
                        <span className="text-amber-600 text-xl">⏳</span>
                        <div>
                            <p className="font-medium text-amber-900">Payment pending</p>
                            <p className="text-sm text-amber-800">
                                Please present your QR or member code <b>{member.member_code}</b> at the counter to complete your payment
                                {plan?.price ? <> (₱{plan.price})</> : null}.
                            </p>
                        </div>
                    </div>
                )}

                {/* Profile card */}
                <div className="bg-white border border-[#DDE6E6] rounded-xl p-6 grid md:grid-cols-3 gap-6 items-center">
                    <div className="md:col-span-2 space-y-3">
                        <div>
                            <p className="text-xs uppercase tracking-wider text-slate-500">Member</p>
                            <h2 className="text-xl font-semibold">{member.full_name}</h2>
                            <p className="text-sm text-slate-500">{member.member_code}</p>
                        </div>

                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <Info label="Plan" value={plan?.name ?? '—'} />
                            <Info label="Expiry" value={member.expiry_date} />
                            <Info
                                label="Status"
                                value={isExpired ? 'Expired' : isExpiring ? 'Expiring soon' : 'Active'}
                                tone={isExpired ? 'red' : isExpiring ? 'amber' : 'teal'}
                            />
                            <Info label="Remaining sessions" value={member.remaining_sessions ?? 0} />
                        </div>

                        {!isExpired && (
                            <p className="text-sm text-slate-500">
                                {daysLeft === 0 ? 'Expires today' : `${daysLeft} day${daysLeft === 1 ? '' : 's'} remaining`}
                            </p>
                        )}
                        {isExpired && (
                            <p className="text-sm text-red-600">
                                Your membership has expired. Please renew at the counter.
                            </p>
                        )}
                    </div>

                    <div className="flex flex-col items-center justify-center">
                        <div className="bg-white p-3 rounded-xl border border-[#DDE6E6]">
                            <QRCodeCanvas value={member.member_code} size={140} />
                        </div>
                        <p className="text-xs text-slate-500 mt-2">Show this QR at check-in</p>
                    </div>
                </div>

                {/* Product orders */}
                <div className="bg-white border border-[#DDE6E6] rounded-xl p-6">
                    <h3 className="font-semibold mb-3">Product orders</h3>
                    {orders.length === 0 ? (
                        <p className="text-sm text-slate-500">No product orders yet.</p>
                    ) : (
                        <ul className="divide-y divide-[#DDE6E6]">
                            {orders.map(o => (
                                <li key={o.id} className="py-3 flex items-center justify-between text-sm">
                                    <div>
                                        <p className="font-medium">{o.products?.name ?? 'Product'} ×{o.qty}</p>
                                        <p className="text-xs text-slate-500">
                                            {o.payment_method} · {new Date(o.created_at).toLocaleString()}
                                            {o.receipt_no && ` · ${o.receipt_no}`}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-semibold">₱{Number(o.total).toLocaleString()}</p>
                                        <p className={`text-xs font-medium ${o.status === 'paid' ? 'text-teal-700' :
                                                o.status === 'pending' ? 'text-amber-600' : 'text-red-600'
                                            }`}>
                                            {o.status}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {/* Payments */}
                <div className="bg-white border border-[#DDE6E6] rounded-xl p-6">
                    <h3 className="font-semibold mb-3">Payment history</h3>
                    {payments.length === 0 ? (
                        <p className="text-sm text-slate-500">No payments recorded yet.</p>
                    ) : (
                        <ul className="divide-y divide-[#DDE6E6]">
                            {payments.map(p => (
                                <li key={p.id} className="py-3 flex items-center justify-between text-sm">
                                    <div>
                                        <p className="font-medium capitalize">{p.type}</p>
                                        <p className="text-xs text-slate-500">
                                            {p.method} · {new Date(p.created_at).toLocaleString()}
                                            {p.receipt_no && ` · ${p.receipt_no}`}
                                        </p>
                                    </div>
                                    <span className={`font-semibold ${p.voided ? 'line-through text-slate-400' : ''}`}>
                                        ₱{Number(p.amount).toLocaleString()}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {/* Attendance */}
                <div className="bg-white border border-[#DDE6E6] rounded-xl p-6">
                    <h3 className="font-semibold mb-3">Attendance</h3>
                    {checkins.length === 0 ? (
                        <p className="text-sm text-slate-500">No check-ins yet.</p>
                    ) : (
                        <ul className="divide-y divide-[#DDE6E6]">
                            {checkins.slice(0, 20).map(c => (
                                <li key={c.id} className="py-2.5 flex items-center justify-between text-sm">
                                    <span>{new Date(c.created_at).toLocaleString()}</span>
                                    <span className="text-xs text-slate-500 capitalize">{c.type}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

            </div>
        </div>
    )
}

function Info({
    label,
    value,
    tone,
}: {
    label: string
    value: any
    tone?: 'red' | 'amber' | 'teal'
}) {
    const toneCls =
        tone === 'red'
            ? 'text-red-600'
            : tone === 'amber'
                ? 'text-amber-600'
                : tone === 'teal'
                    ? 'text-teal-700'
                    : 'text-[#0F2A2E]'
    return (
        <div>
            <p className="text-xs uppercase tracking-wider text-slate-500">{label}</p>
            <p className={`font-medium ${toneCls}`}>{value}</p>
        </div>
    )
}