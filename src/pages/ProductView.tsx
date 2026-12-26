import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'

export default function ProductView() {
    const { qr } = useParams<{ qr: string }>()
    const [product, setProduct] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [session, setSession] = useState<any>(null)
    const [member, setMember] = useState<any>(null)
    const [qty, setQty] = useState(1)
    const [method, setMethod] = useState<'gcash' | 'cash'>('gcash')
    const [ref, setRef] = useState('')
    const [msg, setMsg] = useState('')
    const [done, setDone] = useState<any>(null)
    const [busy, setBusy] = useState(false)
    const navigate = useNavigate()

    useEffect(() => {
        (async () => {
            const { data: { session } } = await supabase.auth.getSession()
            setSession(session)
            if (session) {
                const { data: m } = await supabase
                    .from('members').select('*').eq('user_id', session.user.id).maybeSingle()
                setMember(m)
            }
            if (qr) {
                const { data } = await supabase.rpc('get_product_by_qr', { p_qr: qr })
                setProduct(data)
            }
            setLoading(false)
        })()
    }, [qr])

    async function buy() {
        if (!member) return
        setMsg('')
        if (qty < 1) return setMsg('Quantity must be at least 1')
        if (method === 'gcash' && !ref) return setMsg('Enter GCash reference number')
        setBusy(true)
        const { data, error } = await supabase.rpc('place_product_order', {
            p_product_id: product.id,
            p_qty: qty,
            p_method: method,
            p_gcash_ref: method === 'gcash' ? ref : null,
        })
        setBusy(false)
        if (error) return setMsg(error.message)
        setDone({ ...data, product_name: product.name, method })
    }

    if (loading) return <div className="min-h-screen bg-[#F3F6F6] p-8 text-slate-500">Loading…</div>

    if (!product) {
        return (
            <div className="min-h-screen bg-[#F3F6F6] flex items-center justify-center p-4">
                <div className="bg-white border border-[#DDE6E6] rounded-xl p-8 max-w-md text-center">
                    <h1 className="text-lg font-semibold text-[#0F2A2E]">Product not found</h1>
                    <p className="text-sm text-slate-500 mt-1">This QR code does not match any active product.</p>
                    <Link to="/" className="inline-block mt-4 text-teal-700 hover:underline text-sm">Go to home</Link>
                </div>
            </div>
        )
    }

    if (done) {
        return (
            <div className="min-h-screen bg-[#F3F6F6] flex items-center justify-center p-4">
                <div className="bg-white border border-[#DDE6E6] rounded-xl p-8 max-w-md w-full text-center space-y-4">
                    <div className="text-5xl">{done.status === 'paid' ? '✅' : '⏳'}</div>
                    <h1 className="text-xl font-semibold text-[#0F2A2E]">
                        {done.status === 'paid' ? 'Payment successful' : 'Order reserved'}
                    </h1>
                    <p className="text-sm text-slate-600">
                        {done.status === 'paid'
                            ? 'Your product is ready for pickup at the counter.'
                            : 'Please pay at the counter to complete your order.'}
                    </p>
                    <div className="bg-[#F3F6F6] rounded-xl p-4 text-left space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500">Product</span><b>{done.product_name}</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">Total</span><b>₱{done.total}</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">Receipt</span><b>{done.receipt_no}</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">Method</span><b className="capitalize">{done.method}</b></div>
                    </div>
                    <Link to="/" className="block bg-teal-700 text-white py-2.5 rounded-lg font-medium hover:bg-teal-800">
                        Back to Home
                    </Link>
                </div>
            </div>
        )
    }

    const total = Number(product.price) * qty
    const outOfStock = product.stock <= 0
    const maxQty = Math.min(product.stock, 20)

    return (
        <div className="min-h-screen bg-[#F3F6F6] text-[#0F2A2E] flex items-center justify-center p-4">
            <div className="bg-white border border-[#DDE6E6] rounded-2xl max-w-md w-full overflow-hidden">
                {product.image_url && (
                    <img src={product.image_url} alt={product.name} className="w-full h-48 object-cover" />
                )}
                <div className="p-6 space-y-4">
                    <div>
                        <p className="text-xs uppercase tracking-wider text-slate-500">Product</p>
                        <h1 className="text-2xl font-semibold">{product.name}</h1>
                        {product.description && <p className="text-sm text-slate-500 mt-1">{product.description}</p>}
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-3xl font-bold text-teal-700">₱{Number(product.price).toLocaleString()}</span>
                        <span className={`text-sm font-medium ${outOfStock ? 'text-red-600' : 'text-slate-500'}`}>
                            {outOfStock ? 'Out of stock' : `${product.stock} in stock`}
                        </span>
                    </div>

                    {!session && (
                        <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 text-sm text-amber-900">
                            Please <Link to="/" className="underline font-medium">login</Link> to place an order.
                        </div>
                    )}

                    {session && !member && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-800">
                            Your account is not linked to a member profile. Please contact the front desk.
                        </div>
                    )}

                    {session && member && !outOfStock && (
                        <>
                            <div>
                                <label className="text-sm text-slate-600">Quantity</label>
                                <div className="flex items-center gap-2 mt-1">
                                    <button onClick={() => setQty(q => Math.max(1, q - 1))} className="w-10 h-10 rounded-lg bg-slate-100">−</button>
                                    <input
                                        type="number"
                                        value={qty}
                                        min={1}
                                        max={maxQty}
                                        onChange={e => setQty(Math.max(1, Math.min(maxQty, Number(e.target.value) || 1)))}
                                        className="w-16 text-center border border-[#DDE6E6] rounded-lg p-2"
                                    />
                                    <button onClick={() => setQty(q => Math.min(maxQty, q + 1))} className="w-10 h-10 rounded-lg bg-slate-100">+</button>
                                </div>
                            </div>

                            <div>
                                <label className="text-sm text-slate-600">Payment method</label>
                                <div className="flex gap-2 mt-1">
                                    <button
                                        onClick={() => setMethod('gcash')}
                                        className={`flex-1 py-2 rounded-lg border text-sm font-medium ${method === 'gcash' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-[#DDE6E6]'}`}
                                    >
                                        GCash
                                    </button>
                                    <button
                                        onClick={() => setMethod('cash')}
                                        className={`flex-1 py-2 rounded-lg border text-sm font-medium ${method === 'cash' ? 'bg-teal-700 text-white border-teal-700' : 'bg-white border-[#DDE6E6]'}`}
                                    >
                                        Pay at counter
                                    </button>
                                </div>
                            </div>

                            {method === 'gcash' && (
                                <input
                                    className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
                                    placeholder="GCash reference number"
                                    value={ref}
                                    onChange={e => setRef(e.target.value)}
                                />
                            )}

                            <div className="border-t border-[#DDE6E6] pt-3 flex justify-between">
                                <span className="text-slate-600">Total</span>
                                <span className="text-xl font-semibold">₱{total.toLocaleString()}</span>
                            </div>

                            <button
                                onClick={buy}
                                disabled={busy || (method === 'gcash' && !ref)}
                                className="w-full bg-teal-700 hover:bg-teal-800 text-white py-2.5 rounded-lg font-medium disabled:opacity-50"
                            >
                                {busy ? 'Processing…' : method === 'gcash' ? 'Pay with GCash' : 'Reserve & pay at counter'}
                            </button>
                        </>
                    )}

                    {outOfStock && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-800">
                            This product is currently out of stock.
                        </div>
                    )}

                    {msg && <p className="text-sm text-red-600">{msg}</p>}

                    <button onClick={() => navigate(-1)} className="text-sm text-slate-500 hover:underline w-full text-center">
                        ← Back
                    </button>
                </div>
            </div>
        </div>
    )
}