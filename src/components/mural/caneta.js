// Desenho livre do Mural: o traço é simplificado (menos pontos, mesmo formato)
// e desenhado com curvas suaves.

function distanciaAoSegmento(p, a, b) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const tamanho = dx * dx + dy * dy
  if (tamanho === 0) return Math.hypot(p[0] - a[0], p[1] - a[1])
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / tamanho))
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))
}

// Ramer–Douglas–Peucker: tira pontos que quase não mudam o desenho
export function simplificar(pontos, tolerancia = 0.8) {
  if (pontos.length < 3) return pontos
  let maior = 0
  let indice = 0
  for (let i = 1; i < pontos.length - 1; i++) {
    const d = distanciaAoSegmento(pontos[i], pontos[0], pontos.at(-1))
    if (d > maior) {
      maior = d
      indice = i
    }
  }
  if (maior <= tolerancia) return [pontos[0], pontos.at(-1)]
  const esquerda = simplificar(pontos.slice(0, indice + 1), tolerancia)
  const direita = simplificar(pontos.slice(indice), tolerancia)
  return [...esquerda.slice(0, -1), ...direita]
}

// Caminho SVG com curvas passando pelos pontos médios (traço macio)
export function caminhoSuave(pontos) {
  if (pontos.length === 0) return ''
  const f = (n) => Math.round(n * 10) / 10
  if (pontos.length === 1) return `M${f(pontos[0][0])} ${f(pontos[0][1])}l0.1 0`
  let d = `M${f(pontos[0][0])} ${f(pontos[0][1])}`
  for (let i = 1; i < pontos.length - 1; i++) {
    const mx = (pontos[i][0] + pontos[i + 1][0]) / 2
    const my = (pontos[i][1] + pontos[i + 1][1]) / 2
    d += ` Q${f(pontos[i][0])} ${f(pontos[i][1])} ${f(mx)} ${f(my)}`
  }
  const u = pontos.at(-1)
  return `${d} L${f(u[0])} ${f(u[1])}`
}

// Transforma o traço (em coordenadas do mural) num elemento: caixa + pontos relativos
export function tracoParaElemento(pontosMundo, espessura) {
  // Tolerância cresce até o desenho caber no limite de tamanho do banco
  let tol = 0.6
  let pts = simplificar(pontosMundo, tol)
  while (pts.length > 700) {
    tol *= 1.6
    pts = simplificar(pontosMundo, tol)
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x)
    y0 = Math.min(y0, y)
    x1 = Math.max(x1, x)
    y1 = Math.max(y1, y)
  }
  const folga = espessura / 2 + 2
  const caixa = { x: x0 - folga, y: y0 - folga, largura: Math.max(4, x1 - x0 + folga * 2), altura: Math.max(4, y1 - y0 + folga * 2) }
  const relativos = pts.map(([x, y]) => [Math.round((x - caixa.x) * 10) / 10, Math.round((y - caixa.y) * 10) / 10])
  return { caixa, pontos: relativos }
}
