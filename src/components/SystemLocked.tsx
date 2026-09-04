/**
 * Trava do sistema.
 *
 * Substitui a aplicacao inteira: quando ligada, o `main.tsx` monta so isto e
 * nunca a arvore de providers. Sem AuthProvider nao ha sessao, sem router nao
 * ha rota — entao qualquer URL cai aqui, para as duas contas, inclusive quem
 * ja estava logado. Nenhuma consulta ao Firestore sai do navegador.
 *
 * A tela nao explica nem instrui de proposito: quem precisa saber o motivo ja
 * sabe, e mensagem a mais so convida a discutir com a tela.
 */
export function SystemLocked() {
  return (
    <div className="grid min-h-screen place-items-center bg-sidebar px-6">
      {/*
        role="alert" para o leitor de tela anunciar sozinho: sem isto a pagina
        e uma div com texto solto, e quem usa leitor nao recebe nada.
      */}
      <h1
        role="alert"
        className="text-center text-2xl font-semibold tracking-tight text-white sm:text-3xl"
      >
        Sistema indisponível
      </h1>
    </div>
  )
}
