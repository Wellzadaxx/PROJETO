// Regras de priorização: limite 1-3-5 e Matriz de Eisenhower.

// Quantas missões de cada rank cabem num dia (Emergências ficam fora).
export const LIMITES = { A: 1, B: 3, C: 5 }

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

// Conta quantas missões de cada rank já ocupam o dia (Emergências não contam).
// `ignorarId` serve para a edição: a própria missão não conta contra ela mesma.
export function usoDoDia(missoesDoDia, ignorarId = null) {
  const uso = { A: 0, B: 0, C: 0 }
  for (const m of missoesDoDia) {
    if (m.emergencia || m.id === ignorarId) continue
    uso[m.rank] += 1
  }
  return uso
}

export function cabeNoDia(rank, emergencia, uso) {
  return emergencia || uso[rank] < LIMITES[rank]
}

const PESO_RANK = { A: 0, B: 1, C: 2 }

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
