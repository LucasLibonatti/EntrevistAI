# **EntrevistAI — Documento de Estrutura e Planejamento do Projeto**

*"Perca o medo de entrevista treinando em um ambiente real."*

**Proposta de Valor:** Simulador imersivo de entrevistas de emprego estilo Google Meet com entrevistadores de IA dotados de personalidades reais (baseadas em 20 entrevistas de mercado), avatar com sincronia labial (lip-sync) e relatório pós-entrevista no estilo de análise de partidas do Chess.com.

---

# **1\. Fluxo Principal do Usuário (User Journey)**

* **Autenticação e Perfil:** O usuário cria a conta ou faz login na plataforma, mantendo seus dados salvos em nuvem via Supabase.  
* **Escolha do Entrevistador (Personalidade):** O usuário seleciona o perfil de recrutador/tech lead ideal para seu treino: **Calmo**, **Curioso**, **Desafiador** ou **Provocador**.  
* **Contexto da Vaga e Candidato:** O usuário informa o cargo e empresa desejados (ex: *Vaga Dev Júnior no iFood*), insere a descrição completa da vaga e faz o upload ou cola o texto de seu currículo.  
* **Sala de Chamada (Simulador Google Meet):** O usuário entra na conferência, ativa câmera e microfone, e interage ao vivo com o avatar do entrevistador, que responde via áudio, executa lip-sync e expressa gestos contextuais.  
* **Relatório Pós-Jogo (Estilo Chess.com):** Ao encerrar a sessão, o sistema processa a transcrição e classifica cada resposta (*Lance Brilhante*, *Excelente*, *Bom*, *Imprecisão* ou *Capivarada/Blunder*), fornecendo sugestões otimizadas de resposta para a vaga.

---

# **2\. Arquitetura e Stack Tecnológica**

| Camada | Tecnologia / Ferramenta | Finalidade e Detalhes |
| :---- | :---- | :---- |
| **Front-end** | React \+ Vite | Framework base para alta performance e suporte a TypeScript |
|  | Tailwind CSS \+ Framer Motion | Estilização responsiva e animações de interface fluidas |
|  | WebRTC / MediaDevices API | Captura nativa do fluxo de vídeo da webcam e áudio do microfone |
| **Back-end & Nuvem** | Supabase | Infraestrutura PostgreSQL, Supabase Auth e Storage para PDFs |
| **Inteligência Artificial** | Whisper (Groq / Hugging Face) | Speech-to-Text (STT) de ultra-baixa latência para transcrição |
|  | Llama 3 / Mixtral (via Groq API) | Motor conversacional para respostas em menos de 1 segundo |
|  | Hugging Face Inference API | Análise de sentimento e avaliação técnica detalhada pós-entrevista |
| **Voz & Sintetização** | Web Speech / ElevenLabs / Kokoro | Text-to-Speech (TTS) adaptado à personalidade do personagem |
| **Avatar & Lip-Sync** | Ready Player Me \+ TalkingHead.js | Renderização 3D (Three.js) com sincronização de fonemas |
|  | Rive / Lottie (Alternativa MVP) | Avatar 2D reativo à amplitude de áudio para desenvolvimento ágil |
| **Hospedagem & Deploy** | Vercel | Deploy contínuo da aplicação web front-end |
|  | Hugging Face Spaces | Hospedagem de microserviços e rotinas customizadas de IA |

---

# **3\. Arquitetura de Interface e UX (Telas)**

## **Tela 1: Landing Page & Login**

* Design moderno em Dark Mode com foco no valor principal: *"Destrave sua fala antes da entrevista real"*.  
* Autenticação simplificada via Google e GitHub com Supabase Auth.

## **Tela 2: Lobby de Preparação (Setup da Entrevista)**

* **Cards de Personalidade:** Seleção interativa apresentando avatar, nível de pressão e estilo de abordagem.  
* **Dados de Entrada:** Formulário para empresa/cargo, área para colar a descrição da vaga e upload do currículo.  
* **Check-in de Equipamentos:** Painel de teste de vídeo e barra de áudio em tempo real com o botão **"Participar agora"**.

## **Tela 3: Simulador Google Meet (A Entrevista)**

* **Visualização Dividida:** Grid de vídeo exibindo a câmera do candidato e o Avatar 3D/2D do entrevistador.  
* **Legendas em Tempo Real (CC):** Transcrição instantânea das falas do candidato e das respostas do entrevistador.  
* **Barra de Controle:** Controles de áudio/vídeo, indicador de tempo, pedido de dica rápida e encerramento da chamada.

## **Tela 4: Análise Pós-Jogo (Relatório Chess.com)**

* **Score de Precisão (%):** Índice numérico de 0 a 100% de aderência do desempenho à vaga.  
* **Métricas de Resposta:** Distribuição dos tipos de lance (*Brilhante*, *Bom*, *Imprecisão* e *Capivarada*).  
* **Timeline Comentada:** Histórico da entrevista com análises pontuais e a **"Melhor Jogada Sugerida"** com base no currículo.

---

# **4\. Perfis de Entrevistadores (Personagens)**

| Personagem | Perfil | Comportamento e Foco | Expressões e Gestos |
| :---- | :---- | :---- | :---- |
| **O Calmo** | RH / Tech Recruiter | Amigável; foco em *soft skills*, trajetória e fit cultural. Reformula perguntas em caso de travamento. | Sorrisos frequentes, acenos afirmativos e tom de fala pausado. |
| **O Curioso** | Tech Lead Investigativo | Analisa projetos do currículo e questiona a fundo as decisões técnicas e arquiteturais. | Mão no queixo, olhar fixo e sequência de perguntas encadeadas. |
| **O Desafiador** | Engenheiro Sênior | Cruzamento crítico entre exigências da vaga e lacunas encontradas no currículo. | Postura ereta, comunicação direta e sem rodeios. |
| **O Provocador** | Stress Test / Cético | Questiona escolhas técnicas para testar controle emocional, clareza e reação sob pressão. | Sobrancelha elevada, tom cético e interrupções estratégicas. |

---

# **5\. Estrutura do Banco de Dados (Supabase)**

```
+--------------------------------------------------------------------------------+
|                                 PROFILES                                       |
+-------------------+-------------------+----------------------------------------+
| Campo             | Tipo              | Descrição                              |
+-------------------+-------------------+----------------------------------------+
| id                | uuid (PK)         | Identificador único do usuário         |
| nome              | text              | Nome completo do usuário               |
| email             | text              | Endereço de e-mail                     |
| curriculo_padrao  | text              | Texto base do currículo salvo          |
| created_at        | timestamp         | Data de criação do perfil              |
+-------------------+-------------------+----------------------------------------+
```

```
+--------------------------------------------------------------------------------+
|                                INTERVIEWERS                                    |
+-------------------+-------------------+----------------------------------------+
| Campo             | Tipo              | Descrição                              |
+-------------------+-------------------+----------------------------------------+
| id                | uuid (PK)         | Identificador único do entrevistador   |
| nome              | text              | Nome do personagem                     |
| personalidade     | text              | Perfil (calmo, curioso, etc.)          |
| system_prompt     | text              | Diretrizes do modelo de linguagem      |
| avatar_url        | text              | Caminho para o modelo/asset do avatar  |
| voice_id          | text              | Identificador do perfil de voz (TTS)   |
+-------------------+-------------------+----------------------------------------+
```

```
+--------------------------------------------------------------------------------+
|                                 INTERVIEWS                                     |
+-------------------+-------------------+----------------------------------------+
| Campo             | Tipo              | Descrição                              |
+-------------------+-------------------+----------------------------------------+
| id                | uuid (PK)         | Identificador da sessão de entrevista  |
| user_id           | uuid (FK)         | Referência ao usuário                  |
| interviewer_id    | uuid (FK)         | Referência ao entrevistador            |
| empresa_vaga      | text              | Nome da empresa e cargo                |
| descricao_vaga    | text              | Descrição da oportunidade              |
| curriculo_usado   | text              | Conteúdo do currículo submetido        |
| status            | text              | Estado da sessão (em_andamento, etc.)  |
| score_precisao    | numeric           | Pontuação percentual final             |
| created_at        | timestamp         | Data e hora da realização              |
+-------------------+-------------------+----------------------------------------+
```

```
+--------------------------------------------------------------------------------+
|                               INTERVIEW_TURNS                                  |
+-------------------+-------------------+----------------------------------------+
| Campo             | Tipo              | Descrição                              |
+-------------------+-------------------+----------------------------------------+
| id                | uuid (PK)         | Identificador do turno de fala         |
| interview_id      | uuid (FK)         | Referência à entrevista                |
| ordem             | integer           | Sequência da interatividade            |
| pergunta_ia       | text              | Pergunta gerada pelo entrevistador     |
| resposta_usuario  | text              | Transcrição da fala do candidato       |
| classificacao_lance| text             | Categoria (brilhante, bom, blunder)    |
| feedback_ia       | text              | Análise crítica sobre a resposta       |
| resposta_ideal    | text              | Sugestão de melhor resposta técnica    |
+-------------------+-------------------+----------------------------------------+
```

---

# **6\. Cronograma de Execução (Kanban)**

## **Fase 1: Pesquisa e Engenharia de Prompts**

* Mapeamento e análise de 20 entrevistas reais de mercado para extração de padrões.  
* Construção dos System Prompts para as 4 personalidades de entrevistadores e para o modelo avaliador.

## **Fase 2: Estrutura Base e Autenticação**

* Configuração do repositório front-end (React \+ Vite \+ Tailwind CSS).  
* Provisionamento do projeto no Supabase (Autenticação e criação do esquema de tabelas).

## **Fase 3: Desenvolvimento das Interfaces Base**

* Construção da Landing Page, painel de autenticação e histórico de sessões.  
* Implementação do Lobby de Setup (seleção de personagem e formulários de contexto).  
* Interface do simulador de conferência com integração da API de mídia da webcam.

## **Fase 4: Integrador de Voz e LLM**

* Integração do pipeline de captura de áudio com Whisper via Groq API.  
* Conexão da API de LLM com os contextos (Prompt da Personalidade \+ Vaga \+ Currículo).  
* Implementação do retorno em áudio através da biblioteca de TTS.

## **Fase 5: Animação e Relatório Avaliativo**

* Integração do motor de sincronização labial (TalkingHead.js / Ready Player Me ou Rive).  
* Construção da interface do Relatório Pós-Jogo com timeline detalhada e indicadores de desempenho.

## **Fase 6: Testes, Otimização e Deploy**

* Publicação da aplicação principal na plataforma Vercel.  
* Implantação e validação dos microserviços no Hugging Face Spaces.

