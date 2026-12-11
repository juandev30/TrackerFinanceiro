/** Mesmas regras de senha aplicadas no backend (app/schemas/user.py). */
export function validatePassword(password: string): string | undefined {
  if (password.length < 8) return 'Mínimo de 8 caracteres.'
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) return 'Use letras e números.'
  if (new TextEncoder().encode(password).length > 72) return 'Senha muito longa.'
  return undefined
}
