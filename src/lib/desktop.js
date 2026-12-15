// Recursos do programa de Windows (Tauri). No navegador, nada disso roda.
export const emTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

export const modoWidget =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('modo') === 'widget'

// Janela de anotar rápido (Ctrl+Shift+Espaço no programa de Windows)
export const modoCaptura =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('modo') === 'captura'

export const TAMANHOS_WIDGET = {
  icone: { largura: 64, altura: 64 },
  compacto: { largura: 340, altura: 150 },
  expandido: { largura: 380, altura: 600 }
}

async function api() {
  return import('@tauri-apps/api/window')
}

// Lugar do ícone antes de abrir o painel, para ele voltar ao mesmo ponto ao recolher
let lugarDoIcone = null
let ultimoLugarDoPainel = null

// Muda o tamanho da janela abrindo para o lado de dentro da tela: no canto inferior
// direito o painel cresce para cima e para a esquerda; no superior esquerdo, para baixo
// e para a direita. Nenhuma parte sai da tela.
export async function redimensionarWidget(nivel) {
  if (!emTauri) return
  const { getCurrentWindow, currentMonitor, LogicalSize, LogicalPosition } = await api()
  const { largura, altura } = TAMANHOS_WIDGET[nivel]
  const janela = getCurrentWindow()
  const [posicao, tamanho, escala, monitor] = await Promise.all([
    janela.outerPosition(),
    janela.outerSize(),
    janela.scaleFactor(),
    currentMonitor().catch(() => null)
  ])
  const atual = { x: posicao.x / escala, y: posicao.y / escala, l: tamanho.width / escala, a: tamanho.height / escala }
  const eraIcone = Math.round(atual.l) <= TAMANHOS_WIDGET.icone.largura + 2

  const area = monitor?.workArea ?? (monitor ? { position: monitor.position, size: monitor.size } : null)
  const tela = area
    ? { x: area.position.x / escala, y: area.position.y / escala, l: area.size.width / escala, a: area.size.height / escala }
    : null

  // De que lado da tela a janela está (pelo centro dela)
  const naDireita = tela ? atual.x + atual.l / 2 > tela.x + tela.l / 2 : true
  const embaixo = tela ? atual.y + atual.a / 2 > tela.y + tela.a / 2 : true
  let x = naDireita ? atual.x + atual.l - largura : atual.x
  let y = embaixo ? atual.y + atual.a - altura : atual.y

  if (nivel === 'icone' && lugarDoIcone && ultimoLugarDoPainel &&
      Math.abs(ultimoLugarDoPainel.x - atual.x) < 2 && Math.abs(ultimoLugarDoPainel.y - atual.y) < 2) {
    // O painel não foi arrastado: o ícone volta exatamente para onde estava
    x = lugarDoIcone.x
    y = lugarDoIcone.y
  }

  if (tela) {
    x = Math.min(Math.max(x, tela.x), tela.x + tela.l - largura)
    y = Math.min(Math.max(y, tela.y), tela.y + tela.a - altura)
  }

  if (eraIcone && nivel !== 'icone') lugarDoIcone = { x: atual.x, y: atual.y }
  ultimoLugarDoPainel = nivel === 'icone' ? null : { x, y }

  await janela.setSize(new LogicalSize(largura, altura))
  await janela.setPosition(new LogicalPosition(x, y))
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
