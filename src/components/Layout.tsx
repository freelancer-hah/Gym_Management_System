import { useState, type ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { supabase } from '../supabase'

const links = [
    { to: '/', label: 'Dashboard', roles: ['admin', 'cashier', 'coach', 'member'], icon: 'M4 4h6v6H4V4zM14 4h6v6h-6V4zM4 14h6v6H4v-6zM14 14h6v6h-6v-6z' },
    { to: '/frontdesk', label: 'Front desk', roles: ['admin', 'cashier'], icon: 'M3 10l9-7 9 7v10a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1V10z' },
    { to: '/products', label: 'Products POS', roles: ['admin', 'cashier'], icon: 'M3 4h2l2.5 11h10L20 7H6M9 20h.01M17 20h.01' },
    { to: '/coaching', label: 'Coaching', roles: ['admin', 'cashier', 'coach'], icon: 'M3 10v4M6 7v10M6 12h12M18 7v10M21 10v4' },
    { to: '/closing', label: 'Daily closing', roles: ['admin', 'cashier'], icon: 'M5 21V11M12 21V4M19 21v-7' },
    { to: '/admin', label: 'Admin panel', roles: ['admin'], icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z' },
    { to: '/settings', label: 'Settings', roles: ['admin'], icon: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' },
    { to: '/portal', label: 'My portal', roles: ['member'], icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.5-6 8-6s8 2 8 6' },
]

export default function Layout({ role, children }: { role: string; children: ReactNode }) {
    const [open, setOpen] = useState(false)

    return (
        <div className="min-h-screen bg-[#F3F6F6] lg:flex">
            <div className="lg:hidden flex items-center justify-between bg-[#0F2A2E] text-white px-4 py-3">
                <span className="font-semibold">Gym POS</span>
                <button onClick={() => setOpen(true)} aria-label="Open menu" className="text-2xl leading-none">☰</button>
            </div>

            {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

            <aside className={`fixed inset-y-0 left-0 z-40 w-64 flex flex-col bg-[#0F2A2E] text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="px-6 py-6 text-lg font-semibold border-b border-white/10">Gym POS</div>

                <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                    {links.filter(l => l.roles.includes(role)).map(l => (
                        <NavLink key={l.to} to={l.to} end={l.to === '/'} onClick={() => setOpen(false)}
                            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-teal-600 text-white' : 'text-teal-50/70 hover:bg-white/10 hover:text-white'}`}>
                            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d={l.icon} />
                            </svg>
                            {l.label}
                        </NavLink>
                    ))}
                </nav>

                <div className="p-4 border-t border-white/10">
                    <p className="text-sm capitalize">{role}</p>
                    <button onClick={() => supabase.auth.signOut()} className="mt-2 text-sm text-teal-200 hover:text-white">
                        Sign out
                    </button>
                </div>
            </aside>

            <div className="flex-1 min-w-0">{children}</div>
        </div>
    )
}