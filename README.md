# Painel Ambiental de Moamba

App dos Clubes Ambientais do Distrito de Moamba (Painel, Registo de actividades,
Jogo dos 5 Ecopontos, Quiz Ambiental e Dicas).

## Como publicar no Vercel

Existem dois caminhos. Escolha o que for mais fácil para si.

### Caminho A — Sem instalar nada (recomendado)

1. Crie uma conta gratuita em https://github.com (se ainda não tiver).
2. Crie um novo repositório (botão verde "New").
3. Nessa página do repositório, clique em "uploading an existing file" e
   arraste TODOS os ficheiros e pastas desta pasta (`moamba-app`) para lá.
   Confirme o "Commit changes".
4. Crie uma conta gratuita em https://vercel.com (pode entrar com a conta
   do GitHub, é mais rápido).
5. No painel do Vercel, clique em "Add New..." → "Project".
6. Escolha o repositório que acabou de criar e clique em "Import".
7. O Vercel deteta automaticamente que é um projecto Vite/React. Não precisa
   de mudar nada. Clique em "Deploy".
8. Ao fim de cerca de 1 minuto, recebe um link do tipo
   `https://painel-ambiental-moamba.vercel.app` — esse é o endereço público
   da app.

### Caminho B — Se já tiver o Node.js instalado no computador

1. Abra um terminal dentro desta pasta (`moamba-app`).
2. Corra:
   ```
   npm install
   npx vercel
   ```
3. Siga as perguntas no ecrã (pede para iniciar sessão no Vercel — abre o
   browser automaticamente). Aceite as opções por omissão.
4. No fim, o terminal mostra o link público da app.
5. Sempre que quiser publicar uma actualização, corra `npx vercel --prod`
   novamente dentro da pasta.

## Importante sobre os dados do Painel/Registar

Esta app foi construída originalmente para correr dentro do Claude, onde os
registos de árvores/pessoas/contentores são partilhados automaticamente entre
todas as escolas.

Fora do Claude (ou seja, depois de publicada no Vercel), a app continua a
funcionar, mas os dados do Painel e do Registar passam a ficar guardados
apenas no navegador de cada pessoa (localStorage) — não são partilhados
entre escolas diferentes. A app avisa disto com uma faixa laranja no topo.

O Jogo dos 5 Ecopontos, o Quiz Ambiental e as Dicas funcionam sempre
normalmente, com ou sem essa partilha.

Se mais tarde quiser que o Painel volte a ser verdadeiramente partilhado
entre todas as escolas (agora fora do Claude), é preciso ligar uma base de
dados real, por exemplo o Supabase (gratuito para este volume de dados).
Avise que ajudo a fazer essa ligação.
