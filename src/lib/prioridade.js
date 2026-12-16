import { cargaDe } from './estimativa.js'
// Regras de priorização: limite do dia por rank e Matriz de Eisenhower.

// Quantas missões de cada rank cabem num dia (Emergências e Diárias ficam fora).
// S = esforço extremo (só uma por dia).
export const LIMITES = { S: 1, A: 3, B: 6, C: 10 }
export const TEXTO_LIMITES = 'S 1 · A 3 · B 6 · C 10'

// As Missões Diárias têm um limite próprio por dia da semana, separado do limite por rank.
export const LIMITE_DIARIAS = 3

export const QUADRANTES = {
  fazer: { nome: 'Fazer agora', dica: 'Importante e urgente', ordem: 0 },
  agendar: { nome: 'Agendar', dica: 'Importante, sem pressa', ordem: 1 },
  delegar: { nome: 'Delegar', dica: 'Urgente, pouco importante', ordem: 2 },
  opcional: { nome: 'Opcional', dica: 'Nem urgente nem importante · se sobrar tempo', ordem: 3 }
}

export function quadrante(m) {
  if (m.importante && m.urgente) return 'fazer'
  if (m.importante) return 'agendar'
  if (m.urgente) return 'delegar'
  return 'opcional'
}

// Conta quantas missões de cada rank já ocupam o dia (Emergências e Diárias não contam).
// `ignorarId` serve para a edição: a própria missão não conta contra ela mesma.
export function usoDoDia(missoesDoDia, ignorarId = null) {
  const uso = { S: 0, A: 0, B: 0, C: 0 }
  for (const m of missoesDoDia) {
    if (m.emergencia || m.recorrencia_id || m.id === ignorarId) continue
    uso[m.rank] += 1
  }
  // Minutos planejados no dia (todas as missões, inclusive Diárias e emergências). Não é enumerável
  // para não aparecer como "rank" nos laços sobre o uso.
  Object.defineProperty(uso, 'min', { value: cargaDe(missoesDoDia, ignorarId), enumerable: false })
  return uso
}

export function cabeNoDia(rank, emergencia, uso) {
  return emergencia || uso[rank] < LIMITES[rank]
}

const PESO_RANK = { S: -1, A: 0, B: 1, C: 2 }

// Ordem sugerida: quadrante (Fazer agora primeiro), depois rank (A, B, C),
// depois quem foi criada antes.
export function ordemSugerida(missoes) {
  return [...missoes].sort(
    (a, b) =>
      QUADRANTES[quadrante(a)].ordem - QUADRANTES[quadrante(b)].ordem ||
      PESO_RANK[a.rank] - PESO_RANK[b.rank] ||
      new Date(a.criada_em) - new Date(b.criada_em)
  )
}

// Quantas Diárias ativas caem em cada dia da semana (0 = domingo).
export function diariasPorDia(recorrencias, ignorarId = null) {
  const conta = [0, 0, 0, 0, 0, 0, 0]
  for (const r of recorrencias) {
    if (!r.ativa || r.id === ignorarId) continue
    for (const d of r.dias_semana) conta[d] += 1
  }
  return conta
}

// Dias da semana escolhidos que já estão com o limite de Diárias cheio.
export function diasSemVagaDeDiaria(recorrencias, dias, ignorarId = null) {
  const conta = diariasPorDia(recorrencias, ignorarId)
  return dias.filter((d) => conta[d] >= LIMITE_DIARIAS)
}

// Ordem do Quadro: prazo mais perto primeiro (sem prazo no fim), depois rank e criação.
export function ordemDoQuadro(missoes) {
  return [...missoes].sort(
    (a, b) =>
      (a.prazo ?? '9999-12-31').localeCompare(b.prazo ?? '9999-12-31') ||
      PESO_RANK[a.rank] - PESO_RANK[b.rank] ||
      new Date(a.criada_em) - new Date(b.criada_em)
  )
}
