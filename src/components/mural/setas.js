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

function cotovelo(A, ladoA, B, ladoB) {
  const horizontalAB = Math.abs(B.x - A.x) >= Math.abs(B.y - A.y)
  const dA = ladoA ? DIRECAO[ladoA] : horizontalAB ? { x: Math.sign(B.x - A.x) || 1, y: 0 } : { x: 0, y: Math.sign(B.y - A.y) || 1 }
  const dB = ladoB ? DIRECAO[ladoB] : { x: -dA.x, y: -dA.y }
  const A1 = { x: A.x + dA.x * SAIDA, y: A.y + dA.y * SAIDA }
  const B1 = { x: B.x + dB.x * SAIDA, y: B.y + dB.y * SAIDA }
  const saiHorizontal = dA.x !== 0
  const chegaHorizontal = dB.x !== 0
  let meio
  if (saiHorizontal !== chegaHorizontal) {
    // uma dobra só (formato de L)
    meio = saiHorizontal ? [{ x: B1.x, y: A1.y }] : [{ x: A1.x, y: B1.y }]
  } else if (saiHorizontal) {
    const mx = (A1.x + B1.x) / 2
    meio = [{ x: mx, y: A1.y }, { x: mx, y: B1.y }]
  } else {
    const my = (A1.y + B1.y) / 2
    meio = [{ x: A1.x, y: my }, { x: B1.x, y: my }]
  }
  return semRepetidos([A, A1, ...meio, B1, B])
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
  const ladoA = retDe ? ladoVoltadoPara(retDe, refPara) : null
  const ladoB = retPara ? ladoVoltadoPara(retPara, refDe) : null
  const A = retDe ? pontoDoLado(retDe, ladoA) : soltoDe
  const B = retPara ? pontoDoLado(retPara, ladoB) : soltoPara
  const pontos = dados.estilo === 'cotovelo' ? cotovelo(A, ladoA, B, ladoB) : [A, B]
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
    meio: meioDoCaminho(pontos),
    caixa: { x: x0, y: y0, largura: Math.max(1, x1 - x0), altura: Math.max(1, y1 - y0) },
    d: pontos.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  }
}
