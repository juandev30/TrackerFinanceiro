import { api, downloadFile } from './api'
import type {
  Category,
  CategoryInput,
  DashboardSummary,
  EvolutionReport,
  Goal,
  GoalInput,
  GoalsOverview,
  GoalStatus,
  InsightsResponse,
  MonthlyReport,
  Page,
  TokenResponse,
  Transaction,
  TransactionFilters,
  TransactionInput,
  TransactionSummary,
  TransactionType,
  User,
} from '@/types'

/** Remove chaves vazias para não enviar `?search=` etc. */
function clean<T extends object>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ) as Partial<T>
}

export const authService = {
  login: (email: string, password: string) =>
    api.post<TokenResponse>('/auth/login', { email, password }).then((r) => r.data),
  register: (name: string, email: string, password: string) =>
    api.post<TokenResponse>('/auth/register', { name, email, password }).then((r) => r.data),
  me: () => api.get<User>('/auth/me').then((r) => r.data),
}

export const userService = {
  updateProfile: (name: string) => api.patch<User>('/users/me', { name }).then((r) => r.data),
  changePassword: (current_password: string, new_password: string) =>
    api.post('/users/me/password', { current_password, new_password }),
  deleteAccount: () => api.delete('/users/me'),
}

export const categoryService = {
  list: (type?: TransactionType) =>
    api.get<Category[]>('/categories', { params: clean({ type }) }).then((r) => r.data),
  create: (data: CategoryInput) => api.post<Category>('/categories', data).then((r) => r.data),
  update: (id: string, data: Partial<Omit<CategoryInput, 'type'>>) =>
    api.patch<Category>(`/categories/${id}`, data).then((r) => r.data),
  remove: (id: string, reassignTo?: string) =>
    api.delete(`/categories/${id}`, { params: clean({ reassign_to: reassignTo }) }),
}

export const transactionService = {
  list: (filters: TransactionFilters, page = 1, pageSize = 20) =>
    api
      .get<Page<Transaction>>('/transactions', { params: { ...clean(filters), page, page_size: pageSize } })
      .then((r) => r.data),
  summary: (filters: TransactionFilters) =>
    api.get<TransactionSummary>('/transactions/summary', { params: clean(filters) }).then((r) => r.data),
  create: (data: TransactionInput) => api.post<Transaction>('/transactions', data).then((r) => r.data),
  update: (id: string, data: Partial<TransactionInput>) =>
    api.patch<Transaction>(`/transactions/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/transactions/${id}`),
}

export const goalService = {
  list: (status?: GoalStatus) =>
    api.get<GoalsOverview>('/goals', { params: clean({ status }) }).then((r) => r.data),
  create: (data: GoalInput) => api.post<Goal>('/goals', data).then((r) => r.data),
  update: (id: string, data: Partial<GoalInput>) => api.patch<Goal>(`/goals/${id}`, data).then((r) => r.data),
  contribute: (id: string, amount: number) =>
    api.post<Goal>(`/goals/${id}/contributions`, { amount }).then((r) => r.data),
  remove: (id: string) => api.delete(`/goals/${id}`),
}

export const dashboardService = {
  get: (month: string) => api.get<DashboardSummary>('/dashboard', { params: { month } }).then((r) => r.data),
}

export const reportService = {
  monthly: (month: string) => api.get<MonthlyReport>('/reports/monthly', { params: { month } }).then((r) => r.data),
  evolution: (month: string, months = 12) =>
    api.get<EvolutionReport>('/reports/evolution', { params: { month, months } }).then((r) => r.data),
  export: (month: string, format: 'csv' | 'pdf') =>
    downloadFile('/reports/monthly/export', { month, format }, `fintrack-relatorio-${month}.${format}`),
}

export const insightService = {
  get: (month: string) => api.get<InsightsResponse>('/insights', { params: { month } }).then((r) => r.data),
}
