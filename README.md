# BS Multicargas

CRM web de gestão financeira e operacional para caminhoneiros autônomos e pequenas
frotas, orientado por rentabilidade. Especificação completa em [especificacao](especificacao),
onde o produto aparece com o nome de trabalho "Caminhoneiro Expert".

O nome exibido vive em [src/constants/brand.ts](src/constants/brand.ts) — um lugar só.

**Status:** as oito fases do especificacao estão concluídas. Todo o escopo do MVP
(§77) está de pé, persistindo no Firestore.

---

## Requisitos

- Node.js 20+ (desenvolvido em 24)
- npm 10+
- Projeto Firebase com `.env` preenchido — sem ele o app não abre

## Instalação

```bash
npm install
cp .env.example .env
npm run dev
```

A app sobe em `http://localhost:5173`.

### Projeto Firebase

Já provisionado: **`bs-multicargas`** ([console](https://console.firebase.google.com/project/bs-multicargas/overview)),
Firestore `(default)` edição **Standard** em `southamerica-east1` (São Paulo),
plano Blaze.

Para preparar um ambiente novo do zero:

```bash
npx firebase login
npx firebase use bs-multicargas
npx firebase deploy --only firestore:rules,firestore:indexes
node --env-file=.env scripts/bootstrap.mjs
```

`scripts/bootstrap.mjs` cria a conta de acesso, o workspace, o vínculo de dono e
as 15 categorias padrão (§40, §75). É idempotente. Roda com o SDK **cliente**, não
o Admin: tudo que ele escreve passa pelas mesmas Security Rules que a aplicação —
se o script passa, as regras estão certas.

> **Ordem importa ao criar um workspace.** As rules avaliam `exists()` contra o
> estado já commitado. O documento de membro precisa estar gravado **antes** de
> qualquer escrita dentro do workspace, senão `canWrite()` dá falso e recusa até
> as categorias. Por isso o bootstrap faz dois commits, não um.

### Acesso: uma conta por sócio

Cada sócio tem conta e workspace próprios — são duas transportadoras diferentes,
não duas filiais. As Security Rules recusam leitura de workspace do qual a conta
não é membro, o que torna o isolamento real e não cosmético.

O formulário de login **vem vazio**. Antes ele era preenchido a partir de
`VITE_APP_LOGIN_EMAIL` / `VITE_APP_LOGIN_PASSWORD`, e como o Vite injeta tudo que
tem prefixo `VITE_` no bundle, a senha ficava pública para quem abrisse o app.
Essas duas variáveis saíram do `vite-env.d.ts`: lê-las no frontend agora é erro de
compilação. Elas seguem no `.env`, que não é versionado, para os scripts de linha
de comando — que usam `process.env` e nunca chegam ao navegador.

Conferência depois de qualquer mexida no login:

```bash
npm run build && grep -c "VITE_APP_LOGIN" dist/assets/*.js   # tem que dar 0
```

Credenciais ficam com o dono do projeto, nunca neste repositório. A tela de
cadastro continua pronta em `LoginPage mode="signup"`, só desligada da rota.

### Sem Firebase o app não abre

Antes existia um dataset de demonstração que deixava o Painel funcionar com o
`.env` vazio. Ele foi apagado quando o painel passou a ler do Firestore: manter
duas fontes significava que uma delas nunca era exercitada, e a falsa era a que
aparecia primeiro. Hoje, sem credenciais, a tela de login diz o que falta e não
deixa entrar — melhor que entrar num app onde toda consulta falha sem explicar
por quê. Para ter dados, use `bootstrap.mjs` + `seed.mjs` num projeto real.

### Variáveis de ambiente

Todas são valores públicos do SDK cliente do Firebase (Console → Configurações do
projeto → Seus apps → Configuração do SDK). Nenhum segredo administrativo vai para
o frontend (§72).

| Variável | Descrição |
|---|---|
| `VITE_FIREBASE_API_KEY` | Chave pública da Web API |
| `VITE_FIREBASE_AUTH_DOMAIN` | `<projeto>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | ID do projeto |
| `VITE_FIREBASE_STORAGE_BUCKET` | Bucket do Storage |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender ID |
| `VITE_FIREBASE_APP_ID` | App ID |

`.env` não é versionado.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Typecheck + build de produção em `dist/` |
| `npm run preview` | Serve o build |
| `npm run typecheck` | Só o TypeScript |
| `npm run lint` | oxlint |
| `npm test` | Testes (Vitest) |
| `npm run test:watch` | Testes em watch |

### Dados de desenvolvimento

```bash
node --env-file=.env scripts/seed.mjs           # popula 2 meses de lançamentos
node --env-file=.env scripts/seed.mjs --reset   # apaga só o que o seed criou
```

Marca cada documento com `seed: true`, então o `--reset` não leva junto o que foi
digitado à mão. Geração determinística: rodar de novo produz os mesmos números,
o que permite comparar duas execuções e enxergar se algum cálculo mudou.

> As categorias usam o **slug como id do documento** (`diesel`, não `cat-diesel`).
> Errar isso não quebra nada visivelmente — a despesa entra como "Sem categoria" e
> cai em `extra` no resumo, então o total continua certo e só a classificação fica
> errada. É o tipo de bug que passa despercebido; foi exatamente o que aconteceu na
> primeira versão deste seed.

## Conferir uma tela sem abrir o navegador

```bash
npm run dev
ROUTE=veiculos node --env-file=.env scripts/shot.mjs "" tela.png "Novo veículo"
```

Tira screenshot de uma rota, fazendo o login sozinho. O último argumento é
opcional: texto de um botão para clicar antes da foto — é assim que se fotografa
um modal. Erros de console aparecem na saída.

Usa `puppeteer-core` apontando para o Chrome já instalado, então não baixa
navegador. Passe `ROUTE` **sem** barra inicial: o Git Bash converte argumento
começado por `/` em caminho do Windows.

## Deploy das regras e índices

```bash
npx firebase deploy --only firestore:rules,firestore:indexes
npm run build && npx firebase deploy --only hosting
```

---

## Arquitetura

```
src/
  app/router.tsx           rotas (§56)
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
  firebase/config.ts       inicialização única (§74)
  lib/                     formatação pt-BR, dateKey, períodos
  types/                   tipos de domínio
  constants/               categorias padrão
```

### Padrão de um módulo CRUD

Toda coleção segue a mesma trilha, e a UI nunca pula uma etapa:

```
componente  →  hooks (TanStack Query)  →  service  →  repository  →  Firestore
```

- `src/firebase/repository.ts` — CRUD genérico. Existe porque são nove coleções
  com a mesma forma; escrever list/get/create/update/remove nove vezes garante que
  as nove divirjam. Converte `Timestamp` → `Date` e remove `undefined` antes de
  gravar (o Firestore rejeita `undefined`, e todo campo opcional em branco chega assim).
- `features/<x>/xService.ts` — a coleção e a ordenação.
- `features/<x>/useXs.ts` — query + mutations + invalidação. Criar e editar
  compartilham uma mutation: mesmo formulário, mesmo erro, mesma invalidação.
- `features/<x>/XFormModal.tsx` — Zod + React Hook Form. Falha de rede mantém o
  modal aberto com tudo preenchido (§46).

`features/vehicles/` é o molde. Motoristas, clientes e categorias são o mesmo
arquivo com outros campos.

Três regras que valem para o projeto inteiro:

**1. Cálculo fica em `services/financial/`.** Nenhum componente divide receita por
km na mão. Se uma tela precisa de uma métrica, ela chama a função — e a função tem
teste. Isso é o que impede a planilha de voltar espalhada pelo código.

**2. Dinheiro é centavo inteiro.** Todo campo monetário termina em `Cents`. Reais
só existem na borda do formulário e na formatação. Nada de `float` em dinheiro.

**3. A data de negócio é `dateKey`, não `Timestamp`.** "Data da despesa" é data de
calendário, não instante. Um `Timestamp` de meia-noite local, lido em UTC, cai no
dia anterior — e o filtro "este mês" perde o dia 1º. `dateKey` (`"2026-08-07"`) é
string ordenável, imune a fuso, e o Firestore faz range query nela sem índice
especial. O `Timestamp` continua no documento como `createdAt`, para ordenação.

### Divisão segura

`safeDivide` devolve `null` quando o divisor é zero ou negativo, e todo formatter
converte `null` em `—`. A planilha original mostrava `#DIV/0!`; aqui isso não
chega na tela (§27, §94).

---

## Modelo de dados

Multi-tenant por workspace, tudo em subcoleção (§34–§36):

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

**Categoria é dado, não coluna.** Não existe campo `diesel` ou `pedagio` em lugar
nenhum: uma despesa aponta para `categoryId`, e é o `kind` da categoria
(`operational` / `fixed` / `extra`) que classifica o gasto no resumo. Foi assim que
a planilha travou, e é o que o §16 proíbe repetir.

Segurança em [firestore.rules](firestore.rules): usuário só lê e escreve em
workspace do qual é membro, validado no servidor. Índices compostos em
[firestore.indexes.json](firestore.indexes.json).

---

## Testes

```bash
npm test
```

46 testes, todos sobre a camada de cálculo. O bloco mais importante reproduz os
números reais da planilha original (§31) e serve de **teste de regressão**:

| | |
|---|---|
| Receita | R$ 52.450,00 |
| Gastos totais | R$ 37.470,00 |
| Lucro | R$ 14.980,00 |
| 8.760 km · 268 h · 31 dias | |
| Receita/km · Gasto/km · Lucro/km | R$ 5,99 · R$ 4,28 · R$ 1,71 |
| Receita/h · Gasto/h · Lucro/h | R$ 195,71 · R$ 139,81 · R$ 55,90 |
| Receita/dia · Gasto/dia · Lucro/dia | R$ 1.691,94 · R$ 1.208,71 · R$ 483,23 |

Se um desses quebrar, a fórmula mudou. Não ajuste o valor esperado — conserte o
cálculo.

Cobertura também de: receita zero, km zero, horas zero, prejuízo, sem despesas,
campos opcionais nulos, despesa órfã de categoria, e viagem que atravessa a virada
do mês.

---

## Roadmap

| Fase | Escopo | Status |
|---|---|---|
| 1 | Fundação: stack, tema, layout, rotas, auth, camada de cálculo, Painel | ✅ |
| 2 | Veículos, motoristas, clientes, categorias — persistindo no Firestore | ✅ |
| 3 | Receitas, despesas, extrato unificado | ✅ |
| 4 | Viagens + rentabilidade por viagem | ✅ |
| 5 | Painel ligado ao Firestore | ✅ |
| 6 | Abastecimentos, manutenção | ✅ |
| 7 | Relatórios | ✅ |
| 8 | Calculadora de frete | ✅ |

### Quantas consultas o painel faz

Uma janela só cobre o período atual **e** o anterior — buscar duas vezes dobraria
as leituras para depois somar em memória do mesmo jeito. O recorte por período
acontece dentro de `calculateFinancialSummary`, que já filtra por data e veículo.

O gráfico de evolução tem consulta própria, porque o intervalo muda com o modo
(6 meses, 4 trimestres ou 3 anos). Buscar sempre o maior encareceria a tela para
quem só olha o mensal. Quando o volume crescer, é aqui que entra
`monthlySummaries` (§48): a série vira uma leitura por balde em vez de varrer
lançamento por lançamento.

### Margem é sobre a receita, não sobre o custo

Para fechar numa margem alvo, o frete mínimo é `custo / (1 - margem)`, não
`custo × (1 + margem)`. Um custo de R$ 1.000 com alvo de 20% pede R$ 1.250 —
cobrar R$ 1.200 daria margem de 16,7%. A segunda fórmula é a intuitiva e a
errada; há teste conferindo o resultado contra `calculateFreight` em cinco
margens diferentes.

A calculadora puxa consumo e preço do diesel do histórico real, e os dois
campos continuam editáveis para simular. Um consumo otimista de 3 km/L onde o
caminhão faz 2,4 esconde uns R$ 500 de diesel numa viagem de 800 km — por isso
o padrão vem medido, não chutado.

### Consumo real só se mede de tanque cheio a tanque cheio

Entre dois enchimentos completos, os litros do **segundo** abastecimento são
exatamente o que foi consumido no trecho. Somar todos os litros e dividir pelo
total de km pareceria mais simples e daria errado: o primeiro tanque já estava
cheio antes do período começar, e o último abastecimento ainda não foi gasto.
Abastecimento sem odômetro ou sem tanque cheio fica de fora — não dá para saber
quanto rodou nem quanto coube. Há teste para cada um desses casos, inclusive
odômetro digitado para trás.

A média da frota soma km e litros antes de dividir. Média das médias daria peso
igual a um caminhão que rodou 500 km e a outro que rodou 8.000.

### Abastecimento e manutenção não são dinheiro próprio

O gasto deles mora numa **despesa vinculada**, apontada por `expenseId` (§18, §19).
No extrato e no resumo aparece a despesa; o registro operacional guarda só o que é
operacional — litros, odômetro, oficina, próxima revisão. É isso que impede o mesmo
gasto de ser contado duas vezes.

As duas escritas vão no mesmo `writeBatch`. Sequenciais, uma falha no meio
deixaria abastecimento sem despesa (gasto sumido do lucro) ou despesa órfã (gasto
sem origem) — nenhum dos dois se conserta sozinho. Excluir o registro exclui a
despesa junto, pelo mesmo motivo.

**Preço por litro não é guardado**: é `totalAmountCents / liters`, dado derivado
não se grava (§88). E a despesa carrega exatamente o valor pago, nunca
litros × preço recomposto — o arredondamento criaria centavos de diferença entre
o que o posto cobrou e o que o sistema conta como gasto. Há teste para isso.

## Duas armadilhas do Firestore que já custaram bug aqui

**Consulta com `where` em um campo e `orderBy` em outro exige índice composto**, e
na direção exata (`tripId ASC, dateKey DESC` é um índice diferente de
`tripId ASC, dateKey ASC`). Sem ele a consulta falha com `failed-precondition`.
Onde o volume é pequeno — os lançamentos de uma viagem — a saída é consultar só
com o `where` e ordenar na tela: some o índice e some o modo de falha.

**Consulta que falha não pode virar R$ 0,00.** Foi o que aconteceu: o detalhe da
viagem mostrou receita zerada enquanto a listagem mostrava R$ 10.011,00, porque
o `isError` das sub-consultas não era checado. Um zero plausível é pior que um
erro — o usuário acredita nele. Toda tela que soma dinheiro de mais de uma
consulta precisa checar o erro de todas antes de exibir qualquer número.

## Decisões que se afastam do especificacao

- **Ranking de barras no lugar do donut** de distribuição de custos. O §9 aceita
  "donut ou barras"; com 10+ categorias o donut só é legível se cada fatia tiver
  cor própria, e uma paleta categórica de 10 cores não passa no teste de separação
  para daltonismo. No ranking o nome fica em cima da barra — identidade nunca
  depende da cor.
- **Formulário de viagem é modal**, como o dos outros cadastros. O §56 lista
  `/viagens/nova` e `/viagens/:id/editar` como rotas; elas existem e funcionam,
  mas redirecionam em vez de virar páginas próprias.
- **Colunas somem por largura de container, não de janela.** A sidebar come 260px,
  então uma janela de 1600px deixa ~1280px para a tabela — breakpoint de tela
  mantinha coluna visível que não cabia, e a última ficava cortada.
- **Cores de gráfico são passos mais escuros** de `success`/`danger`/`blue` do §62.
  O trio original (`#22C55E`/`#EF4444`/`#2563EB`) reprova em separação CVD
  (deutan ΔE 7,4) e em contraste sobre branco. Os tokens `--color-chart-*` em
  `src/index.css` passam. As cores de UI do §62 seguem inalteradas.
