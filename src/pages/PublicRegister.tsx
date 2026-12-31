import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { QRCodeCanvas } from 'qrcode.react'

export default function PublicRegister() {
    const [plans, setPlans] = useState<any[]>([])
    const [form, setForm] = useState({
        full_name: '', email: '', phone: '', plan_id: '', password: '', confirm: ''
    })
    const [msg, setMsg] = useState('')
    const [done, setDone] = useState<any>(null)
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        supabase.from('plans').select('*').eq('active', true).then(({ data }) => setPlans(data ?? []))
    }, [])

    async function submit(e: React.FormEvent) {
        e.preventDefault()
        setMsg('')
        if (form.password.length < 6) return setMsg('Password must be at least 6 characters')
        if (form.password !== form.confirm) return setMsg('Passwords do not match')
        if (!form.plan_id) return setMsg('Please select a plan')

        setLoading(true)

        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: form.email,
            password: form.password,
        })
        if (authError) { setLoading(false); return setMsg(authError.message) }

        const { data: reg, error: regError } = await supabase.rpc('register_member_public', {
            p_full_name: form.full_name,
            p_email: form.email,
            p_phone: form.phone,
            p_plan_id: Number(form.plan_id),
        })
        if (regError) { setLoading(false); return setMsg(regError.message) }

        if (authData.user) {
            await supabase.from('members').update({ user_id: authData.user.id }).eq('id', reg.member_id)
            await supabase.from('profiles').upsert({
                id: authData.user.id,
                full_name: form.full_name,
                role: 'member',
                status: 'pending',
            })
        }

        setLoading(false)
        setDone({ ...reg, email: form.email })
        await supabase.auth.signOut()
    }

    if (done) {
        return (
            <div className="min-h-screen bg-[#F3F6F6] flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl border border-[#DDE6E6] p-8 max-w-md w-full text-center space-y-4">
                    <div className="text-5xl">✅</div>
                    <h1 className="text-xl font-semibold text-[#0F2A2E]">Registration Complete!</h1>
                    <p className="text-sm text-slate-600">Save your member code and login details.</p>

                    <div className="bg-[#F3F6F6] rounded-xl p-4 text-left space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500">Member Code</span><b>{done.member_code}</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">Plan</span><b>{done.plan_name}</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">Expiry</span><b>{done.expiry_date}</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">Amount</span><b>₱{done.price}</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">Email</span><b>{done.email}</b></div>
                    </div>

                    <div className="flex justify-center">
                        <QRCodeCanvas value={done.member_code} size={140} />
                    </div>

                    <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 text-sm text-teal-900 text-left">
                        <b>How to pay:</b>
                        <ol className="list-decimal ml-4 mt-1 space-y-0.5">
                            <li>Go to the gym counter</li>
                            <li>Show your member code or QR</li>
                            <li>Pay ₱{done.price} via Cash or GCash</li>
                            <li>Cashier will confirm your payment</li>
                        </ol>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 text-left">
                        <b>Important:</b> Your account will be activated after admin approval. Please complete payment at the counter first.
                    </div>

                    <a href="/" className="block bg-teal-700 text-white py-2.5 rounded-lg font-medium hover:bg-teal-800">
                        Go to Login
                    </a>
                </div>
            </div>
        )
    }

    return (
        <div className="min-h-screen bg-[#F3F6F6] flex items-center justify-center p-4">
            <form onSubmit={submit} className="bg-white rounded-2xl border border-[#DDE6E6] p-8 max-w-md w-full space-y-4">
                <div>
                    <h1 className="text-xl font-semibold text-[#0F2A2E]">Join the Gym</h1>
                    <p className="text-sm text-slate-500 mt-1">Fill this form to register as a new member.</p>
                </div>

                <input className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
                    placeholder="Full Name" value={form.full_name}
                    onChange={e => setForm({ ...form, full_name: e.target.value })} required />

                <input className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
                    type="email" placeholder="Email (for login)" value={form.email}
                    onChange={e => setForm({ ...form, email: e.target.value })} required />

                <input className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
                    placeholder="Phone" value={form.phone}
                    onChange={e => setForm({ ...form, phone: e.target.value })} required />

                <select className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
                    value={form.plan_id} onChange={e => setForm({ ...form, plan_id: e.target.value })} required>
                    <option value="">Select Plan</option>
                    {plans.map(p => <option key={p.id} value={p.id}>{p.name} — ₱{p.price} / {p.duration_days} days</option>)}
                </select>

                <input className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
                    type="password" placeholder="Password (min 6)" value={form.password}
                    autoComplete="new-password"
                    onChange={e => setForm({ ...form, password: e.target.value })} required />

                <input className="border border-[#DDE6E6] p-2.5 w-full rounded-lg outline-none focus:border-teal-600"
                    type="password" placeholder="Confirm Password" value={form.confirm}
                    autoComplete="new-password"
                    onChange={e => setForm({ ...form, confirm: e.target.value })} required />

                <button disabled={loading} className="bg-teal-700 hover:bg-teal-800 text-white w-full py-2.5 rounded-lg font-medium disabled:opacity-50">
                    {loading ? 'Registering…' : 'Register'}
                </button>

                {msg && <p className="text-sm text-red-600">{msg}</p>}

                <p className="text-xs text-center text-slate-500">
                    Already a member? <a href="/" className="text-teal-700 hover:underline">Login</a>
                </p>
            </form>
        </div>
    )
}