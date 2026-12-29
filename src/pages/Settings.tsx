import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { supabase } from '../supabase'
import { useToast } from '../components/Toast'
import { Card, PageHeader, Button, Input, Spinner } from '../components/ui'

export default function Settings() {
    const [s, setS] = useState<any>(null)
    const [busy, setBusy] = useState(false)
    const { toast } = useToast()

    useEffect(() => {
        supabase.from('settings').select('*').single().then(({ data }) => setS(data))
    }, [])

    async function save() {
        setBusy(true)
        const { error } = await supabase.from('settings').update({
            gym_name: s.gym_name,
            coach_split_pct: s.coach_split_pct,
            gym_split_pct: s.gym_split_pct,
            expiring_days: s.expiring_days,
        }).eq('id', 1)
        setBusy(false)
        if (error) return toast(error.message, 'error')
        toast('Settings saved', 'success')
    }

    if (!s) return <div className="p-6"><Spinner /></div>

    return (
        <div className="p-6 space-y-6">
            <PageHeader title="Settings" subtitle="Gym configuration" />

            <Card className="p-6 max-w-lg space-y-4">
                <div>
                    <label className="text-xs font-medium text-slate-600">Gym Name</label>
                    <Input value={s.gym_name} onChange={e => setS({ ...s, gym_name: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="text-xs font-medium text-slate-600">Coach Split %</label>
                        <Input type="number" value={s.coach_split_pct} onChange={e => setS({ ...s, coach_split_pct: Number(e.target.value) })} />
                    </div>
                    <div>
                        <label className="text-xs font-medium text-slate-600">Gym Split %</label>
                        <Input type="number" value={s.gym_split_pct} onChange={e => setS({ ...s, gym_split_pct: Number(e.target.value) })} />
                    </div>
                </div>
                <div>
                    <label className="text-xs font-medium text-slate-600">Expiring Window (days)</label>
                    <Input type="number" value={s.expiring_days} onChange={e => setS({ ...s, expiring_days: Number(e.target.value) })} />
                </div>
                <Button onClick={save} disabled={busy} icon={<Save className="w-4 h-4" />}>
                    {busy ? 'Saving…' : 'Save Settings'}
                </Button>
            </Card>
        </div>
    )
}