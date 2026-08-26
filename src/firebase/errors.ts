import { FirestoreUnavailableError } from './repository'

/**
 * §71 — mensagem em portugues, nunca o codigo cru do Firebase.
 * Cada caso aponta o que fazer; "erro inesperado" nao ajuda ninguem.
 */
export function firestoreErrorMessage(error: unknown): string {
  if (error instanceof FirestoreUnavailableError) {
    return 'Firebase não está configurado. Preencha o arquivo .env e recarregue a página.'
  }

  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : ''

  switch (code) {
    case 'permission-denied':
      return 'Você não tem permissão para essa ação nesta empresa.'
    case 'unavailable':
      return 'Sem conexão com o servidor. Os dados digitados foram mantidos — tente salvar de novo.'
    case 'not-found':
      return 'Este registro não existe mais. Talvez tenha sido excluído em outro dispositivo.'
    case 'already-exists':
      return 'Já existe um registro com esses dados.'
    case 'deadline-exceeded':
      return 'A operação demorou demais. Tente novamente.'
    case 'resource-exhausted':
      return 'Limite de uso do banco atingido. Tente mais tarde.'
    default:
      return 'Não foi possível concluir a operação. Tente novamente.'
  }
}
