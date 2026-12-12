// Avisa as outras janelas do app (outra aba, o widget do PC) que algo mudou,
// para elas recarregarem na hora em vez de esperar o próximo minuto.
const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('diario-de-missoes') : null

export function avisarMudanca(tipo) {
  canal?.postMessage({ tipo, em: Date.now() })
}

export function ouvirMudancas(fn) {
  if (!canal) return () => {}
  const ouvinte = (evento) => fn(evento.data?.tipo)
  canal.addEventListener('message', ouvinte)
  return () => canal.removeEventListener('message', ouvinte)
}
