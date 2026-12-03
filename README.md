# EntrevistAI

> *"Perca o medo de entrevista treinando em um ambiente real."*

Simulador de entrevistas técnicas e comportamentais em português, com prática por voz ou texto e avaliação das respostas com base no currículo do candidato.

---

## Principais Funcionalidades

1. **Preparação e teste de câmera e microfone (`/preparacao`):**
   - Escolha entre **4 perfis de entrevistadores**: *O Calmo* (RH), *O Curioso* (Tech Lead), *O Desafiador* (Engenheiro Sênior) e *O Provocador* (Stress Test).
   - Cruzamento automático da **descrição da vaga** com o **currículo do candidato** (com importação `.txt`/`.md` e opção de salvar currículo padrão no perfil).
   - Teste ao vivo de **webcam** e **medidor de áudio** antes de entrar na sala.
2. **Sala de entrevista (`/entrevista/:id`):**
   - O perfil **O Calmo** usa um avatar 3D que pisca, reage enquanto escuta e movimenta a boca com a voz. O retrato está disponível durante o carregamento e em navegadores sem WebGL.
   - **Gravação de fala → Whisper STT** no servidor, fallback por texto, legendas em tempo real (**CC**) e **Coach Tático** ("Pedir dica rápida" com detector de pegadinhas).
3. **Relatório da entrevista (`/relatorio/:id`):**
   - **Score de Precisão (0–100%)** calculado de forma ponderada no servidor.
   - Classificação por resposta em cinco níveis, de **Excepcional** a **Requer revisão**.
   - **Timeline Comentada** com selos **S / T / A / R** e caixa **"Melhor resposta sugerida"** (com regra anti-alucinação ancorada nos fatos reais do currículo) + impressão/PDF.

---

O avatar usa [TalkingHead](https://github.com/met4citizen/TalkingHead) e [HeadAudio](https://github.com/met4citizen/HeadAudio), ambos sob licença MIT. O modelo deriva do [MPFB de demonstração (CC0)](https://github.com/met4citizen/TalkingHead#attributions).

## Stack Tecnológica

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router v7, Lucide Icons, WebRTC + MediaRecorder + Web Speech API
- **Backend Serverless:** **Hono** em entrypoint único na Vercel (`api/index.ts` + `server/`)
- **Banco de Dados & Autenticação:** **Neon PostgreSQL Serverless** (`db/schema.sql` com função PL/pgSQL `finalize_interview`) + **Better Auth** (E-mail/Senha + Google/GitHub OAuth com cookies `HttpOnly`)
- **IA & Voz (estritamente no servidor):** Groq API (`llama-3.3-70b-versatile` + fallback `llama-3.1-8b-instant` + `whisper-large-v3-turbo`)
- **Testes & Qualidade:** **Vitest** (19 testes unitários), **Oxlint** (0 warnings), **GitHub Actions CI** (`.github/workflows/ci.yml`), `qa-check.ps1`, `ErrorBoundary`, `ToastHost` e `useFocusTrap`

---

## Segurança & Privacidade (LGPD)

- **Zero segredos no cliente:** `DATABASE_URL`, `BETTER_AUTH_SECRET`, `GROQ_API_KEY` e OAuth secrets vivem somente no servidor (nunca em `VITE_*`).
- **Minimização de dados:** currículos são salvos apenas como texto extraído (`profiles.curriculo_padrao`), sem persistência de PDFs brutos.
- **Headers endurecidos:** `vercel.json` aplica `CSP`, `HSTS`, `X-Frame-Options: DENY` e `Permissions-Policy: camera=(self), microphone=(self)`.

---

## Como rodar localmente

1. **Instale as dependências:**
   ```bash
   npm install
   ```
2. **Configure o `.env`:**
   Copie `.env.example` para `.env` e preencha:
   - `DATABASE_URL` (connection string pooled do Neon PostgreSQL)
   - `BETTER_AUTH_SECRET` (chave aleatória com 32+ caracteres)
   - `BETTER_AUTH_URL=http://localhost:5173`
   - `GROQ_API_KEY` (chave da Groq API)
3. **Provisione o banco no Neon:**
   Cole e execute [db/schema.sql](db/schema.sql) no SQL Editor do banco indicado por `DATABASE_URL`. O script cria a estrutura em um banco vazio e também renomeia as colunas da versão anterior do Better Auth. Se a API já estiver rodando, reinicie-a depois de aplicar o script.
4. **Inicie frontend + API Hono:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - API Health: `http://localhost:3001/api/health`

---

## Deploy na Vercel

1. Conecte o repositório no painel da Vercel (Root Directory `.`).
2. Adicione as variáveis de ambiente (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` com a URL `https://seu-app.vercel.app`, `GROQ_API_KEY` e, se quiser login social, `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` e `GITHUB_CLIENT_ID`/`GITHUB_CLIENT_SECRET`).
3. Faça o deploy — o `vercel.json` roteia `/api/*` para `api/index.ts` e o SPA para `index.html`.

---

## Scripts disponíveis

- `npm run dev` — inicia Vite + API Hono em paralelo
- `npm run lint` — executa o `oxlint` (0 warnings)
- `npm test` — executa os testes unitários com `vitest`
- `npm run build` — typecheck cliente/servidor + build de produção

---

## Licença

Distribuído sob a **Licença MIT**. Consulte [LICENSE](LICENSE) para mais detalhes.
