import axios, { AxiosError } from 'axios'

const TOKEN_KEY = 'fintrack.token'

export const tokenStorage = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  // 70s: em hospedagens gratuitas o servidor pode levar ~1 min para "acordar"
  timeout: 70000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Notifica a aplicação quando a sessão expira (o AuthContext escuta este evento)
export const SESSION_EXPIRED_EVENT = 'fintrack:session-expired'

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const url = error.config?.url ?? ''
    if (error.response?.status === 401 && !url.includes('/auth/login') && !url.includes('/users/me/password')) {
      tokenStorage.clear()
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    }
    return Promise.reject(error)
  },
)

interface ApiErrorBody {
  detail?: string | { msg: string }[]
  errors?: { field: string; message: string }[]
}

/** Extrai uma mensagem legível de um erro da API. */
export function getErrorMessage(error: unknown, fallback = 'Ocorreu um erro inesperado.'): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (error.code === 'ECONNABORTED') return 'O servidor demorou para responder. Tente novamente em instantes.'
    if (!error.response) return 'Não foi possível conectar ao servidor. Verifique sua conexão.'
    const body = error.response.data
    if (body?.errors?.length) {
      return body.errors.map((e) => e.message.replace(/^Value error, /, '')).join(' ')
    }
    if (typeof body?.detail === 'string') return body.detail
  }
  return fallback
}

/** Erros por campo devolvidos pela validação do backend. */
export function getFieldErrors(error: unknown): Record<string, string> {
  if (axios.isAxiosError<ApiErrorBody>(error) && error.response?.data?.errors) {
    return Object.fromEntries(
      error.response.data.errors.map((e) => [e.field.split('.').pop() ?? e.field, e.message.replace(/^Value error, /, '')]),
    )
  }
  return {}
}

/** Faz download de um arquivo binário autenticado. */
export async function downloadFile(url: string, params: Record<string, string>, fallbackName: string) {
  const response = await api.get<Blob>(url, { params, responseType: 'blob' })
  const disposition = response.headers['content-disposition'] as string | undefined
  const match = disposition?.match(/filename="?([^"]+)"?/)
  const filename = match?.[1] ?? fallbackName
  const href = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(href)
}
