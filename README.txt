ARENA GG — Projeto Integrador v3 FULL STACK
============================================

Agora o projeto usa as tecnologias que realmente agregam valor ao site:

FRONT-END
---------
- HTML5: estrutura semântica das páginas.
- CSS3: identidade visual, responsividade, cards, animações e layout.
- JavaScript: formulários, busca instantânea, toasts, carregamento de dados e comunicação com a API.

BACK-END
--------
- Node.js: execução do servidor.
- Express: rotas e API REST.

BANCO DE DADOS
--------------
- SQLite: banco local de desenvolvimento em data/arena.db.
- PostgreSQL: banco recomendado para hospedagem; DATABASE_URL ativa esse driver automaticamente.
- better-sqlite3 e pg: integração com os bancos local e hospedado.
- As tabelas, índices e dados iniciais são criados automaticamente.
- Índices aceleram as consultas, chaves estrangeiras protegem os relacionamentos e WAL melhora o acesso concorrente.
- ARENA_DB_PATH permite escolher outro caminho para o arquivo SQLite.
- A inicialização atualiza bancos SQLite antigos sem apagar inscrições ou mensagens.

PÁGINAS
-------
index.html
 eventos.html
valorant.html
cs2.html
lol.html
fortnite.html
inscricao-valorant.html
inscricao-cs2.html
inscricao-lol.html
inscricao-fortnite.html
jogos.html
times.html
contato.html
dashboard.html

API
---
GET  /api/stats
GET  /health
GET  /api/events
GET  /api/events/:slug
GET  /api/teams
GET  /api/matches
POST /api/registrations
POST /api/contact
POST /api/teams
GET  /api/admin/registrations
GET  /api/admin/messages

Os endpoints administrativos aceitam limit (1–500) e offset para paginação.
As inscrições validam os dados, o estado do campeonato e o limite de jogadores.
POST /api/teams cadastra equipes e impede nomes repetidos no mesmo jogo.
Localmente, os dados ficam no SQLite após reiniciar o servidor. Em produção, use PostgreSQL com DATABASE_URL.

COMO EXECUTAR
-------------
1. Instale Node.js 20 ou superior.
2. Abra o terminal dentro desta pasta.
3. Execute:
   npm install
4. Depois:
   npm start
5. Abra:
   http://localhost:3000
6. O painel demonstrativo fica em:
   http://localhost:3000/dashboard.html
7. Execute os testes automatizados:
   npm test

MODO DESENVOLVIMENTO
---------------------
npm run dev

HOSPEDAGEM GRATUITA (RENDER + NEON)
-----------------------------------
O Render Free não mantém arquivos locais: um SQLite hospedado pode ser apagado ao reiniciar, dormir ou receber um deploy. O PostgreSQL Free do Render expira após 30 dias. Para este projeto, use Render Free para a aplicação e Neon Free para PostgreSQL; os planos gratuitos têm limites de uso e não oferecem garantia de disponibilidade.

1. Envie o código a um repositório Git privado. Não envie data/arena.db, credenciais ou arquivos .env; o .gitignore já exclui esses arquivos.
2. Crie um projeto PostgreSQL no Neon e copie a URL de conexão pooled. Trate essa URL como senha.
3. Pare o servidor local. No PowerShell, solicite a URL sem exibi-la, execute a migração e remova a variável ao terminar:

   $secureUrl = Read-Host "URL pooled do Neon" -AsSecureString
   $urlPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureUrl)
   try {
     $env:DATABASE_URL = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($urlPointer)
     npm run migrate:postgres
   } finally {
     Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
     [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($urlPointer)
     Remove-Variable secureUrl, urlPointer
   }

   O banco de destino precisa estar vazio; se já houver registros, a migração é cancelada e não apaga dados do destino. O script copia as tabelas e preserva os IDs. Não cole a URL no código, Git ou conversa.
4. No Render, crie um Blueprint a partir do repositório. render.yaml define o serviço Node, o comando npm ci, a checagem /health e solicita DATABASE_URL, ARENA_ADMIN_USER e ARENA_ADMIN_PASSWORD como variáveis privadas.
5. Insira a mesma URL do Neon e crie um usuário e uma senha administrativa fortes no painel do Render. Não coloque esses valores no código ou no Git.
6. Após o deploy, valide /health, as páginas, eventos, equipes, inscrição, contato e o dashboard /dashboard.html (que pedirá autenticação HTTP Basic).
7. Teste novamente após um novo deploy e confirme que os registros continuam no painel. O Render Free pode levar cerca de um minuto para iniciar após ficar ocioso.

O comando de migração é de uso único e exige um destino vazio. Não publique nem compartilhe a cópia local do banco; ela pode conter dados pessoais. O projeto não executa a migração automaticamente no deploy.

SEGURANÇA
---------
O dashboard e os endpoints /api/admin exigem ARENA_ADMIN_USER e ARENA_ADMIN_PASSWORD em produção. O acesso usa HTTP Basic e deve ser usado somente por HTTPS (fornecido pelo Render). O arquivo data/arena.db e os arquivos do servidor não são servidos como arquivos estáticos. Proteja também contra abuso e monitore os limites dos planos gratuitos.
