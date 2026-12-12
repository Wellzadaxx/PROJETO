// Recursos do programa de Windows (Tauri). No navegador, nada disso roda.
export const emTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export const modoWidget =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('modo') === 'widget'

export const TAMANHOS_WIDGET = {
  compacto: { largura: 340, altura: 150 },
  expandido: { largura: 380, altura: 600 }
}

async function api() {
  return import('@tauri-apps/api/window')
}

export async function redimensionarWidget(nivel) {
  if (!emTauri) return
  const { getCurrentWindow, LogicalSize } = await api()
  const { largura, altura } = TAMANHOS_WIDGET[nivel]
  const janela = getCurrentWindow()
  // Cresce para cima, mantendo o rodapé no mesmo lugar da tela
  const [posicao, tamanho, escala] = await Promise.all([janela.outerPosition(), janela.outerSize(), janela.scaleFactor()])
  const alturaAtual = tamanho.height / escala
  await janela.setSize(new LogicalSize(largura, altura))
  const { LogicalPosition } = await api()
  await janela.setPosition(new LogicalPosition(posicao.x / escala, posicao.y / escala + alturaAtual - altura))
}

export async function arrastarJanela() {
  if (!emTauri) return
  const { getCurrentWindow } = await api()
  await getCurrentWindow().startDragging()
}

export async function esconderWidget() {
  if (!emTauri) return
  const { getCurrentWindow } = await api()
  await getCurrentWindow().hide()
}

async function mostrarJanela(rotulo) {
  const { Window } = await api()
  const janela = await Window.getByLabel(rotulo)
  if (!janela) return
  await janela.show()
  await janela.unminimize()
  await janela.setFocus()
}

export const abrirAppPrincipal = () => (emTauri ? mostrarJanela('principal') : Promise.resolve())
export const mostrarWidget = () => (emTauri ? mostrarJanela('widget') : Promise.resolve())
