# EntrevistAI

> *"Perca o medo de entrevista treinando em um ambiente real."*

Simulador imersivo de entrevistas técnicas e comportamentais inspirado no **Google Meet**, com 4 personalidades de entrevistador baseadas em **20 entrevistas reais em português**, avatar com sincronia labial e **Relatório Pós-Jogo estilo Chess.com** (*Lance Brilhante* a *Capivarada*) ancorado no currículo real do candidato.

---

## Stack Tecnológica (Padrão OmniLearn)

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Framer Motion, Lucide Icons
- **Backend Serverless:** **Hono** em entrypoint único na Vercel (`api/index.ts` + `server/`)
- **Banco de Dados & Autenticação:** **Neon PostgreSQL Serverless** (`db/schema.sql`) + **Better Auth** (E-mail/Senha + Google/GitHub OAuth)
- **IA & Voz (estritamente no servidor):** Groq API (`llama-3.3-70b-versatile` + `whisper-large-v3-turbo`), suporte opcional a Hugging Face / ElevenLabs / Web Speech TTS
- **Qualidade & Deploy:** Vitest, Oxlint, GitHub Actions CI (`.github/workflows/ci.yml`), `qa-check.ps1` e Vercel (`vercel.json` com CSP/HSTS)

---

## Segurança & Privacidade (LGPD)

- **Zero chaves no frontend:** todas as credenciais (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `GROQ_API_KEY`, OAuth secrets) rodam exclusivamente no backend serverless Hono. Nunca utilize prefixo `VITE_*` para chaves sensíveis.
- **Minimização de dados:** currículos são armazenados apenas como texto extraído (`profiles.curriculo_padrao`), sem persistir arquivos PDF brutos.
- **Headers endurecidos:** `vercel.json` aplica `CSP`, `HSTS`, `X-Frame-Options: DENY` e `Permissions-Policy` liberando câmera e microfone apenas para a própria origem (`camera=(self), microphone=(self)`).

---

## Como rodar localmente

1. **Instale as dependências:**
   ```bash
   npm install
   ```
2. **Configure as variáveis de ambiente:**
   Copie `.env.example` para `.env` e preencha `DATABASE_URL`, `BETTER_AUTH_SECRET` e `GROQ_API_KEY`.
3. **Provisione o banco no Neon:**
   Execute o script único e idempotente [db/schema.sql](db/schema.sql) no SQL Editor do Neon.
4. **Inicie frontend + API Hono:**
   ```bash
   npm run dev
   ```
   - Web (Vite): `http://localhost:5173`
   - API (Hono): `http://localhost:3001/api/health`

---

## Scripts disponíveis

- `npm run dev` — inicia Vite + API Hono em paralelo
- `npm run lint` — executa o `oxlint` (0 warnings)
- `npm test` — executa os testes unitários com `vitest`
- `npm run build` — typecheck cliente/servidor + build de produção

---

## Licença

Distribuído sob a **Licença MIT**. Consulte [LICENSE](LICENSE) para mais informações.
