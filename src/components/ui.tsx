import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
    return (
        <div className={`bg-white rounded-xl border border-[#DDE6E6] shadow-sm ${className}`}>
            {children}
        </div>
    )
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#0F2A2E]">{title}</h1>
                {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
            </div>
            {action}
        </div>
    )
}

export function Button({
    children,
    variant = 'primary',
    icon,
    disabled,
    onClick,
    type = 'button',
    className = '',
}: {
    children: ReactNode
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
    icon?: ReactNode
    disabled?: boolean
    onClick?: () => void
    type?: 'button' | 'submit'
    className?: string
}) {
    const styles = {
        primary: 'bg-teal-700 hover:bg-teal-800 text-white',
        secondary: 'bg-slate-100 hover:bg-slate-200 text-slate-700',
        danger: 'bg-red-600 hover:bg-red-700 text-white',
        ghost: 'hover:bg-slate-100 text-slate-700',
    }
    return (
        <button
            type={type}
            disabled={disabled}
            onClick={onClick}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-sm transition disabled:opacity-40 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
        >
            {icon}
            {children}
        </button>
    )
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'teal' | 'green' | 'amber' | 'red' | 'blue' }) {
    const styles = {
        slate: 'bg-slate-100 text-slate-700',
        teal: 'bg-teal-100 text-teal-700',
        green: 'bg-green-100 text-green-700',
        amber: 'bg-amber-100 text-amber-700',
        red: 'bg-red-100 text-red-700',
        blue: 'bg-blue-100 text-blue-700',
    }
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${styles[tone]}`}>
            {children}
        </span>
    )
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
    return (
        <div className="flex items-center gap-2 text-slate-500 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            {label}
        </div>
    )
}

export function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description?: string }) {
    return (
        <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="text-slate-300 mb-2">{icon}</div>
            <p className="text-sm font-medium text-slate-600">{title}</p>
            {description && <p className="text-xs text-slate-400 mt-1">{description}</p>}
        </div>
    )
}

export function Input({ ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
    return (
        <input
            {...props}
            className={`w-full px-3 py-2 rounded-lg border border-[#DDE6E6] text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/10 ${props.className ?? ''}`}
        />
    )
}

export function Select({ ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
    return (
        <select
            {...props}
            className={`w-full px-3 py-2 rounded-lg border border-[#DDE6E6] text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/10 bg-white ${props.className ?? ''}`}
        />
    )
}