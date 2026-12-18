// Academia, Fase 3: a regra que sugere peso e repetições do próximo treino de cada exercício.
// Arquivo sem React nem Supabase, para dar para testar a regra sozinha (scripts/teste_progressao.mjs).

// Saltos padrão de peso por equipamento (kg). O usuário pode mudar por equipamento e por exercício.
export const SALTOS_PADRAO = { Barra: 2, Halteres: 2, Máquina: 5, Polia: 5, 'Peso do corpo': 0, Kettlebell: 4, Elástico: 0 }
export const OPCOES_SALTO = [0, 0.5, 1, 1.25, 2, 2.5, 4, 5, 7.5, 10]

export const METODOS = [
  { id: 'dupla', nome: 'Dupla', descricao: 'Ganha reps dentro da faixa; no topo, sobe o peso.' },
  { id: 'linear', nome: 'Linear', descricao: 'Reps fixas; sobe 1 salto a cada treino completo.' },
  { id: 'rir', nome: 'Por RIR', descricao: 'Ajusta o peso para terminar no RIR alvo.' }
]

const r2 = (n) => Math.round(n * 100) / 100
const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
const fmt = (n) => String(r2(n)).replace('.', ',')

// Salto do exercício: o do exercício (preferência) > o do equipamento (preferência) > o padrão da biblioteca
export function saltoDe(ex, prefsAcademia, prefExercicio) {
  if (prefExercicio?.salto_kg != null) return Number(prefExercicio.salto_kg)
  const doEquip = prefsAcademia?.saltos?.[ex?.equipamento]
  if (doEquip != null) return Number(doEquip)
  if (ex?.salto_kg != null) return Number(ex.salto_kg)
  return SALTOS_PADRAO[ex?.equipamento] ?? 2
}

// Peso que a academia realmente tem: se o sugerido foi marcado como "Não tenho esse peso", usa o que você digitou
export function pesoDisponivel(peso, trocas) {
  const t = trocas?.[String(r2(peso))]
  return t != null ? { peso: Number(t), trocado: true } : { peso: r2(peso), trocado: false }
}

// Peso principal e reps de uma sessão (séries de trabalho)
function resumir(sessao) {
  const series = (sessao?.series ?? []).filter((s) => num(s.reps) > 0 || num(s.peso) > 0)
  if (!series.length) return null
  const peso = Math.max(...series.map((s) => num(s.peso)))
  return { peso, reps: series.map((s) => num(s.reps)), rir: series.map((s) => (s.rir == null || s.rir === '' ? null : Number(s.rir))), series }
}

// Houve avanço de uma sessão para a seguinte?
function avancou(nova, antiga) {
  if (!nova || !antiga) return true
  if (nova.peso > antiga.peso) return true
  if (nova.peso < antiga.peso) return false
  const soma = (s) => s.reps.reduce((t, r) => t + r, 0)
  return soma(nova) > soma(antiga)
}

// Treinos seguidos (mais recentes) sem avanço
export function treinosSemAvanco(sessoes) {
  const rs = (sessoes ?? []).map(resumir).filter(Boolean)
  let n = 0
  for (let i = 0; i + 1 < rs.length; i++) {
    if (avancou(rs[i], rs[i + 1])) break
    n++
  }
  return n
}

const ajustarTamanho = (lista, n) => Array.from({ length: n }, (_, i) => lista[i] ?? lista.at(-1))

// Reduz ~10% em saltos inteiros (no mínimo 1 salto)
function reduzir(peso, salto) {
  if (!salto) return peso
  const k = Math.max(1, Math.round((peso * 0.1) / salto))
  return Math.max(0, r2(peso - k * salto))
}

/**
 * Sugestão do próximo treino de um exercício.
 * @param sessoes últimas sessões concluídas fora do deload, da mais recente para a mais antiga: [{ series: [{ peso, reps, rir }] }]
 * @param item { series, reps_min, reps_max, rir_alvo, metodo }
 * @param opcoes { salto, trocas, deload }
 * @returns { peso, reps[], tipo, motivo, estagnado, semAvanco } ou null na primeira vez
 */
export function sugerir(sessoes, item, { salto = 2, trocas = {}, deload = false } = {}) {
  const ult = resumir(sessoes?.[0])
  if (!ult) return null
  const n = Math.max(1, item.series)
  const min = item.reps_min
  const max = item.reps_max
  const metodo = item.metodo ?? 'dupla'
  const semAvanco = treinosSemAvanco(sessoes)
  const estagnado = semAvanco >= 3
  const fechar = (peso, reps, tipo, motivo) => {
    const d = pesoDisponivel(peso, trocas)
    const extra = d.trocado ? ` Sua academia não tem ${fmt(peso)} kg: usando ${fmt(d.peso)} kg.` : ''
    return { peso: d.peso, reps: reps.map((r) => Math.max(1, Math.round(r))), tipo, motivo: motivo + extra, estagnado, semAvanco }
  }

  if (deload) {
    const series = Math.ceil(n / 2)
    return fechar(ult.peso, ajustarTamanho(ult.reps, series), 'deload', `Semana de deload: ${series} ${series === 1 ? 'série' : 'séries'} com a mesma carga.`)
  }

  const repsUlt = ajustarTamanho(ult.reps, n)
  const completo = ult.reps.length >= n

  // Regra 4: abaixo da base da faixa em 2 treinos seguidos com o mesmo peso → peso cai ~10%
  const ant = resumir(sessoes?.[1])
  const abaixo = (s) => s.reps.some((r) => r < min)
  if (salto > 0 && ant && ant.peso === ult.peso && abaixo(ult) && abaixo(ant)) {
    const novo = reduzir(ult.peso, salto)
    return fechar(novo, Array(n).fill(min), 'reduzir', `Abaixo de ${min} reps em 2 treinos seguidos: o peso cai cerca de 10% para você reconstruir.`)
  }

  if (metodo === 'linear') {
    if (completo && ult.reps.every((r) => r >= min) && salto > 0)
      return fechar(ult.peso + salto, Array(n).fill(min), 'subir', `Todas as séries com ${min} reps: sobe 1 salto (+${fmt(salto)} kg).`)
    return fechar(ult.peso, Array(n).fill(min), 'manter', `Mesmo peso até fazer as ${n} séries de ${min} reps.`)
  }

  if (metodo === 'rir') {
    const comRir = ult.series.filter((s) => s.rir != null && s.rir !== '' && num(s.reps) > 0)
    if (comRir.length) {
      const alvoReps = Math.round((min + max) / 2)
      const alvoRir = item.rir_alvo ?? 2
      // Repetições que daria até a falha = reps feitas + RIR anotado
      const capacidade = Math.max(...comRir.map((s) => num(s.peso) * (1 + (num(s.reps) + Number(s.rir)) / 30)))
      const ideal = capacidade / (1 + (alvoReps + alvoRir) / 30)
      let peso = ult.peso
      if (salto > 0) peso = Math.max(0, r2(ult.peso + Math.floor((ideal - ult.peso) / salto + 1e-9) * salto))
      const tipo = peso > ult.peso ? 'subir' : peso < ult.peso ? 'reduzir' : 'manter'
      return fechar(peso, Array(n).fill(alvoReps), tipo, `Pelo RIR anotado, ${fmt(peso)} kg × ${alvoReps} deve terminar perto de RIR ${alvoRir}.`)
    }
    // sem RIR anotado: segue a dupla
  }

  // Progressão dupla
  const saltoGrande = salto > 0 && ult.peso > 0 && salto / ult.peso > 0.1 + 1e-9
  const todasNoTopo = completo && repsUlt.every((r) => r >= max)
  if (todasNoTopo) {
    if (salto === 0) return fechar(ult.peso, Array(n).fill(max), 'topo', `No topo da faixa (${max}) e sem salto de peso: use uma variação mais difícil ou adicione carga.`)
    const menor = Math.min(...repsUlt)
    if (saltoGrande && menor < max + 3) {
      const alvo = Math.min(max + 3, menor + 1)
      return fechar(
        ult.peso,
        repsUlt.map((r) => Math.min(max + 3, Math.max(r, alvo))),
        'reps',
        `O próximo salto (+${fmt(salto)} kg) passa de 10% da carga: antes de subir, até ${max + 3} reps.`
      )
    }
    return fechar(ult.peso + salto, Array(n).fill(min), 'subir', `Todas as séries no topo: sobe 1 salto (+${fmt(salto)} kg) e as reps voltam para ${min}.`)
  }
  const reps = repsUlt.map((r) => (r >= max ? max : r + 1))
  const base = `mesmo peso e +1 rep nas séries que ainda não chegaram a ${max}.`
  return fechar(ult.peso, reps, 'reps', metodo === 'rir' ? `Sem RIR anotado, segue a progressão dupla: ${base}` : `M${base.slice(1)}`)
}

// Séries de aquecimento sugeridas para uma carga de trabalho (50% × 10 e 75% × 5, arredondadas ao salto)
export function aquecimento(peso, salto) {
  if (!(peso > 0)) return []
  const arred = (p) => (salto > 0 ? Math.max(0, r2(Math.round(p / salto) * salto)) : r2(p))
  const lista = [
    { peso: arred(peso * 0.5), reps: 10 },
    { peso: arred(peso * 0.75), reps: 5 }
  ]
  return lista.filter((s, i) => s.peso > 0 && s.peso < peso && (i === 0 || s.peso !== lista[i - 1].peso))
}

export const textoSugestao = (s) => {
  if (!s) return null
  const iguais = s.reps.every((r) => r === s.reps[0])
  return `${fmt(s.peso)} kg × ${iguais && s.reps.length > 3 ? `${s.reps.length} × ${s.reps[0]}` : s.reps.join(', ')}`
}
