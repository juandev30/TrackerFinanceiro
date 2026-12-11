import clsx, { type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Junta classes condicionais e resolve conflitos do Tailwind (a última classe de cada grupo vence). */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
