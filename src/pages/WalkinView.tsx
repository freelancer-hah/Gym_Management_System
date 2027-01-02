import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Footprints, ArrowRight, CheckCircle } from 'lucide-react'
import { supabase } from '../supabase'

export default function WalkinView() {
    const [rate, setRate] = useState<number>(0)
    const [loading, setLoading] = useState(true)
    const navigate = useNavigate()

    useEffect(() => {
        supabase.from('settings').select('walkin_rate').single().then(({ data }) => {
            setRate(Number(data?.walkin_rate ?? 200))
            setLoading(false)
        })
    }, [])

    if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading…</div>

    return (
        <div className="min-h-screen bg-gradient-to-br from-teal-50 to-slate-100 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-xl border border-slate-200 max-w-md w-full p-8 text-center space-y-6">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-teal-600 text-white flex items-center justify-center shadow-lg shadow-teal-500/30">
                    <Footprints className="w-8 h-8" />
                </div>

                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Walk-in Entry</h1>
                    <p className="text-sm text-slate-500 mt-1">Welcome to our gym!</p>
                </div>

                <div className="bg-teal-50 border border-teal-200 rounded-2xl p-5">
                    <p className="text-xs uppercase tracking-wider text-teal-700 font-semibold mb-1">Walk-in Rate</p>
                    <p className="text-4xl font-bold text-teal-700">₱{rate.toLocaleString()}</p>
                    <p className="text-xs text-teal-600 mt-1">per session</p>
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-left">
                    <p className="text-sm font-semibold text-amber-900 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" /> How it works
                    </p>
                    <ol className="text-xs text-amber-800 mt-2 space-y-1 list-decimal ml-4">
                        <li>Proceed to the front desk</li>
                        <li>Pay ₱{rate.toLocaleString()} via Cash or GCash</li>
                        <li>Cashier will record your entry</li>
                        <li>You can use the gym immediately</li>
                    </ol>
                </div>

                <button
                    onClick={() => navigate('/')}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-semibold shadow-md shadow-teal-500/25 transition"
                >
                    Proceed to Counter <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-xs text-slate-400">Present this screen to the cashier</p>
            </div>
        </div>
    )
}