/** Junta classes ignorando falsy. Substitui clsx — nao vale uma dependencia. */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
