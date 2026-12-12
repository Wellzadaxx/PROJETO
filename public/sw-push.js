// Recebe as notificações push e abre o app ao tocar nelas.
// (Carregado pelo service worker gerado pelo vite-plugin-pwa.)
self.addEventListener('push', (evento) => {
  let dados = {}
  try {
    dados = evento.data ? evento.data.json() : {}
  } catch {
    dados = { corpo: evento.data ? evento.data.text() : '' }
  }
  evento.waitUntil(
    self.registration.showNotification(dados.titulo || 'Diário de Missões', {
      body: dados.corpo || '',
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      tag: dados.tag || undefined,
      lang: 'pt-BR',
      data: { url: dados.url || './' }
    })
  )
})

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close()
  const destino = new URL(evento.notification.data?.url || './', self.registration.scope).href
  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((janelas) => {
      for (const janela of janelas) {
        if (janela.url.startsWith(self.registration.scope) && 'focus' in janela) return janela.focus()
      }
      return self.clients.openWindow(destino)
    })
  )
})
