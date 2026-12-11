// Tipos que espelham os schemas da API (backend/app/schemas)

export type TransactionType = 'income' | 'expense'

export interface User {
  id: string
  name: string
  email: string
  created_at: string
}

export interface TokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface Category {
  id: string
  name: string
  type: TransactionType
  color: string
  icon: string
  transaction_count: number
}

export interface CategoryInput {
  name: string
  type: TransactionType
  color: string
  icon: string
}

export interface Transaction {
  id: string
  type: TransactionType
  description: string
  amount: number
  date: string
  notes: string | null
  category: Omit<Category, 'transaction_count'>
  created_at: string
  updated_at: string
}

export interface TransactionInput {
  type: TransactionType
  description: string
  amount: number
  date: string
  category_id: string
  notes: string | null
}

export interface TransactionFilters {
  type?: TransactionType
  category_id?: string
  start_date?: string
  end_date?: string
  search?: string
  sort_by?: 'date' | 'amount' | 'description'
  order?: 'asc' | 'desc'
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface TransactionSummary {
  total_income: number
  total_expense: number
  balance: number
  count: number
}

export type GoalStatus = 'completed' | 'in_progress' | 'overdue'

export interface Goal {
  id: string
  name: string
  description: string | null
  target_amount: number
  current_amount: number
  remaining_amount: number
  deadline: string | null
  progress: number
  status: GoalStatus
  days_remaining: number | null
  monthly_required: number | null
  created_at: string
  updated_at: string
}

export interface GoalInput {
  name: string
  description: string | null
  target_amount: number
  current_amount: number
  deadline: string | null
}

export interface GoalsOverview {
  total: number
  completed: number
  in_progress: number
  overdue: number
  total_target: number
  total_saved: number
  overall_progress: number
  goals: Goal[]
}

export interface Comparison {
  current: number
  previous: number
  change: number
  change_pct: number | null
}

export interface CategoryTotal {
  category_id: string
  name: string
  color: string
  icon: string
  total: number
  percentage: number
  count: number
}

export interface MonthlyPoint {
  month: string
  label: string
  income: number
  expense: number
  balance: number
  cumulative_balance: number
}

export interface DashboardSummary {
  month: string
  total_balance: number
  income: Comparison
  expense: Comparison
  savings: Comparison
  savings_rate: number | null
  monthly_series: MonthlyPoint[]
  expenses_by_category: CategoryTotal[]
  recent_transactions: Transaction[]
}

export interface DailyPoint {
  date: string
  income: number
  expense: number
  cumulative_balance: number
}

export interface CategoryComparison {
  category_id: string
  name: string
  color: string
  current: number
  previous: number
  change_pct: number | null
}

export interface MonthlyReport {
  month: string
  period_start: string
  period_end: string
  total_income: number
  total_expense: number
  balance: number
  savings_rate: number | null
  transaction_count: number
  average_daily_expense: number
  top_expense_category: CategoryTotal | null
  largest_expense: Transaction | null
  expenses_by_category: CategoryTotal[]
  income_by_category: CategoryTotal[]
  category_comparison: CategoryComparison[]
  comparison: Record<'income' | 'expense' | 'balance', Comparison>
  daily_evolution: DailyPoint[]
}

export interface EvolutionReport {
  months: MonthlyPoint[]
  average_income: number
  average_expense: number
  best_month: MonthlyPoint | null
  worst_month: MonthlyPoint | null
}

export type InsightSeverity = 'info' | 'positive' | 'warning' | 'danger'

export interface Insight {
  kind: string
  severity: InsightSeverity
  title: string
  message: string
  data: Record<string, unknown>
}

export interface InsightsResponse {
  month: string
  generated_from: { transactions: number; months_with_data: number; first_transaction?: string | null }
  insights: Insight[]
}
