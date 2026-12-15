// Geometria das setas do Mural: as pontas presas a um elemento saem do lado voltado
// para a outra ponta, então a seta se ajusta sozinha quando os elementos se movem.

const DIRECAO = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, w: { x: -1, y: 0 } }
const SAIDA = 24 // quanto a seta em cotovelo anda reto antes de dobrar

export const centro = (r) => ({ x: r.x + r.largura / 2, y: r.y + r.altura / 2 })

export function pontoDoLado(r, lado) {
  const c = centro(r)
  if (lado === 'n') return { x: c.x, y: r.y }
  if (lado === 's') return { x: c.x, y: r.y + r.altura }
  if (lado === 'e') return { x: r.x + r.largura, y: c.y }
  return { x: r.x, y: c.y }
}

// Lado do retângulo que está de frente para um ponto
export function ladoVoltadoPara(r, alvo) {
  const c = centro(r)
  const dx = (alvo.x - c.x) / Math.max(1, r.largura)
  const dy = (alvo.y - c.y) / Math.max(1, r.altura)
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'e' : 'w'
  return dy > 0 ? 's' : 'n'
}

function semRepetidos(pontos) {
  const saida = []
  for (const p of pontos) {
    const ultimo = saida.at(-1)
    if (ultimo && Math.abs(ultimo.x - p.x) < 0.5 && Math.abs(ultimo.y - p.y) < 0.5) continue
    // tira o ponto do meio de três pontos na mesma reta
    const penultimo = saida.at(-2)
    if (penultimo && ultimo && ((penultimo.x === ultimo.x && ultimo.x === p.x) || (penultimo.y === ultimo.y && ultimo.y === p.y))) saida.pop()
    saida.push(p)
  }
  return saida
}

// desvio: o trecho do meio arrastado. { eixo: 'x', valor } põe um trecho vertical em
// x = meio + valor; { eixo: 'y', valor } põe um trecho horizontal em y = meio + valor.
// Assim a linha pode ser empurrada para o lado ou dar a volta por cima/por baixo.
function cotovelo(A, ladoA, B, ladoB, desvio = null) {
  const horizontalAB = Math.abs(B.x - A.x) >= Math.abs(B.y - A.y)
  const dA = ladoA ? DIRECAO[ladoA] : horizontalAB ? { x: Math.sign(B.x - A.x) || 1, y: 0 } : { x: 0, y: Math.sign(B.y - A.y) || 1 }
  const dB = ladoB ? DIRECAO[ladoB] : { x: -dA.x, y: -dA.y }
  const A1 = { x: A.x + dA.x * SAIDA, y: A.y + dA.y * SAIDA }
  const B1 = { x: B.x + dB.x * SAIDA, y: B.y + dB.y * SAIDA }
  const M = { x: (A1.x + B1.x) / 2, y: (A1.y + B1.y) / 2 }
  // compatível com o formato antigo (só um número)
  const d = typeof desvio === 'number' ? (desvio ? { eixo: dA.x !== 0 ? 'x' : 'y', valor: desvio } : null) : desvio

  if (d?.eixo === 'x') {
    const x = M.x + d.valor
    return { pontos: semRepetidos([A, A1, { x, y: A1.y }, { x, y: B1.y }, B1, B]), alca: { x, y: M.y }, M }
  }
  if (d?.eixo === 'y') {
    const y = M.y + d.valor
    return { pontos: semRepetidos([A, A1, { x: A1.x, y }, { x: B1.x, y }, B1, B]), alca: { x: M.x, y }, M }
  }

  const saiHorizontal = dA.x !== 0
  const chegaHorizontal = dB.x !== 0
  let meio
  if (saiHorizontal !== chegaHorizontal) {
    // uma dobra só (formato de L)
    meio = saiHorizontal ? [{ x: B1.x, y: A1.y }] : [{ x: A1.x, y: B1.y }]
  } else if (saiHorizontal) {
    meio = [{ x: M.x, y: A1.y }, { x: M.x, y: B1.y }]
  } else {
    meio = [{ x: A1.x, y: M.y }, { x: B1.x, y: M.y }]
  }
  const pontos = semRepetidos([A, A1, ...meio, B1, B])
  return { pontos, alca: meio.length === 1 ? meio[0] : { x: (meio[0].x + meio[1].x) / 2, y: (meio[0].y + meio[1].y) / 2 }, M }
}

// Lado onde soltar uma ponta prende a seta: perto de uma borda, aquele lado fica fixo;
// no meio do elemento, o lado continua automático (null)
export function ladoPeloPonto(r, p) {
  const fx = (p.x - r.x) / Math.max(1, r.largura)
  const fy = (p.y - r.y) / Math.max(1, r.altura)
  const distancias = { w: fx, e: 1 - fx, n: fy, s: 1 - fy }
  const [lado, d] = Object.entries(distancias).sort((a, b) => a[1] - b[1])[0]
  return d < 0.3 ? lado : null
}

// Ponto no meio do caminho (pelo comprimento), onde fica o rótulo
function meioDoCaminho(pontos) {
  const trechos = []
  let total = 0
  for (let i = 1; i < pontos.length; i++) {
    const t = Math.hypot(pontos[i].x - pontos[i - 1].x, pontos[i].y - pontos[i - 1].y)
    trechos.push(t)
    total += t
  }
  let falta = total / 2
  for (let i = 1; i < pontos.length; i++) {
    const t = trechos[i - 1]
    if (falta <= t && t > 0) {
      const f = falta / t
      return { x: pontos[i - 1].x + (pontos[i].x - pontos[i - 1].x) * f, y: pontos[i - 1].y + (pontos[i].y - pontos[i - 1].y) * f }
    }
    falta -= t
  }
  return pontos[0]
}

// retDe / retPara: retângulo do elemento ligado (ou null se a ponta está solta)
export function geometriaSeta(dados, retDe, retPara) {
  const soltoDe = dados.pontoDe ?? { x: 0, y: 0 }
  const soltoPara = dados.pontoPara ?? { x: 0, y: 0 }
  const refDe = retDe ? centro(retDe) : soltoDe
  const refPara = retPara ? centro(retPara) : soltoPara
  const ladoA = retDe ? (dados.de?.lado ?? ladoVoltadoPara(retDe, refPara)) : null
  const ladoB = retPara ? (dados.para?.lado ?? ladoVoltadoPara(retPara, refDe)) : null
  const A = retDe ? pontoDoLado(retDe, ladoA) : soltoDe
  const B = retPara ? pontoDoLado(retPara, ladoB) : soltoPara
  let pontos
  let d
  let alca
  let base = null
  let meioRotulo = null
  if (dados.estilo === 'cotovelo') {
    const c = cotovelo(A, ladoA, B, ladoB, dados.desvio ?? null)
    pontos = c.pontos
    alca = c.alca
    base = c.M
  } else {
    // Reta, ou curva que passa pelo ponto arrastado (curva = deslocamento a partir do meio)
    const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }
    const curva = dados.curva
    if (curva && (curva.dx || curva.dy)) {
      const P = { x: M.x + curva.dx, y: M.y + curva.dy }
      const C = { x: 2 * P.x - M.x, y: 2 * P.y - M.y }
      pontos = [A, C, B]
      d = `M${A.x.toFixed(1)} ${A.y.toFixed(1)} Q${C.x.toFixed(1)} ${C.y.toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}`
      alca = P
      meioRotulo = P
    } else {
      pontos = [A, B]
      alca = M
    }
    base = M
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of pontos) {
    x0 = Math.min(x0, p.x)
    y0 = Math.min(y0, p.y)
    x1 = Math.max(x1, p.x)
    y1 = Math.max(y1, p.y)
  }
  return {
    pontos,
    A,
    B,
    meio: meioRotulo ?? meioDoCaminho(pontos),
    caixa: { x: x0, y: y0, largura: Math.max(1, x1 - x0), altura: Math.max(1, y1 - y0) },
    d: d ?? pontos.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '),
    // Alça do meio: arrastar curva a seta (reta) ou move o trecho do meio (cotovelo)
    alca,
    // ponto de referência para guardar a curva (reta) ou o desvio (cotovelo) como deslocamento
    base
  }
}
