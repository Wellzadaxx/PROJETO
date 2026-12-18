// Regras do sistema RPG: níveis, ranks, títulos, atributos e sequência.

export const ATRIBUTOS = [
  { nome: 'Inteligência', contexto: 'Faculdade' },
  { nome: 'Disciplina', contexto: 'Trabalho' },
  { nome: 'Ofício', contexto: 'Freelance' },
  { nome: 'Espírito', contexto: 'Pessoal' },
  { nome: 'Vigor', contexto: 'Academia' }
]

export const TITULOS = [
  { nivel: 1, nome: 'Andarilho' },
  { nivel: 5, nome: 'Escudeiro' },
  { nivel: 10, nome: 'Cavaleiro' },
  { nivel: 15, nome: 'Guardião' },
  { nivel: 20, nome: 'Lorde' },
  { nivel: 25, nome: 'Comandante' },
  { nivel: 30, nome: 'Paladino' },
  { nivel: 35, nome: 'Campeão' },
  { nivel: 40, nome: 'Lenda' },
  { nivel: 45, nome: 'Mítico' },
  { nivel: 50, nome: 'Soberano' }
]

// Passar do nível N para o N+1 custa `base × N` XP (personagem: 100; atributo: 50).
export function nivelPorXp(xpTotal, base = 100) {
  let nivel = 1
  let restante = Math.max(0, xpTotal)
  while (restante >= base * nivel) {
    restante -= base * nivel
    nivel += 1
  }
  return { nivel, xpNoNivel: restante, xpParaProximo: base * nivel }
}

export function rankDoPersonagem(nivel) {
  if (nivel >= 50) return 'S'
  if (nivel >= 40) return 'A'
  if (nivel >= 30) return 'B'
  if (nivel >= 20) return 'C'
  if (nivel >= 10) return 'D'
  return 'E'
}

export function tituloDoNivel(nivel) {
  return [...TITULOS].reverse().find((t) => nivel >= t.nivel).nome
}

export function proximoTitulo(nivel) {
  return TITULOS.find((t) => t.nivel > nivel) ?? null
}

// ---- Sequência (estilo Duolingo) ----
// Conta os dias seguidos com pelo menos 1 missão concluída.
// Cada semana (segunda a domingo) tem 1 escudo: cobre 1 dia sem missão
// sem quebrar a sequência (o dia coberto não soma, só mantém).
// Hoje ainda está em aberto: não ter concluído nada hoje não quebra nada.

function somarDias(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// Segunda-feira da semana de uma data
function semanaDe(iso) {
  const d = new Date(`${iso}T12:00:00Z`)
  const deslocamento = (d.getUTCDay() + 6) % 7 // segunda = 0
  return somarDias(iso, -deslocamento)
}

export function calcularSequencia(diasComMissao, hoje) {
  const feitos = new Set(diasComMissao)
  const resultado = { atual: 0, recorde: 0, escudoDaSemanaUsado: false, dias: new Map() }
  if (feitos.size === 0) return { ...resultado, calendario: calendario(resultado.dias, hoje) }

  const primeiro = [...feitos].sort()[0]
  const escudosUsados = new Set()
  let atual = 0
  let recorde = 0
  let d = primeiro
  while (d <= hoje) {
    if (feitos.has(d)) {
      atual += 1
      resultado.dias.set(d, 'feito')
      recorde = Math.max(recorde, atual)
      d = somarDias(d, 1)
      continue
    }
    if (d === hoje) break // hoje ainda não acabou
    // Junta o "buraco" de dias sem missão (sem contar hoje)
    const buraco = []
    while (d < hoje && !feitos.has(d)) {
      buraco.push(d)
      d = somarDias(d, 1)
    }
    // Só usa escudo se ele salva a sequência: cada dia do buraco precisa
    // do escudo da sua semana, ainda não usado (2 dias na mesma semana = não dá)
    const semanas = buraco.map(semanaDe)
    const cobre =
      atual > 0 && new Set(semanas).size === semanas.length && semanas.every((s) => !escudosUsados.has(s))
    if (cobre) {
      semanas.forEach((s) => escudosUsados.add(s))
      buraco.forEach((b) => resultado.dias.set(b, 'escudo'))
    } else {
      atual = 0
    }
  }
  return {
    atual,
    recorde,
    escudoDaSemanaUsado: escudosUsados.has(semanaDe(hoje)),
    feitoHoje: feitos.has(hoje),
    calendario: calendario(resultado.dias, hoje)
  }
}

// Últimos 14 dias, terminando hoje
function calendario(dias, hoje) {
  return Array.from({ length: 14 }, (_, i) => {
    const data = somarDias(hoje, i - 13)
    return { data, tipo: dias.get(data) ?? 'vazio', hoje: data === hoje }
  })
}
