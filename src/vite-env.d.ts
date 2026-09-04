/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  /** "1" tranca a aplicacao inteira na tela de indisponivel. Ver main.tsx. */
  readonly VITE_SYSTEM_LOCKED?: string
  /*
   * VITE_APP_LOGIN_EMAIL / VITE_APP_LOGIN_PASSWORD saem daqui de proposito.
   * Elas continuam existindo no .env para os scripts de linha de comando
   * (bootstrap, seed, backup), que leem process.env e nunca vao para o bundle.
   * Sem a declaracao, tentar le-las no frontend vira erro de compilacao — que
   * e exatamente o que deve acontecer: credencial no bundle e credencial
   * publica (§104).
   */
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
