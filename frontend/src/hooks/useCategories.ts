import { categoryService } from '@/services'
import { useApi } from './useApi'

/** Lista de categorias do usuário (usada em formulários e filtros). */
export function useCategories() {
  const state = useApi(() => categoryService.list(), [])
  return { ...state, categories: state.data ?? [] }
}
