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

// Lugar exato do ícone (em pixels da tela) antes de abrir o painel, para ele voltar
// ao mesmo ponto ao recolher. Guardado em pixels físicos para não acumular
// arredondamentos de escala (125%, 150%...), que faziam o ícone "andar" a cada abrir/fechar.
let lugarDoIcone = null
let painelArrastado = false
let nivelAtual = 'icone'

// Muda o tamanho da janela abrindo para o lado de dentro da tela: no canto inferior
// direito o painel cresce para cima e para a esquerda; no superior esquerdo, para baixo
// e para a direita. Nenhuma parte sai da tela.
export async function redimensionarWidget(nivel) {
  if (!emTauri) return
  const { getCurrentWindow, currentMonitor, PhysicalSize, PhysicalPosition } = await api()
  const janela = getCurrentWindow()
  const [posicao, externo, internoLido, escala, monitor] = await Promise.all([
    janela.outerPosition(),
    janela.outerSize(),
    janela.innerSize().catch(() => null), // se não puder ler, considera sem borda
    janela.scaleFactor(),
    currentMonitor().catch(() => null)
  ])
  const interno = internoLido ?? externo
  // Tudo em pixels físicos (inteiros)
  const largura = Math.round(TAMANHOS_WIDGET[nivel].largura * escala)
  const altura = Math.round(TAMANHOS_WIDGET[nivel].altura * escala)
  // Borda invisível que o Windows pode somar em volta da janela (sombra)
  const bordaL = Math.max(0, externo.width - interno.width)
  const bordaA = Math.max(0, externo.height - interno.height)
  const atual = { x: posicao.x, y: posicao.y, l: externo.width, a: externo.height }
  const novoL = largura + bordaL
  const novoA = altura + bordaA
  const eraIcone = nivelAtual === 'icone' || interno.width <= Math.round((TAMANHOS_WIDGET.icone.largura + 2) * escala)

  const area = monitor?.workArea ?? (monitor ? { position: monitor.position, size: monitor.size } : null)
  const tela = area ? { x: area.position.x, y: area.position.y, l: area.size.width, a: area.size.height } : null

  let x
  let y
  if (nivel === 'icone' && lugarDoIcone && !painelArrastado) {
    // O painel não foi arrastado: o ícone volta exatamente para onde estava
    x = lugarDoIcone.x
    y = lugarDoIcone.y
  } else {
    // De que lado da tela a janela está (pelo centro dela)
    const naDireita = tela ? atual.x + atual.l / 2 > tela.x + tela.l / 2 : true
    const embaixo = tela ? atual.y + atual.a / 2 > tela.y + tela.a / 2 : true
    x = naDireita ? atual.x + atual.l - novoL : atual.x
    y = embaixo ? atual.y + atual.a - novoA : atual.y
  }

  if (tela) {
    x = Math.min(Math.max(x, tela.x), tela.x + tela.l - novoL)
    y = Math.min(Math.max(y, tela.y), tela.y + tela.a - novoA)
  }

  if (eraIcone && nivel !== 'icone') {
    lugarDoIcone = { x: atual.x, y: atual.y }
    painelArrastado = false
  }
  if (nivel === 'icone') painelArrastado = false
  nivelAtual = nivel

  await janela.setSize(new PhysicalSize(largura, altura))
  await janela.setPosition(new PhysicalPosition(Math.round(x), Math.round(y)))
}

export async function arrastarJanela() {
  if (!emTauri) return
  const { getCurrentWindow } = await api()
  // Arrastar o painel aberto muda o lugar de onde o ícone vai reaparecer
  if (nivelAtual !== 'icone') painelArrastado = true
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
