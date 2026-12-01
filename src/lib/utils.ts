import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-PK', opts).format(new Date(iso))
}

export function formatDateTime(iso: string) {
  return formatDate(iso, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function daysUntil(iso: string, now = new Date()) {
  const ms = new Date(iso).getTime() - now.getTime()
  return Math.ceil(ms / 86_400_000)
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
}

export function pct(n: number, digits = 0) {
  return `${n.toFixed(digits)}%`
}

export function shortHash(h: string) {
  return `${h.slice(0, 10)}…${h.slice(-6)}`
}
