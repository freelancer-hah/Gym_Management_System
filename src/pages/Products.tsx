import { useEffect, useState } from 'react'
import {
    ShoppingCart, QrCode, Package, Plus, Minus, X, Image as ImageIcon,
    Trash2, Edit3, Save, Upload, Barcode, Tag
} from 'lucide-react'
import { QRCodeCanvas } from 'qrcode.react'
import { supabase } from '../supabase'
import { useToast } from '../components/Toast'
import { uploadProductImage } from '../utils/uploadProductImage'

const cardBase = 'bg-white rounded-2xl border border-slate-200/80 shadow-sm'
const inputBase = 'w-full px-3 py-2 rounded-xl border border-slate-200 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/10 transition placeholder:text-slate-400'
const labelBase = 'text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1 block'

export default function Products() {
    const [tab, setTab] = useState<'pos' | 'inventory'>('pos')

    const tabs = [
        { id: 'pos', label: 'Products POS', icon: ShoppingCart },
        { id: 'inventory', label: 'Inventory', icon: Package },
    ] as const

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-slate-50 to-teal-50/30">
            <div className="max-w-7xl mx-auto px-4 py-4 space-y-3">

                <div>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900">Products</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Sell products and manage inventory</p>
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

                {tab === 'pos' && <ProductPOS />}
                {tab === 'inventory' && <Inventory />}
            </div>
        </div>
    )
}

/* ============ POS ============ */
function ProductPOS() {
    const [products, setProducts] = useState<any[]>([])
    const [cart, setCart] = useState<Record<number, number>>({})
    const [showQR, setShowQR] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [busy, setBusy] = useState(false)
    const { toast } = useToast()
    const baseUrl = window.location.origin

    async function load() {
        const { data } = await supabase.from('products').select('*').eq('active', true).order('name')
        setProducts(data ?? [])
        setLoading(false)
    }
    useEffect(() => { load() }, [])

    function add(id: number) { setCart({ ...cart, [id]: (cart[id] || 0) + 1 }) }
    function remove(id: number) {
        const c = { ...cart }
        if (c[id] > 1) c[id]--
        else delete c[id]
        setCart(c)
    }
    const total = products.reduce((s, p) => s + (cart[p.id] || 0) * Number(p.price), 0)

    async function checkout() {
        if (!total) return
        setBusy(true)
        const items = products
            .filter(p => cart[p.id])
            .map(p => ({ product_id: p.id, qty: cart[p.id], unit_price: Number(p.price) }))

        for (const item of items) {
            const { error } = await supabase.rpc('submit_payment_request', {
                p_type: 'product',
                p_amount: item.qty * item.unit_price,
                p_method: 'cash',
                p_gcash_ref: null,
                p_member_id: null,
                p_payload: item,
            })
            if (error) { setBusy(false); return toast(error.message, 'error') }
        }
        setBusy(false)
        toast(`Sales request sent for admin approval (${items.length} item${items.length > 1 ? 's' : ''})`, 'success')
        setCart({})
        load()
    }

    if (loading) return <div className="p-6 text-slate-500 text-sm">Loading…</div>

    return (
        <div className="grid lg:grid-cols-3 gap-3">
            {/* Product grid */}
            <div className="lg:col-span-2 grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {products.map(p => (
                    <div key={p.id} className={`${cardBase} p-3 flex flex-col`}>
                        <div className="flex gap-2">
                            {p.image_url ? (
                                <img src={p.image_url} alt={p.name} className="w-14 h-14 rounded-lg object-cover border border-slate-200" />
                            ) : (
                                <div className="w-14 h-14 rounded-lg bg-slate-100 flex items-center justify-center border border-slate-200 shrink-0">
                                    <ImageIcon className="w-5 h-5 text-slate-300" />
                                </div>
                            )}
                            <div className="flex-1 min-w-0">
                                <b className="text-slate-900 text-sm line-clamp-1">{p.name}</b>
                                <div className="text-xs text-slate-500">₱{Number(p.price).toLocaleString()} · stock {p.stock}</div>
                                <div className="text-[10px] text-slate-400 truncate">{p.qr_code}</div>
                            </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1">
                                <button onClick={() => remove(p.id)} className="w-6 h-6 rounded-md bg-slate-100 hover:bg-slate-200 flex items-center justify-center">
                                    <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-6 text-center text-xs font-semibold">{cart[p.id] || 0}</span>
                                <button onClick={() => add(p.id)} disabled={p.stock <= 0} className="w-6 h-6 rounded-md bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center disabled:opacity-40">
                                    <Plus className="w-3 h-3" />
                                </button>
                            </div>
                            <button onClick={() => setShowQR(p)} className="text-[11px] text-teal-700 hover:underline inline-flex items-center gap-1">
                                <QrCode className="w-3 h-3" /> QR
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {/* Cart */}
            <div className={`${cardBase} p-4 h-fit sticky top-4`}>
                <h2 className="font-bold mb-3 flex items-center gap-2 text-slate-900 text-sm">
                    <ShoppingCart className="w-4 h-4 text-teal-600" /> Cart
                </h2>
                {Object.entries(cart).length === 0 && (
                    <p className="text-xs text-slate-500">No items selected.</p>
                )}
                <div className="space-y-1.5">
                    {Object.entries(cart).map(([id, qty]) => {
                        const p = products.find(x => x.id === Number(id))
                        return p ? (
                            <div key={id} className="text-xs flex justify-between">
                                <span className="truncate">{p.name} ×{qty}</span>
                                <span className="font-medium">₱{(qty * Number(p.price)).toLocaleString()}</span>
                            </div>
                        ) : null
                    })}
                </div>
                <div className="border-t border-slate-100 mt-3 pt-3 flex justify-between text-sm font-bold">
                    <span>Total</span><span>₱{total.toLocaleString()}</span>
                </div>
                <button
                    onClick={checkout}
                    disabled={!total || busy}
                    className="mt-3 w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-sm font-semibold shadow-md shadow-teal-500/25 disabled:opacity-50"
                >
                    {busy ? 'Sending…' : 'Send Sale for Approval'}
                </button>
            </div>

            {/* QR Modal */}
            {showQR && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowQR(null)}>
                    <div className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-3 relative" onClick={e => e.stopPropagation()}>
                        <button onClick={() => setShowQR(null)} className="absolute top-3 right-3 text-slate-400 hover:text-slate-600">
                            <X className="w-5 h-5" />
                        </button>
                        <h2 className="font-bold text-lg text-slate-900">{showQR.name}</h2>
                        <p className="text-xs text-slate-500">Scan to view & buy</p>
                        <div className="flex justify-center">
                            <QRCodeCanvas value={`${baseUrl}/product/${showQR.qr_code}`} size={180} />
                        </div>
                        <p className="text-[10px] text-slate-400 break-all">{baseUrl}/product/{showQR.qr_code}</p>
                        <p className="text-lg font-bold text-teal-700">₱{Number(showQR.price).toLocaleString()}</p>
                    </div>
                </div>
            )}
        </div>
    )
}

/* ============ INVENTORY ============ */
function Inventory() {
    const [products, setProducts] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const [showForm, setShowForm] = useState(false)
    const [editing, setEditing] = useState<any>(null)
    const [busy, setBusy] = useState(false)
    const { toast } = useToast()

    async function load() {
        setLoading(true)
        const { data } = await supabase.from('products').select('*').order('name')
        setProducts(data ?? [])
        setLoading(false)
    }
    useEffect(() => { load() }, [])

    function openAdd() {
        setEditing(null)
        setShowForm(true)
    }
    function openEdit(p: any) {
        setEditing(p)
        setShowForm(true)
    }

    async function remove(p: any) {
        if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return
        const { error } = await supabase.from('products').delete().eq('id', p.id)
        if (error) return toast(error.message, 'error')
        toast(`Deleted ${p.name}`, 'success')
        load()
    }

    async function quickStock(p: any) {
        const val = prompt(`Set stock for ${p.name}:`, String(p.stock))
        if (val === null) return
        const num = Number(val)
        if (isNaN(num) || num < 0) return toast('Invalid stock value', 'warning')
        const { error } = await supabase.from('products').update({ stock: num }).eq('id', p.id)
        if (error) return toast(error.message, 'error')
        toast(`Stock updated for ${p.name}`, 'success')
        load()
    }

    return (
        <div className="space-y-3">
            <div className="flex justify-between items-center">
                <p className="text-xs text-slate-500">{products.length} products</p>
                <button onClick={openAdd}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-semibold shadow-md shadow-teal-500/25">
                    <Plus className="w-3.5 h-3.5" /> Add Product
                </button>
            </div>

            {loading && <p className="text-sm text-slate-500">Loading…</p>}

            {!loading && products.length === 0 && (
                <div className={`${cardBase} p-8 text-center`}>
                    <Package className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-600">No products yet</p>
                    <p className="text-xs text-slate-400">Click "Add Product" to create your first product.</p>
                </div>
            )}

            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {products.map(p => (
                    <div key={p.id} className={`${cardBase} p-3 flex gap-3`}>
                        {p.image_url ? (
                            <img src={p.image_url} alt={p.name} className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0" />
                        ) : (
                            <div className="w-20 h-20 rounded-xl bg-slate-100 flex items-center justify-center border border-slate-200 shrink-0">
                                <ImageIcon className="w-6 h-6 text-slate-300" />
                            </div>
                        )}
                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-start gap-2">
                                <div className="min-w-0">
                                    <b className="text-slate-900 text-sm truncate block">{p.name}</b>
                                    <div className="text-xs text-slate-500">₱{Number(p.price).toLocaleString()}</div>
                                </div>
                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${p.stock <= 0 ? 'bg-red-100 text-red-700' :
                                        p.stock < 10 ? 'bg-amber-100 text-amber-700' :
                                            'bg-teal-100 text-teal-700'
                                    }`}>
                                    {p.stock} pcs
                                </span>
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 truncate">{p.qr_code}</div>
                            {p.barcode && <div className="text-[10px] text-slate-400 truncate">BC: {p.barcode}</div>}

                            <div className="flex gap-1.5 mt-2">
                                <button onClick={() => openEdit(p)} className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold">
                                    <Edit3 className="w-3 h-3" /> Edit
                                </button>
                                <button onClick={() => quickStock(p)} className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-[11px] font-semibold">
                                    <Barcode className="w-3 h-3" /> Stock
                                </button>
                                <button onClick={() => remove(p)} className="px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600">
                                    <Trash2 className="w-3 h-3" />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {showForm && (
                <ProductForm
                    initial={editing}
                    onClose={() => setShowForm(false)}
                    onSaved={() => { setShowForm(false); load() }}
                />
            )}
        </div>
    )
}

/* ============ PRODUCT FORM (Add / Edit) ============ */
function ProductForm({ initial, onClose, onSaved }: { initial: any; onClose: () => void; onSaved: () => void }) {
    const isEdit = !!initial
    const [form, setForm] = useState({
        name: initial?.name ?? '',
        price: initial?.price ?? '',
        stock: initial?.stock ?? 0,
        description: initial?.description ?? '',
        barcode: initial?.barcode ?? '',
        active: initial?.active ?? true,
    })
    const [image, setImage] = useState<File | null>(null)
    const [imagePreview, setImagePreview] = useState<string | null>(initial?.image_url ?? null)
    const [busy, setBusy] = useState(false)
    const { toast } = useToast()

    function handleImage(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0]
        if (!file) return
        if (!file.type.startsWith('image/')) return toast('Please select an image', 'warning')
        if (file.size > 5 * 1024 * 1024) return toast('Image must be under 5MB', 'warning')
        setImage(file)
        setImagePreview(URL.createObjectURL(file))
    }

    async function save(e: React.FormEvent) {
        e.preventDefault()
        if (!form.name.trim()) return toast('Product name is required', 'warning')
        if (!form.price || Number(form.price) <= 0) return toast('Valid price is required', 'warning')

        setBusy(true)

        // Auto-generate QR code for new products
        let qrCode = initial?.qr_code
        if (!isEdit) {
            // Fetch next id-ish or generate unique
            const { data: maxRow } = await supabase
                .from('products').select('id').order('id', { ascending: false }).limit(1).maybeSingle()
            const nextNum = (maxRow?.id ?? 0) + 1
            qrCode = 'PRD-' + String(nextNum).padStart(3, '0')
        }

        const payload: any = {
            name: form.name.trim(),
            price: Number(form.price),
            stock: Number(form.stock),
            description: form.description || null,
            barcode: form.barcode || null,
            active: form.active,
            qr_code: qrCode,
        }

        let productId = initial?.id

        if (isEdit) {
            const { error } = await supabase.from('products').update(payload).eq('id', initial.id)
            if (error) { setBusy(false); return toast(error.message, 'error') }
        } else {
            const { data, error } = await supabase.from('products').insert(payload).select().single()
            if (error) { setBusy(false); return toast(error.message, 'error') }
            productId = data.id
        }

        // Upload image if selected
        if (image && productId) {
            try {
                const url = await uploadProductImage(image, qrCode)
                await supabase.from('products').update({ image_url: url }).eq('id', productId)
            } catch (err: any) {
                toast('Image upload failed: ' + err.message, 'error')
            }
        }

        setBusy(false)
        toast(isEdit ? 'Product updated' : 'Product added', 'success')
        onSaved()
    }

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <form onSubmit={save} className="bg-white rounded-2xl w-full max-w-lg my-8 overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                    <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <Tag className="w-4 h-4 text-teal-600" />
                        {isEdit ? 'Edit Product' : 'Add Product'}
                    </h2>
                    <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto">
                    {/* Image upload */}
                    <div className="flex gap-3 items-start">
                        <div>
                            <label className={labelBase}>Image</label>
                            <label className="w-20 h-20 rounded-xl border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50 flex items-center justify-center cursor-pointer overflow-hidden transition">
                                {imagePreview ? (
                                    <img src={imagePreview} alt="preview" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="text-center">
                                        <Upload className="w-4 h-4 text-slate-400 mx-auto" />
                                        <p className="text-[8px] text-slate-400 mt-0.5">Upload</p>
                                    </div>
                                )}
                                <input type="file" accept="image/*" className="hidden" onChange={handleImage} />
                            </label>
                        </div>

                        <div className="flex-1 grid grid-cols-2 gap-3">
                            <div>
                                <label className={labelBase}>Price (₱)</label>
                                <input className={inputBase} type="number" step="0.01" placeholder="0.00"
                                    value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required />
                            </div>
                            <div>
                                <label className={labelBase}>Stock</label>
                                <input className={inputBase} type="number" placeholder="0"
                                    value={form.stock} onChange={e => setForm({ ...form, stock: Number(e.target.value) })} required />
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className={labelBase}>Product Name</label>
                        <input className={inputBase} placeholder="e.g., Gatorade"
                            value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                    </div>

                    <div>
                        <label className={labelBase}>Description</label>
                        <input className={inputBase} placeholder="Optional"
                            value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                    </div>

                    <div>
                        <label className={labelBase}>Barcode (optional)</label>
                        <input className={inputBase} placeholder="Scan or type barcode"
                            value={form.barcode} onChange={e => setForm({ ...form, barcode: e.target.value })} />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input type="checkbox" checked={form.active}
                            onChange={e => setForm({ ...form, active: e.target.checked })} />
                        Active (visible in POS and QR)
                    </label>

                    {isEdit && initial?.qr_code && (
                        <div className="bg-slate-50 rounded-lg p-2 text-[11px] text-slate-500">
                            QR code: <b>{initial.qr_code}</b> — cannot be changed
                        </div>
                    )}
                </div>

                <div className="px-5 py-3 border-t border-slate-100 flex gap-2 justify-end">
                    <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">
                        Cancel
                    </button>
                    <button type="submit" disabled={busy}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white text-xs font-semibold shadow-md shadow-teal-500/25 disabled:opacity-50">
                        <Save className="w-3.5 h-3.5" />
                        {busy ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Product'}
                    </button>
                </div>
            </form>
        </div>
    )
}