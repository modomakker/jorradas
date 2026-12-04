# Jorradas

App da galera: botão de emergência para chamar todo mundo pra jogar, agenda de rolês com confirmação, mini games com sala por código e notícias do Fortnite. É um site estático, feito para o GitHub Pages.

## 1. Publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `jorradas`) e envie todos os arquivos desta pasta, menos a pasta `.claude`.
2. No repositório: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, pasta `/ (root)`.
3. Em um ou dois minutos o site abre em `https://SEU-USUARIO.github.io/jorradas/`.
4. No celular, abra o link e use **Adicionar à tela inicial** para ele virar um app.

## 2. Notificações (cada pessoa faz uma vez)

O aviso com o app fechado chega pelo **ntfy**, um serviço gratuito de notificações.

1. Instale o app **ntfy** (Play Store ou App Store).
2. Toque em **+** e assine o tópico que aparece em **Ajustes** dentro do Jorradas (é o `ntfyTopic` de `js/config.js`).
3. Não silencie o ntfy. No Android dá para escolher um som só para ele nas configurações de notificação do app.

O botão vermelho envia o mesmo aviso 3 vezes, com 2,5 s de intervalo. Com o Jorradas aberto, toca também a sirene própria do app e aparece o alerta na tela.

**Abrir o Discord pelo botão:** cole o convite do servidor ou o link de um canal em `discordUrl`, no `js/config.js`. Com ele preenchido, o botão envia os avisos e abre o Discord na hora; o 2º e o 3º aviso chegam 10 s e 20 s depois.

Qualquer pessoa que saiba o nome do tópico consegue enviar avisos. Como o repositório é público, troque o `ntfyTopic` por outro nome difícil de adivinhar se começarem a chegar avisos estranhos.

## 3. Agenda compartilhada (opcional)

Sem configurar nada, a agenda fica salva só no aparelho de quem criou o evento. Para todos verem os mesmos eventos:

1. Crie um projeto gratuito em <https://console.firebase.google.com>.
2. Em **Build → Firestore Database**, crie o banco e use estas regras:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /events/{id} { allow read, write: if true; }
     }
   }
   ```
   Com essa regra, qualquer pessoa com o link do site pode criar e apagar eventos.
3. Em **Configurações do projeto → Seus apps → Web**, registre um app e copie o `firebaseConfig`.
4. Cole em `js/config.js`, no lugar de `firebase: null`:
   ```js
   firebase: { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." }
   ```

## Mini games

- **Rebate** e **Jogo da velha**: contra CPU / no mesmo aparelho, ou online. Para jogar online, um cria a sala e passa o código de 4 letras, o outro entra com o código.
- **Cobrinha**: solo.

As salas ligam os dois aparelhos diretamente (WebRTC). Em algumas redes muito restritas a conexão pode não fechar.

## Testar no computador

```
node .claude/serve.js
```

Depois abra <http://localhost:8765>.
