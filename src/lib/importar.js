// Fase 5: transformar uma lista colada (ou ditada) em missões
import { interpretarCaptura } from './caixa.js'
import { amanhaISO, diaDaSemana, hojeISO, somarDias } from './tempo.js'

const DIAS_SEMANA = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 }
const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Próxima data com esse dia da semana (hoje não conta)
export function proximoDiaDaSemana(dow, hoje = hojeISO()) {
  const diff = (dow - diaDaSemana(hoje) + 7) % 7 || 7
  return somarDias(hoje, diff)
}

// Estimativa -> rank sugerido
export function rankPelaEstimativa(min) {
  if (!min) return null
  if (min <= 30) return 'C'
  if (min <= 90) return 'B'
  if (min <= 240) return 'A'
  return 'S'
}

// Marcadores de lista: "-", "•", "*", "☐", "[ ]", "1.", "a)", "→"
const MARCADOR = /^(?:[-–—•*·▪◦●○■□☐☑✓✔➔→>]+|\[[ xX✓]?\]|\(?\d{1,3}[.)]|[a-zA-Z][.)](?=\s))\s*/u

// Uma linha: tira marcadores, lê @nome, #grupo, !hoje/!amanhã, duração e palavras no fim
export function interpretarLinha(linhaBruta, hoje = hojeISO()) {
  let texto = linhaBruta.trim()
  let antes
  do {
    antes = texto
    texto = texto.replace(MARCADOR, '').trim()
  } while (texto !== antes)

  let estimativa_min = null
  texto = texto.replace(/[(\[]?\s*\b(\d+(?:[.,]\d+)?)\s*(h|hs|hr|hrs|hora|horas|min|mins|minuto|minutos)\b\s*[)\]]?/iu, (_, n, u) => {
    const v = Number(n.replace(',', '.'))
    estimativa_min = Math.round(/^h/i.test(u) ? v * 60 : v)
    return ' '
  })
  if (estimativa_min !== null && (estimativa_min < 1 || estimativa_min > 1440)) estimativa_min = null

  // Palavras soltas no fim: "... amanhã", "... sexta", "... urgente", "... rápida"
  let dia = null
  let urgente = false
  let rapida = false
  for (;;) {
    const m = texto.match(/[\s,;–—-]+([\p{L}!][\p{L}-]*)\s*[.!]*$/u)
    if (!m) break
    const p = semAcento(m[1].replace(/^!/, ''))
    if (p === 'hoje') dia = hoje
    else if (p === 'amanha') dia = somarDias(hoje, 1)
    else if (p.replace(/-feira$/, '') in DIAS_SEMANA) dia = proximoDiaDaSemana(DIAS_SEMANA[p.replace(/-feira$/, '')], hoje)
    else if (p === 'urgente') urgente = true
    else if (p === 'rapida' || p === 'rapido') rapida = true
    else break
    texto = texto.slice(0, m.index)
  }

  const cap = interpretarCaptura(texto)
  if (cap.dia === 'hoje') dia = hoje
  if (cap.dia === 'amanha') dia = amanhaISO()
  const rank = rapida ? 'C' : rankPelaEstimativa(estimativa_min)
  return { titulo: cap.titulo.replace(/[\s.;,:]+$/, ''), pedido_por: cap.pedido_por, grupo: cap.grupo, dia, urgente, estimativa_min, rank }
}

const indentacao = (linha) => {
  const m = linha.match(/^[\t ]*/)[0]
  return m.replace(/\t/g, '    ').length
}

// Lista inteira -> itens. Linha que termina com ":" vira o grupo das de baixo.
// Linha seguida de linhas mais recuadas (ou que começa com "→"/">" e tem itens abaixo) vira missão com passos.
export function interpretarLista(texto, hoje = hojeISO()) {
  const linhas = (texto ?? '').replace(/\r/g, '').split('\n').filter((l) => l.trim().length > 0)
  const itens = []
  let grupoAtual = null
  let pai = null // { item, recuo }
  for (let i = 0; i < linhas.length; i++) {
    const bruta = linhas[i]
    const recuo = indentacao(bruta)
    const limpa = bruta.trim()
    const ehSeta = /^[➔→>]/u.test(limpa)

    // Título de grupo: "Atendimento:" (curto, termina com dois-pontos)
    const semMarcador = limpa.replace(MARCADOR, '').trim()
    if (/:\s*$/.test(semMarcador) && semMarcador.length <= 60 && !ehSeta) {
      grupoAtual = semMarcador.replace(/:\s*$/, '').replace(/\s*\(.*\)\s*$/, '').trim().slice(0, 40) || null
      pai = null
      continue
    }

    // Dentro de um pai (mais recuado que ele): vira passo
    if (pai && recuo > pai.recuo) {
      const passo = interpretarLinha(limpa, hoje).titulo
      if (passo) pai.item.passos.push(passo.slice(0, 200))
      continue
    }
    pai = null

    const it = interpretarLinha(limpa, hoje)
    if (!it.titulo || it.titulo.length < 2) continue
    const item = {
      id: crypto.randomUUID(),
      ...it,
      titulo: it.titulo.slice(0, 200),
      grupo: it.grupo ?? grupoAtual,
      passos: [],
      incluir: true
    }
    itens.push(item)

    // Próxima linha mais recuada: esta vira missão com passos
    const prox = linhas[i + 1]
    if (prox && indentacao(prox) > recuo) pai = { item, recuo }
  }
  return itens
}
