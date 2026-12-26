import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export default function Settings() {
    const [s, setS] = useState<any>(null)
    const [msg, setMsg] = useState('')

    useEffect(() => { supabase.from('settings').select('*').single().then(({ data }) => setS(data)) }, [])

    async function save() {
        const { error } = await supabase.from('settings').update({
            gym_name: s.gym_name, coach_split_pct: s.coach_split_pct,
            gym_split_pct: s.gym_split_pct, expiring_days: s.expiring_days
        }).eq('id', 1)
        setMsg(error ? error.message : '✅ Saved')
    }

    if (!s) return <div className="p-6">Loading...</div>
    return (
        <div className="p-6 space-y-4 max-w-lg">
            <h1 className="text-2xl font-bold">Settings</h1>
            <div className="bg-white p-6 rounded-xl space-y-3">
                <input className="border p-2 w-full rounded" value={s.gym_name} onChange={e => setS({ ...s, gym_name: e.target.value })} placeholder="Gym Name" />
                <label className="block text-sm">Coach Split %</label>
                <input className="border p-2 w-full rounded" type="number" value={s.coach_split_pct} onChange={e => setS({ ...s, coach_split_pct: Number(e.target.value) })} />
                <label className="block text-sm">Gym Split %</label>
                <input className="border p-2 w-full rounded" type="number" value={s.gym_split_pct} onChange={e => setS({ ...s, gym_split_pct: Number(e.target.value) })} />
                <label className="block text-sm">Expiring Window (days)</label>
                <input className="border p-2 w-full rounded" type="number" value={s.expiring_days} onChange={e => setS({ ...s, expiring_days: Number(e.target.value) })} />
                <button onClick={save} className="bg-blue-600 text-white px-4 py-2 rounded">Save</button>
                {msg && <p className="text-green-700 text-sm">{msg}</p>}
            </div>
        </div>
    )
}