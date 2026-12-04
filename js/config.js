// Configuração do app Jorradas.
window.JORRADAS_CONFIG = {
  // Tópico do ntfy usado para as notificações. Todos do grupo assinam ESTE nome
  // no app ntfy. Quem souber o nome consegue enviar avisos, então troque se vazar.
  ntfyServer: "https://ntfy.sh",
  ntfyTopic: "jorradas-k7x2p9qv4m",

  // Link do Discord aberto ao apertar o botão vermelho. Cole o convite do servidor
  // (https://discord.gg/...) ou o link de um canal (https://discord.com/channels/...).
  // Vazio = o botão só envia os avisos.
  discordUrl: "",

  // Agenda compartilhada (opcional). Enquanto for null, a agenda fica salva só
  // neste aparelho. Para sincronizar entre todos, cole aqui o firebaseConfig do
  // seu projeto Firebase (veja o README).
  firebase: null
};
