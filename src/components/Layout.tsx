import { useState } from 'react'
import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import {
    LayoutDashboard, Home, ShoppingBag, Dumbbell, BarChart3,
    Shield, Settings as SettingsIcon, UserCircle2, LogOut, Menu, X
} from 'lucide-react'
import { supabase } from '../supabase'

const links = [
    { to: '/', label: 'Dashboard', roles: ['admin', 'cashier', 'coach', 'member'], icon: LayoutDashboard },
    { to: '/frontdesk', label: 'Front desk', roles: ['admin', 'cashier'], icon: Home },
    { to: '/products', label: 'Products POS', roles: ['admin', 'cashier'], icon: ShoppingBag },
    { to: '/coaching', label: 'Coaching', roles: ['admin', 'cashier', 'coach'], icon: Dumbbell },
    { to: '/closing', label: 'Daily closing', roles: ['admin', 'cashier'], icon: BarChart3 },
    { to: '/admin', label: 'Admin panel', roles: ['admin'], icon: Shield },
    { to: '/settings', label: 'Settings', roles: ['admin'], icon: SettingsIcon },
    { to: '/portal', label: 'My portal', roles: ['member'], icon: UserCircle2 },
]

export default function Layout({ role, children }: { role: string; children: ReactNode }) {
    const [open, setOpen] = useState(false)

    return (
        <div className="min-h-screen bg-[#F3F6F6] lg:flex">
            {/* Mobile top bar */}
            <div className="lg:hidden flex items-center justify-between bg-[#0F2A2E] text-white px-4 py-3">
                <span className="font-semibold">Gym POS</span>
                <button onClick={() => setOpen(true)} aria-label="Open menu" className="p-1">
                    <Menu className="w-6 h-6" />
                </button>
            </div>

            {/* Backdrop */}
            {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}

            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 z-40 w-64 flex flex-col bg-[#0F2A2E] text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="px-6 py-6 flex items-center justify-between border-b border-white/10">
                    <span className="text-lg font-semibold">Gym POS</span>
                    <button onClick={() => setOpen(false)} className="lg:hidden p-1" aria-label="Close menu">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <nav className="flex-1 overflow-y-auto p-3 space-y-1">
                    {links.filter(l => l.roles.includes(role)).map(l => {
                        const Icon = l.icon
                        return (
                            <NavLink
                                key={l.to}
                                to={l.to}
                                end={l.to === '/'}
                                onClick={() => setOpen(false)}
                                className={({ isActive }) =>
                                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive
                                        ? 'bg-teal-600 text-white shadow-sm'
                                        : 'text-teal-50/70 hover:bg-white/10 hover:text-white'
                                    }`
                                }
                            >
                                <Icon className="w-5 h-5" />
                                {l.label}
                            </NavLink>
                        )
                    })}
                </nav>

                <div className="p-4 border-t border-white/10">
                    <div className="flex items-center gap-2 text-sm capitalize text-teal-50/80">
                        <UserCircle2 className="w-4 h-4" /> {role}
                    </div>
                    <button
                        onClick={() => supabase.auth.signOut()}
                        className="mt-3 inline-flex items-center gap-2 text-sm text-teal-200 hover:text-white transition"
                    >
                        <LogOut className="w-4 h-4" /> Sign out
                    </button>
                </div>
            </aside>

            <div className="flex-1 min-w-0">{children}</div>
        </div>
    )
}