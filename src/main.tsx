import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AppRouter } from "./app/router";
import { SystemLocked } from "./components/SystemLocked";
import { AuthProvider } from "./features/auth/AuthProvider";
import { WorkspaceProvider } from "./features/workspace/WorkspaceProvider";
import "./index.css";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      /*
       * Cache longo de proposito. Cada workspace tem um unico usuario (§104),
       * entao ninguem mais escreve por baixo — o cache so pode ficar velho
       * contra a propria pessoa, em duas abas ou celular mais desktop.
       *
       * E seguro porque toda mutacao invalida por PREFIXO: a chave
       * ['expenses', workspaceId] casa com ['expenses', workspaceId, inicio,
       * fim] e com todas as outras janelas de data. Lancar uma despesa derruba
       * painel, extrato e viagem juntos, qualquer que seja o staleTime.
       *
       * Sem isto, sair do painel e voltar dois minutos depois relia os mesmos
       * ~126 documentos: uma sessao normal pagava a mesma leitura 3 ou 4 vezes.
       */
      staleTime: 5 * 60_000,
      // Maior que o staleTime: senao a consulta e descartada da memoria antes
      // de expirar, e voltar para a tela relê o que ainda estava fresco.
      gcTime: 30 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const root = createRoot(document.getElementById("root")!);

/*
 * A trava vem antes de tudo, de proposito.
 *
 * Cortar aqui — e nao numa rota ou dentro do ProtectedRoute — garante que
 * nenhum provider monta: sem AuthProvider nao ha `onAuthStateChanged`, sem
 * QueryClientProvider nao ha consulta, sem router nao ha URL que escape. Quem
 * ja estava logado tambem cai aqui, porque a sessao nunca chega a ser lida.
 *
 * Falha para o lado destravado de proposito: variavel ausente (maquina nova,
 * .env incompleto) deixa o sistema no ar. Travar por acidente e pior que
 * destravar por acidente.
 */
if (import.meta.env.VITE_SYSTEM_LOCKED === "1") {
  document.title = "Sistema indisponível";
  root.render(
    <StrictMode>
      <SystemLocked />
    </StrictMode>,
  );
} else {
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          {/* Depende da sessao: o workspace vem de users/{uid} */}
          <WorkspaceProvider>
            <AppRouter />
          </WorkspaceProvider>
        </AuthProvider>
      </QueryClientProvider>
    </StrictMode>,
  );
}
