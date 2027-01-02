import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ShoppingCart, CheckCircle, AlertTriangle } from 'lucide-react'
import { supabase } from '../supabase'

export default function ProductView() {
    const { qr } = useParams<{ qr: string }>()
    const [product, setProduct] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [session, setSession] = useState<any>(null)
    const [qty, setQty] = useState(1)
    const [guestName, setGuestName] = useState('')
    const [guestPhone, setGuestPhone] = useState('')
    const [msg, setMsg] = useState('')
    const [done, setDone] = useState<any>(null)
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        (async () => {
            const { data: { session } } = await supabase.auth.getSession()
            setSession(session)
            if (qr) {
                const { data } = await supabase.rpc('get_product_by_qr', { p_qr: qr })
                setProduct(data)
            }
            setLoading(false)
        })()
    }, [qr])

    async function reserve() {
        setMsg('')
        if (qty < 1) return setMsg('Quantity must be at least 1')
        if (!session && (!guestName.trim() || !guestPhone.trim())) {
            return setMsg('Please enter your name and phone (or login)')
        }

        setBusy(true)
        const { data, error } = await supabase.rpc('reserve_product_order', {
            p_product_id: product.id,
            p_qty: qty,
            p_guest_name: session ? null : guestName.trim(),
            p_guest_phone: session ? null : guestPhone.trim(),
        })
        setBusy(false)
        if (error) return setMsg(error.message)
        setDone({ ...data, product_name: product.name })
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
                <div className="bg-white border border-[#DDE6E6] rounded-2xl p-8 max-w-md w-full text-center space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-teal-100 flex items-center justify-center">
                        <CheckCircle className="w-8 h-8 text-teal-600" />
                    </div>
                    <h1 className="text-xl font-semibold text-[#0F2A2E]">Order reserved!</h1>
                    <p className="text-sm text-slate-600">
                        Show this order code at the counter to complete payment.
                    </p>
                    <div className="bg-teal-50 border border-teal-200 rounded-xl p-4">
                        <p className="text-xs uppercase tracking-wide text-teal-700 font-semibold">Order Code</p>
                        <p className="text-2xl font-bold text-teal-700 font-mono mt-1">{done.order_code}</p>
                    </div>
                    <div className="bg-[#F3F6F6] rounded-xl p-4 text-left space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500">Product</span><b>{done.product_name}</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">Qty</span><b>{done.qty}</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">Total</span><b>₱{Number(done.total).toLocaleString()}</b></div>
                    </div>
                    <Link to="/" className="block bg-teal-700 text-white py-2.5 rounded-lg font-medium hover:bg-teal-800">
                        Back to Home
                    </Link>
                </div>
            </div>
        )
    }

    const outOfStock = product.stock <= 0
    const total = Number(product.price) * qty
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
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-900">
                            You can reserve as a guest. Enter your name and phone — or{' '}
                            <Link to="/" className="underline font-medium">login</Link> to link this order to your account.
                        </div>
                    )}

                    {!outOfStock && (
                        <>
                            <div>
                                <label className="text-sm text-slate-600">Quantity</label>
                                <div className="flex items-center gap-2 mt-1">
                                    <button onClick={() => setQty(q => Math.max(1, q - 1))} className="w-10 h-10 rounded-lg bg-slate-100">−</button>
                                    <input type="number" value={qty} min={1} max={maxQty}
                                        onChange={e => setQty(Math.max(1, Math.min(maxQty, Number(e.target.value) || 1)))}
                                        className="w-16 text-center border border-[#DDE6E6] rounded-lg p-2" />
                                    <button onClick={() => setQty(q => Math.min(maxQty, q + 1))} className="w-10 h-10 rounded-lg bg-slate-100">+</button>
                                </div>
                            </div>

                            {!session && (
                                <div className="space-y-2">
                                    <input className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
                                        placeholder="Your Name" value={guestName}
                                        onChange={e => setGuestName(e.target.value)} />
                                    <input className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
                                        placeholder="Your Phone" value={guestPhone}
                                        onChange={e => setGuestPhone(e.target.value)} />
                                </div>
                            )}

                            <div className="border-t border-[#DDE6E6] pt-3 flex justify-between">
                                <span className="text-slate-600">Total</span>
                                <span className="text-xl font-semibold">₱{total.toLocaleString()}</span>
                            </div>

                            <button onClick={reserve} disabled={busy}
                                className="w-full inline-flex items-center justify-center gap-2 bg-teal-700 hover:bg-teal-800 text-white py-2.5 rounded-lg font-medium disabled:opacity-50">
                                <ShoppingCart className="w-4 h-4" />
                                {busy ? 'Reserving…' : 'Reserve for Counter Payment'}
                            </button>

                            <p className="text-xs text-center text-slate-500">
                                Pay at the counter (Cash / GCash) — cashier will confirm and give you a receipt.
                            </p>
                        </>
                    )}

                    {outOfStock && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-800 flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4" /> This product is currently out of stock.
                        </div>
                    )}

                    {msg && <p className="text-sm text-red-600">{msg}</p>}
                </div>
            </div>
        </div>
    )
}