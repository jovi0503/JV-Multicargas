<p align="center">
  <img src=".github/assets/banner.svg" alt="BS Multicargas — CRM de gestão financeira e operacional para transportadoras" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/plataforma-web%20desktop--first-F97316?style=for-the-badge&logo=googlechrome&logoColor=F97316&labelColor=03152B" alt="Plataforma: web desktop-first">
  <img src="https://img.shields.io/badge/status-em%20produ%C3%A7%C3%A3o-22C55E?style=for-the-badge&labelColor=03152B" alt="Status: em produção">
  <img src="https://img.shields.io/badge/testes-237%20passando-22C55E?style=for-the-badge&logo=vitest&logoColor=22C55E&labelColor=03152B" alt="Testes: 237 passando">
  <img src="https://img.shields.io/badge/idioma-pt--BR-F97316?style=for-the-badge&labelColor=03152B" alt="Idioma: pt-BR">
</p>

<p align="center">
  <a href="#sobre">Sobre</a> ·
  <a href="#como-funciona">Como funciona</a> ·
  <a href="#funcionalidades">Funcionalidades</a> ·
  <a href="#tecnologias">Tecnologias</a> ·
  <a href="#arquitetura">Arquitetura</a> ·
  <a href="#testes">Testes</a> ·
  <a href="#decisões-técnicas">Decisões técnicas</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#rodando-o-projeto">Rodando o projeto</a>
</p>

<br>

## Sobre

O **BS Multicargas** é um CRM web de gestão financeira e operacional para **caminhoneiros autônomos e pequenas frotas**, orientado por rentabilidade.

Nasceu de uma planilha mensal de controle de frete e hoje é usado **em produção por duas transportadoras**. Registra viagens, receitas, despesas, abastecimentos e manutenções, e responde em poucos segundos a pergunta que a planilha deixava para o fim do mês: **quanto realmente sobrou** — no período, por km, por hora e por viagem.

O nome exibido vive em [src/constants/brand.ts](src/constants/brand.ts) — um lugar só.

<br>

## Como funciona

<p align="center">
  <img src=".github/assets/fluxo.svg" alt="Fluxo: registrar, persistir, calcular e decidir" width="100%">
</p>

Todo número da tela sai de uma função em `services/financial/`, com teste. A despesa é classificada pelo **tipo da categoria**, não por uma coluna fixa:

| Tipo de categoria | Exemplos | Entra em |
|:--|:--|:--|
| `operational` | Diesel, pedágio, motorista, pneus | Custos operacionais |
| `fixed` | Financiamento, seguro, IPVA | Custos fixos |
| `extra` | Alimentação, hospedagem, multas | Despesas extras |

```text
gastos totais  = custos operacionais + custos fixos + despesas extras
lucro          = receita (sem canceladas) − gastos totais
margem         = lucro ÷ receita × 100
lucro por km   = lucro ÷ km rodados
lucro por hora = lucro ÷ horas trabalhadas
lucro por dia  = lucro ÷ dias trabalhados (não dias do calendário)
```

**Divisão segura.** `safeDivide` devolve `null` quando o divisor é zero ou negativo, e todo formatter converte `null` em `—`. A planilha original mostrava `#DIV/0!`; aqui isso não chega na tela.

<br>

## Funcionalidades

<p align="center">
  <img src=".github/assets/features.svg" alt="Módulos do BS Multicargas" width="100%">
</p>

- **Painel** com lucro, receita, gastos, km e lucro/km do período, comparação com o período anterior, distribuição de custos e evolução financeira
- **Viagens** com rentabilidade por viagem, **diesel estimado** rateado por km e **reserva de manutenção** por km — os dois atrás de interruptor, porque não são dinheiro lançado
- **Receitas, despesas e extrato** unificado, com categorias dinâmicas e sem contar o mesmo gasto duas vezes
- **Despesas fixas recorrentes** (financiamento, seguro, rastreador) com o vencimento de cada mês derivado do molde
- **Abastecimentos** com consumo medido de tanque cheio a tanque cheio
- **Manutenções** com alerta de próxima revisão por data ou por odômetro
- **Veículos, motoristas e clientes**, com folgas contadas à parte e exportação em PDF por motorista
- **Relatórios** de eficiência, ranking de viagens, destinos mais rentáveis e custo por veículo
- **Calculadora de frete** que puxa consumo e preço do diesel do histórico real
- **Multiempresa**: cada transportadora em seu workspace, isolado pelas Security Rules

<br>

## Tecnologias

<p align="center">
  <img src="https://img.shields.io/badge/React%2019-0A2546?style=for-the-badge&logo=react&logoColor=F97316" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript%206-0A2546?style=for-the-badge&logo=typescript&logoColor=F97316" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/Vite%208-0A2546?style=for-the-badge&logo=vite&logoColor=F97316" alt="Vite 8">
  <img src="https://img.shields.io/badge/Tailwind%20CSS%204-0A2546?style=for-the-badge&logo=tailwindcss&logoColor=F97316" alt="Tailwind CSS 4">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Firebase%2012-0A2546?style=for-the-badge&logo=firebase&logoColor=F97316" alt="Firebase 12">
  <img src="https://img.shields.io/badge/TanStack%20Query%205-0A2546?style=for-the-badge&logo=reactquery&logoColor=F97316" alt="TanStack Query 5">
  <img src="https://img.shields.io/badge/React%20Router%208-0A2546?style=for-the-badge&logo=reactrouter&logoColor=F97316" alt="React Router 8">
  <img src="https://img.shields.io/badge/Recharts%203-0A2546?style=for-the-badge&logoColor=F97316" alt="Recharts 3">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Zod%204-0A2546?style=for-the-badge&logo=zod&logoColor=F97316" alt="Zod 4">
  <img src="https://img.shields.io/badge/React%20Hook%20Form-0A2546?style=for-the-badge&logo=reacthookform&logoColor=F97316" alt="React Hook Form">
  <img src="https://img.shields.io/badge/Vitest%204-0A2546?style=for-the-badge&logo=vitest&logoColor=F97316" alt="Vitest 4">
  <img src="https://img.shields.io/badge/oxlint-0A2546?style=for-the-badge&logoColor=F97316" alt="oxlint">
</p>

| Camada | Tecnologia |
|:--|:--|
| App | React 19 + TypeScript estrito + Vite |
| UI | Tailwind CSS 4, ícones Lucide, gráficos Recharts |
| Estado remoto | TanStack Query (cache por workspace, invalidação por prefixo) |
| Rotas | React Router |
| Formulários | React Hook Form + Zod |
| Datas | date-fns, com data de negócio em `dateKey` |
| Backend | Firebase: Auth, Firestore com Security Rules, Hosting |
| Testes | Vitest |
| Lint | oxlint |

<br>

## Identidade visual

<p align="center">
  <img src="https://img.shields.io/badge/Navy%20sidebar-%2303152B-03152B?style=for-the-badge&labelColor=03152B" alt="Navy sidebar #03152B">
  <img src="https://img.shields.io/badge/Navy%20destaque-%23072B53-072B53?style=for-the-badge&labelColor=03152B" alt="Navy destaque #072B53">
  <img src="https://img.shields.io/badge/Laranja%20a%C3%A7%C3%A3o-%23F97316-F97316?style=for-the-badge&labelColor=03152B" alt="Laranja ação #F97316">
  <img src="https://img.shields.io/badge/Verde%20lucro-%2322C55E-22C55E?style=for-the-badge&labelColor=03152B" alt="Verde lucro #22C55E">
  <img src="https://img.shields.io/badge/Vermelho%20custo-%23EF4444-EF4444?style=for-the-badge&labelColor=03152B" alt="Vermelho custo #EF4444">
</p>

<p align="center">
  Sidebar fixa escura, área clara e tabelas de alta densidade — cara de software de logística · Tipografia <b>Inter</b>
</p>

<br>

## Arquitetura

```
src/
  app/router.tsx           rotas
  components/
    layout/                AppShell, Sidebar, Topbar, PageHeader
    ui/                    Card, StatCard, Badge, states
  features/
    auth/                  contexto de sessão, login, rota protegida
    dashboard/             Painel: cards, gráficos, tabela
    trips/  revenues/  expenses/  statement/
    vehicles/  drivers/  clients/  categories/
    workspace/             qual empresa a sessão lê e escreve
  services/financial/      TODA fórmula financeira vive aqui
  firebase/config.ts       inicialização única
  lib/                     formatação pt-BR, dateKey, períodos
  types/                   tipos de domínio
  constants/               categorias padrão
```

### Padrão de um módulo CRUD

Toda coleção segue a mesma trilha, e a UI nunca pula uma etapa:

```
componente  →  hooks (TanStack Query)  →  service  →  repository  →  Firestore
```

| Arquivo | Papel |
|:--|:--|
| `src/firebase/repository.ts` | CRUD genérico. Existe porque são nove coleções com a mesma forma; escrever list/get/create/update/remove nove vezes garante que as nove divirjam. Converte `Timestamp` → `Date` e remove `undefined` antes de gravar (o Firestore rejeita `undefined`, e todo campo opcional em branco chega assim). |
| `features/<x>/xService.ts` | A coleção e a ordenação. |
| `features/<x>/useXs.ts` | Query + mutations + invalidação. Criar e editar compartilham uma mutation: mesmo formulário, mesmo erro, mesma invalidação. |
| `features/<x>/XFormModal.tsx` | Zod + React Hook Form. Falha de rede mantém o modal aberto com tudo preenchido. |

`features/vehicles/` é o molde. Motoristas, clientes e categorias são o mesmo arquivo com outros campos.

### Três regras que valem para o projeto inteiro

> **1. Cálculo fica em `services/financial/`.** Nenhum componente divide receita por km na mão. Se uma tela precisa de uma métrica, ela chama a função — e a função tem teste. Isso é o que impede a planilha de voltar espalhada pelo código.

> **2. Dinheiro é centavo inteiro.** Todo campo monetário termina em `Cents`. Reais só existem na borda do formulário e na formatação. Nada de `float` em dinheiro.

> **3. A data de negócio é `dateKey`, não `Timestamp`.** "Data da despesa" é data de calendário, não instante. Um `Timestamp` de meia-noite local, lido em UTC, cai no dia anterior — e o filtro "este mês" perde o dia 1º. `dateKey` (`"2026-08-07"`) é string ordenável, imune a fuso, e o Firestore faz range query nela sem índice especial. O `Timestamp` continua no documento como `createdAt`, para ordenação.

### Modelo de dados

Multi-tenant por workspace, tudo em subcoleção:

```
users/{uid}                              perfil + workspaceIds
workspaces/{workspaceId}
  members/{userId}                       role: owner | admin | driver
  vehicles/{id}      drivers/{id}        clients/{id}
  trips/{id}         revenues/{id}       expenses/{id}
  expenseCategories/{id}
  fuelLogs/{id}      maintenanceRecords/{id}
  monthlySummaries/{YYYY-MM}             cache, nunca fonte de verdade
```

**Categoria é dado, não coluna.** Não existe campo `diesel` ou `pedagio` em lugar nenhum: uma despesa aponta para `categoryId`, e é o `kind` da categoria (`operational` / `fixed` / `extra`) que classifica o gasto no resumo. Foi assim que a planilha travou, e é o que o sistema não repete.

Segurança em [firestore.rules](firestore.rules): usuário só lê e escreve em workspace do qual é membro, validado no servidor. Índices compostos em [firestore.indexes.json](firestore.indexes.json).

<br>

## Testes

```bash
npm test
```

237 testes, concentrados na camada de cálculo. O bloco mais importante reproduz os números reais da planilha original e serve de **teste de regressão**:

| Métrica | Valor |
|:--|--:|
| Receita | R$ 52.450,00 |
| Gastos totais | R$ 37.470,00 |
| Lucro | R$ 14.980,00 |
| Base | 8.760 km · 268 h · 31 dias |
| Receita/km · Gasto/km · Lucro/km | R$ 5,99 · R$ 4,28 · R$ 1,71 |
| Receita/h · Gasto/h · Lucro/h | R$ 195,71 · R$ 139,81 · R$ 55,90 |
| Receita/dia · Gasto/dia · Lucro/dia | R$ 1.691,94 · R$ 1.208,71 · R$ 483,23 |

> Se um desses quebrar, a fórmula mudou. Não ajuste o valor esperado — conserte o cálculo.

Cobertura também de: receita zero, km zero, horas zero, prejuízo, sem despesas, campos opcionais nulos, despesa órfã de categoria, e viagem que atravessa a virada do mês.

<br>

## Decisões técnicas

<details open>
<summary><b>Margem é sobre a receita, não sobre o custo</b></summary>
<br>

Para fechar numa margem alvo, o frete mínimo é `custo / (1 - margem)`, não `custo × (1 + margem)`. Um custo de R$ 1.000 com alvo de 20% pede R$ 1.250 — cobrar R$ 1.200 daria margem de 16,7%. A segunda fórmula é a intuitiva e a errada; há teste conferindo o resultado contra `calculateFreight` em cinco margens diferentes.

A calculadora puxa consumo e preço do diesel do histórico real, e os dois campos continuam editáveis para simular. Um consumo otimista de 3 km/L onde o caminhão faz 2,4 esconde uns R$ 500 de diesel numa viagem de 800 km — por isso o padrão vem medido, não chutado.
</details>

<details open>
<summary><b>Consumo real só se mede de tanque cheio a tanque cheio</b></summary>
<br>

Entre dois enchimentos completos, os litros do **segundo** abastecimento são exatamente o que foi consumido no trecho. Somar todos os litros e dividir pelo total de km pareceria mais simples e daria errado: o primeiro tanque já estava cheio antes do período começar, e o último abastecimento ainda não foi gasto. Abastecimento sem odômetro ou sem tanque cheio fica de fora — não dá para saber quanto rodou nem quanto coube. Há teste para cada um desses casos, inclusive odômetro digitado para trás.

A média da frota soma km e litros antes de dividir. Média das médias daria peso igual a um caminhão que rodou 500 km e a outro que rodou 8.000.
</details>

<details open>
<summary><b>Abastecimento e manutenção não são dinheiro próprio</b></summary>
<br>

O gasto deles mora numa **despesa vinculada**, apontada por `expenseId`. No extrato e no resumo aparece a despesa; o registro operacional guarda só o que é operacional — litros, odômetro, oficina, próxima revisão. É isso que impede o mesmo gasto de ser contado duas vezes.

As duas escritas vão no mesmo `writeBatch`. Sequenciais, uma falha no meio deixaria abastecimento sem despesa (gasto sumido do lucro) ou despesa órfã (gasto sem origem) — nenhum dos dois se conserta sozinho. Excluir o registro exclui a despesa junto, pelo mesmo motivo.

**Preço por litro não é guardado**: é `totalAmountCents / liters`, dado derivado não se grava. E a despesa carrega exatamente o valor pago, nunca litros × preço recomposto — o arredondamento criaria centavos de diferença entre o que o posto cobrou e o que o sistema conta como gasto. Há teste para isso.
</details>

<details open>
<summary><b>Quantas consultas o painel faz</b></summary>
<br>

Uma janela só cobre o período atual **e** o anterior — buscar duas vezes dobraria as leituras para depois somar em memória do mesmo jeito. O recorte por período acontece dentro de `calculateFinancialSummary`, que já filtra por data e veículo.

O gráfico de evolução tem consulta própria, porque o intervalo muda com o modo (6 meses, 4 trimestres ou 3 anos). Buscar sempre o maior encareceria a tela para quem só olha o mensal. Quando o volume crescer, é aqui que entra `monthlySummaries`: a série vira uma leitura por balde em vez de varrer lançamento por lançamento.
</details>

<details open>
<summary><b>Duas armadilhas do Firestore que já custaram bug aqui</b></summary>
<br>

**Consulta com `where` em um campo e `orderBy` em outro exige índice composto**, e na direção exata (`tripId ASC, dateKey DESC` é um índice diferente de `tripId ASC, dateKey ASC`). Sem ele a consulta falha com `failed-precondition`. Onde o volume é pequeno — os lançamentos de uma viagem — a saída é consultar só com o `where` e ordenar na tela: some o índice e some o modo de falha.

**Consulta que falha não pode virar R$ 0,00.** Foi o que aconteceu: o detalhe da viagem mostrou receita zerada enquanto a listagem mostrava R$ 10.011,00, porque o `isError` das sub-consultas não era checado. Um zero plausível é pior que um erro — o usuário acredita nele. Toda tela que soma dinheiro de mais de uma consulta precisa checar o erro de todas antes de exibir qualquer número.
</details>

<details open>
<summary><b>Decisões de implementação</b></summary>
<br>

- **Ranking de barras no lugar do donut** de distribuição de custos. A especificação aceitava "donut ou barras"; com 10+ categorias o donut só é legível se cada fatia tiver cor própria, e uma paleta categórica de 10 cores não passa no teste de separação para daltonismo. No ranking o nome fica em cima da barra — identidade nunca depende da cor.
- **Formulário de viagem é modal**, como o dos outros cadastros. A especificação listava `/viagens/nova` e `/viagens/:id/editar` como rotas; elas existem e funcionam, mas redirecionam em vez de virar páginas próprias.
- **Colunas somem por largura de container, não de janela.** A sidebar come 260px, então uma janela de 1600px deixa ~1280px para a tabela — breakpoint de tela mantinha coluna visível que não cabia, e a última ficava cortada.
- **Cores de gráfico são passos mais escuros** de `success`/`danger`/`blue` da paleta de UI. O trio original (`#22C55E`/`#EF4444`/`#2563EB`) reprova em separação CVD (deutan ΔE 7,4) e em contraste sobre branco. Os tokens `--color-chart-*` em `src/index.css` passam. As cores de UI seguem inalteradas.
</details>

<br>

## Roadmap

- [x] **Fundação** — stack, tema, layout, rotas, auth, camada de cálculo, Painel
- [x] **Cadastros** — veículos, motoristas, clientes, categorias, persistindo no Firestore
- [x] **Financeiro** — receitas, despesas, extrato unificado
- [x] **Viagens** — CRUD + rentabilidade por viagem
- [x] **Painel** ligado ao Firestore
- [x] **Operação** — abastecimentos, manutenção
- [x] **Relatórios**
- [x] **Calculadora de frete**
- [x] **Pedidos do cliente** — despesas fixas recorrentes, diesel estimado, reserva de manutenção, folga
- [ ] **Auditoria** — `createdBy` / `updatedBy` e histórico de alterações
- [ ] **Soft delete** para dados financeiros
- [ ] **Detalhe** de veículo, motorista e cliente

<br>

## Rodando o projeto

```bash
npm install
cp .env.example .env
npm run dev
```

A app sobe em `http://localhost:5173`.

> Requer **Node.js 20+** (desenvolvido em 24), **npm 10+** e um projeto Firebase com o `.env` preenchido — sem ele o app não abre.

| Comando | O que faz |
|:--|:--|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Typecheck + build de produção em `dist/` |
| `npm run preview` | Serve o build |
| `npm run typecheck` | Só o TypeScript |
| `npm run lint` | oxlint |
| `npm test` | Testes (Vitest) |
| `npm run test:watch` | Testes em watch |

### Variáveis de ambiente

Todas são valores públicos do SDK cliente do Firebase (Console → Configurações do projeto → Seus apps → Configuração do SDK). Nenhum segredo administrativo vai para o frontend. `.env` não é versionado.

| Variável | Descrição |
|:--|:--|
| `VITE_FIREBASE_API_KEY` | Chave pública da Web API |
| `VITE_FIREBASE_AUTH_DOMAIN` | `<projeto>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | ID do projeto |
| `VITE_FIREBASE_STORAGE_BUCKET` | Bucket do Storage |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender ID |
| `VITE_FIREBASE_APP_ID` | App ID |

<details>
<summary><b>Projeto Firebase e ambiente novo do zero</b></summary>
<br>

Já provisionado: **`bs-multicargas`** ([console](https://console.firebase.google.com/project/bs-multicargas/overview)), Firestore `(default)` edição **Standard** em `southamerica-east1` (São Paulo), plano Blaze.

Para preparar um ambiente novo do zero:

```bash
npx firebase login
npx firebase use bs-multicargas
npx firebase deploy --only firestore:rules,firestore:indexes
node --env-file=.env scripts/bootstrap.mjs
```

`scripts/bootstrap.mjs` cria a conta de acesso, o workspace, o vínculo de dono e as 15 categorias padrão. É idempotente. Roda com o SDK **cliente**, não o Admin: tudo que ele escreve passa pelas mesmas Security Rules que a aplicação — se o script passa, as regras estão certas.

> **Ordem importa ao criar um workspace.** As rules avaliam `exists()` contra o estado já commitado. O documento de membro precisa estar gravado **antes** de qualquer escrita dentro do workspace, senão `canWrite()` dá falso e recusa até as categorias. Por isso o bootstrap faz dois commits, não um.
</details>

<details>
<summary><b>Acesso: uma conta por sócio</b></summary>
<br>

Cada sócio tem conta e workspace próprios — são duas transportadoras diferentes, não duas filiais. As Security Rules recusam leitura de workspace do qual a conta não é membro, o que torna o isolamento real e não cosmético.

O formulário de login **vem vazio**. Antes ele era preenchido a partir de `VITE_APP_LOGIN_EMAIL` / `VITE_APP_LOGIN_PASSWORD`, e como o Vite injeta tudo que tem prefixo `VITE_` no bundle, a senha ficava pública para quem abrisse o app. Essas duas variáveis saíram do `vite-env.d.ts`: lê-las no frontend agora é erro de compilação. Elas seguem no `.env`, que não é versionado, para os scripts de linha de comando — que usam `process.env` e nunca chegam ao navegador.

Conferência depois de qualquer mexida no login:

```bash
npm run build && grep -c "VITE_APP_LOGIN" dist/assets/*.js   # tem que dar 0
```

Credenciais ficam com o dono do projeto, nunca neste repositório. A tela de cadastro continua pronta em `LoginPage mode="signup"`, só desligada da rota.
</details>

<details>
<summary><b>Sem Firebase o app não abre</b></summary>
<br>

Antes existia um dataset de demonstração que deixava o Painel funcionar com o `.env` vazio. Ele foi apagado quando o painel passou a ler do Firestore: manter duas fontes significava que uma delas nunca era exercitada, e a falsa era a que aparecia primeiro. Hoje, sem credenciais, a tela de login diz o que falta e não deixa entrar — melhor que entrar num app onde toda consulta falha sem explicar por quê. Para ter dados, use `bootstrap.mjs` + `seed.mjs` num projeto real.
</details>

<details>
<summary><b>Dados de desenvolvimento</b></summary>
<br>

```bash
node --env-file=.env scripts/seed.mjs           # popula 2 meses de lançamentos
node --env-file=.env scripts/seed.mjs --reset   # apaga só o que o seed criou
```

Marca cada documento com `seed: true`, então o `--reset` não leva junto o que foi digitado à mão. Geração determinística: rodar de novo produz os mesmos números, o que permite comparar duas execuções e enxergar se algum cálculo mudou.

> As categorias usam o **slug como id do documento** (`diesel`, não `cat-diesel`). Errar isso não quebra nada visivelmente — a despesa entra como "Sem categoria" e cai em `extra` no resumo, então o total continua certo e só a classificação fica errada. É o tipo de bug que passa despercebido; foi exatamente o que aconteceu na primeira versão deste seed.
</details>

<details>
<summary><b>Conferir uma tela sem abrir o navegador</b></summary>
<br>

```bash
npm run dev
ROUTE=veiculos node --env-file=.env scripts/shot.mjs "" tela.png "Novo veículo"
```

Tira screenshot de uma rota, fazendo o login sozinho. O último argumento é opcional: texto de um botão para clicar antes da foto — é assim que se fotografa um modal. Erros de console aparecem na saída.

Usa `puppeteer-core` apontando para o Chrome já instalado, então não baixa navegador. Passe `ROUTE` **sem** barra inicial: o Git Bash converte argumento começado por `/` em caminho do Windows.
</details>

<details>
<summary><b>Deploy das regras, índices e aplicação</b></summary>
<br>

```bash
npx firebase deploy --only firestore:rules,firestore:indexes
npm run build && npx firebase deploy --only hosting
```
</details>

<br>

<p align="center">
  <img src="https://img.shields.io/badge/feito%20para%20quem%20vive%20na%20estrada-03152B?style=for-the-badge&logo=googlemaps&logoColor=F97316" alt="Feito para quem vive na estrada">
</p>

<p align="center">
  <sub>Desenvolvido por <a href="https://github.com/jovi0503">João Vitor Santana</a></sub>
</p>
