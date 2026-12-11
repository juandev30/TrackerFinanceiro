import { useContext } from 'react'
import { AuthContext } from '@/contexts/AuthContext'
import { ThemeContext } from '@/contexts/ThemeContext'
import { ToastContext } from '@/contexts/ToastContext'

function required<T>(value: T | null, name: string): T {
  if (!value) throw new Error(`${name} deve ser usado dentro do provider correspondente.`)
  return value
}

export const useAuth = () => required(useContext(AuthContext), 'useAuth')
export const useToast = () => required(useContext(ToastContext), 'useToast')
export const useTheme = () => required(useContext(ThemeContext), 'useTheme')
