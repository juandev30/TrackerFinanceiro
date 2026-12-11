const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

export const formatCurrency = (value: number) => currency.format(value)

export const formatCompact = (value: number) => (Math.abs(value) < 1000 ? String(Math.round(value)) : compact.format(value))

export const formatPercent = (value: number, digits = 1) =>
  `${value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`

export const formatSignedPercent = (value: number) => `${value > 0 ? '+' : ''}${formatPercent(value)}`

/** "2026-03-05" -> "05/03/2026" (sem conversão de fuso) */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export function formatDateShort(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}`
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** "2026-03" -> "Março de 2026" */
export function formatMonthLong(month: string): string {
  const [y, m] = month.split('-').map(Number)
  const name = MONTHS[m - 1]
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} de ${y}`
}

/** Data local de hoje em "YYYY-MM-DD" */
export function todayISO(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const currentMonth = () => todayISO().slice(0, 7)

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const index = y * 12 + (m - 1) + delta
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

export function monthRange(month: string): { start: string; end: string } {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, '0')}` }
}

/** Aceita "1.234,56", "1234.56" ou "1234,5" e devolve número (NaN se inválido). */
export function parseMoney(input: string): number {
  const value = input.trim().replace(/\s|R\$/g, '')
  if (!value) return NaN
  const normalized = value.includes(',') ? value.replace(/\./g, '').replace(',', '.') : value
  return /^-?\d+(\.\d{1,2})?$/.test(normalized) ? Number(normalized) : NaN
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}
