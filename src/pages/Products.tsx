import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export default function Products() {
    const [products, setProducts] = useState<any[]>([])
    const [cart, setCart] = useState<Record<number, number>>({})
    const [msg, setMsg] = useState('')

    async function load() {
        const { data } = await supabase.from('products').select('*').eq('active', true).order('name')
        setProducts(data ?? [])
    }
    useEffect(() => { load() }, [])

    function add(id: number) { setCart({ ...cart, [id]: (cart[id] || 0) + 1 }) }
    function remove(id: number) { const c = { ...cart }; if (c[id] > 1) c[id]--; else delete c[id]; setCart(c) }
    const total = products.reduce((s, p) => s + (cart[p.id] || 0) * Number(p.price), 0)

    async function checkout() {
        if (!total) return
        const { data: pay } = await supabase.from('payments').insert({
            type: 'product', amount: total, method: 'cash', receipt_no: 'P' + Date.now()
        }).select().single()
        for (const p of products) {
            const qty = cart[p.id]; if (!qty) continue
            await supabase.from('product_sales').insert({
                product_id: p.id, qty, unit_price: p.price, total: qty * p.price, payment_id: pay.id
            })
            await supabase.from('products').update({ stock: p.stock - qty }).eq('id', p.id)
        }
        setMsg(`✅ Sold ₱${total} | Receipt: ${pay.receipt_no}`)
        setCart({}); load()
    }

    return (
        <div className="p-6 space-y-4">
            <h1 className="text-2xl font-bold">Products POS</h1>
            <div className="grid md:grid-cols-3 gap-4">
                <div className="md:col-span-2 grid grid-cols-2 gap-3">
                    {products.map(p => (
                        <div key={p.id} className="bg-white p-3 rounded-xl border flex justify-between items-center">
                            <div><b>{p.name}</b><br /><span className="text-sm text-slate-500">₱{p.price} · stock {p.stock}</span></div>
                            <div className="flex gap-1 items-center">
                                <button onClick={() => remove(p.id)} className="bg-slate-200 px-2 rounded">−</button>
                                <span className="w-6 text-center">{cart[p.id] || 0}</span>
                                <button onClick={() => add(p.id)} disabled={p.stock <= 0} className="bg-blue-600 text-white px-2 rounded">+</button>
                            </div>
                        </div>
                    ))}
                </div>
                <div className="bg-white p-4 rounded-xl border h-fit">
                    <h2 className="font-semibold mb-2">Cart</h2>
                    {Object.entries(cart).map(([id, qty]) => {
                        const p = products.find(x => x.id === Number(id))
                        return p ? <div key={id} className="text-sm flex justify-between"><span>{p.name} ×{qty}</span><span>₱{qty * p.price}</span></div> : null
                    })}
                    <div className="border-t mt-2 pt-2 font-bold flex justify-between"><span>Total</span><span>₱{total}</span></div>
                    <button onClick={checkout} className="mt-3 bg-green-600 text-white w-full py-2 rounded">Checkout (Cash)</button>
                    {msg && <p className="text-green-700 text-sm mt-2">{msg}</p>}
                </div>
            </div>
        </div>
    )
}