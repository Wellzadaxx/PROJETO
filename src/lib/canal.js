// Avisa as outras janelas do app (outra aba, o widget do PC) que algo mudou,
// para elas recarregarem na hora em vez de esperar o próximo minuto.
const canal = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('diario-de-missoes') : null
const EVENTO_LOCAL = 'dm-mudanca'

export function avisarMudanca(tipo) {
  canal?.postMessage({ tipo, em: Date.now() })
}

// Avisa também as outras telas desta mesma janela (ex.: o Mural mudou uma missão e a tela Hoje precisa saber)
export function avisarTodos(tipo) {
  avisarMudanca(tipo)
  window.dispatchEvent(new CustomEvent(EVENTO_LOCAL, { detail: tipo }))
}

export function ouvirMudancas(fn) {
  const ouvinte = (evento) => fn(evento.data?.tipo)
  const local = (evento) => fn(evento.detail)
  canal?.addEventListener('message', ouvinte)
  window.addEventListener(EVENTO_LOCAL, local)
  return () => {
    canal?.removeEventListener('message', ouvinte)
    window.removeEventListener(EVENTO_LOCAL, local)
  }
}
