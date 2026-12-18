// Academia, Fase 3: assistente "Montar meu treino". Regras do plano:
// divisão pelos dias, compostos primeiro, ~10 séries por músculo na semana, ~3 min por série,
// só o equipamento que você tem e faixas padrão por tipo de exercício. Sem React, para testar sozinho.

export const PERGUNTAS = {
  dias: [2, 3, 4, 5, 6],
  minutos: [30, 45, 60, 75, 90],
  objetivo: [
    ['hipertrofia', 'Ganhar músculo'],
    ['forca', 'Ganhar força'],
    ['condicionamento', 'Condicionamento geral']
  ],
  local: [
    ['academia', 'Academia completa'],
    ['halteres', 'Em casa ou só com halteres']
  ],
  experiencia: [
    ['iniciante', 'Menos de 6 meses'],
    ['intermediario', '6 meses a 2 anos'],
    ['avancado', 'Mais de 2 anos']
  ]
}

const DIVISOES = {
  2: ['full', 'full'],
  3: ['full', 'full', 'full'],
  4: ['superior', 'inferior', 'superior', 'inferior'],
  5: ['superior', 'inferior', 'empurrar', 'puxar', 'pernas'],
  6: ['empurrar', 'puxar', 'pernas', 'empurrar', 'puxar', 'pernas']
}
const NOMES = { full: 'Corpo inteiro', superior: 'Superior', inferior: 'Inferior', empurrar: 'Empurrar', puxar: 'Puxar', pernas: 'Pernas' }
// Dias da semana (0 = domingo) já espaçados
export const DIAS_PADRAO = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] }

// Vagas de cada tipo de dia, em ordem (compostos primeiro). p = prioridade (1 nunca sai por falta de tempo).
const VAGAS = {
  full: [
    { v: 'quad-c', p: 1, pesado: true },
    { v: 'peito-c', p: 1, pesado: true },
    { v: 'costas-h', p: 1, pesado: true },
    { v: 'post-c', p: 2 },
    { v: 'costas-v', p: 3 },
    { v: 'ombros-c', p: 3 },
    { v: 'biceps', p: 4 },
    { v: 'triceps', p: 4 },
    { v: 'panturrilha', p: 5 },
    { v: 'abdomen', p: 5 }
  ],
  superior: [
    { v: 'peito-c', p: 1, pesado: true },
    { v: 'costas-h', p: 1, pesado: true },
    { v: 'ombros-c', p: 2 },
    { v: 'costas-v', p: 2 },
    { v: 'peito-iso', p: 3 },
    { v: 'ombros-lat', p: 3 },
    { v: 'biceps', p: 4 },
    { v: 'triceps', p: 4 }
  ],
  inferior: [
    { v: 'quad-c', p: 1, pesado: true },
    { v: 'post-c', p: 1, pesado: true },
    { v: 'quad-c2', p: 2 },
    { v: 'post-iso', p: 3 },
    { v: 'gluteo', p: 4 },
    { v: 'panturrilha', p: 4 },
    { v: 'abdomen', p: 5 }
  ],
  empurrar: [
    { v: 'peito-c', p: 1, pesado: true },
    { v: 'ombros-c', p: 1 },
    { v: 'peito-c2', p: 2 },
    { v: 'ombros-lat', p: 3 },
    { v: 'triceps', p: 3 },
    { v: 'triceps2', p: 4 }
  ],
  puxar: [
    { v: 'costas-v', p: 1, pesado: true },
    { v: 'costas-h', p: 1 },
    { v: 'ombros-post', p: 3 },
    { v: 'biceps', p: 3 },
    { v: 'biceps2', p: 4 },
    { v: 'abdomen', p: 5 }
  ]
}
VAGAS.pernas = VAGAS.inferior

// Exercícios preferidos de cada vaga (o primeiro disponível no seu equipamento; dias repetidos variam)
const PREFERIDOS = {
  'peito-c': ['supino-reto-barra', 'supino-reto-halteres', 'supino-maquina', 'flexao'],
  'peito-c2': ['supino-inclinado-halteres', 'supino-inclinado-barra', 'supino-maquina', 'paralelas', 'flexao'],
  'peito-iso': ['crucifixo-maquina', 'crossover', 'crucifixo-halteres'],
  'costas-h': ['remada-baixa', 'remada-curvada-barra', 'remada-unilateral-halter', 'remada-maquina'],
  'costas-v': ['puxada-frente', 'barra-fixa', 'puxada-triangulo', 'barra-fixa-supinada'],
  'ombros-c': ['desenvolvimento-halteres', 'desenvolvimento-maquina', 'desenvolvimento-barra'],
  'ombros-lat': ['elevacao-lateral', 'elevacao-lateral-polia'],
  'ombros-post': ['face-pull', 'crucifixo-inverso-maquina', 'crucifixo-inverso'],
  'quad-c': ['agachamento-livre', 'leg-press', 'hack', 'agachamento-goblet', 'bulgaro'],
  'quad-c2': ['leg-press', 'bulgaro', 'hack', 'afundo', 'agachamento-goblet'],
  'post-c': ['stiff', 'terra-romeno-halteres', 'good-morning'],
  'post-iso': ['mesa-flexora', 'cadeira-flexora', 'flexora-em-pe', 'terra-romeno-halteres'],
  gluteo: ['elevacao-pelvica', 'gluteo-maquina', 'ponte-gluteo'],
  biceps: ['rosca-direta-barra', 'rosca-alternada', 'rosca-polia', 'rosca-martelo'],
  biceps2: ['rosca-martelo', 'rosca-inclinada', 'rosca-scott', 'rosca-concentrada'],
  triceps: ['triceps-corda', 'triceps-polia-barra', 'triceps-frances', 'mergulho-banco'],
  triceps2: ['triceps-testa', 'triceps-frances', 'supino-fechado', 'triceps-coice', 'mergulho-banco'],
  panturrilha: ['panturrilha-em-pe', 'panturrilha-leg-press', 'panturrilha-sentado'],
  abdomen: ['abdominal-polia', 'elevacao-pernas', 'abdominal-supra', 'prancha']
}

const EQUIPAMENTOS = { academia: null, halteres: ['Halteres', 'Peso do corpo'] }
const ALVO_SEMANAL = { iniciante: 8, intermediario: 10, avancado: 12 }

export function faixaPara(ex, objetivo, pesado) {
  if (objetivo === 'condicionamento') return { reps_min: 12, reps_max: 15, descanso_s: 60 }
  if (['Panturrilha', 'Abdômen'].includes(ex.musculo)) return { reps_min: 12, reps_max: 15, descanso_s: 60 }
  if (objetivo === 'forca') {
    if (pesado) return { reps_min: 4, reps_max: 6, descanso_s: 180 }
    if (ex.tipo === 'composto') return { reps_min: 6, reps_max: 10, descanso_s: 150 }
    return { reps_min: 8, reps_max: 12, descanso_s: 90 }
  }
  if (pesado && ex.equipamento !== 'Peso do corpo') return { reps_min: 6, reps_max: 10, descanso_s: 150 }
  if (ex.tipo === 'composto') return { reps_min: 8, reps_max: 12, descanso_s: 120 }
  return { reps_min: 8, reps_max: 12, descanso_s: 75 }
}

// Séries por músculo na semana: músculo principal conta 1, cada secundário conta meia série
export function seriesPorMusculo(dias, porId) {
  const total = {}
  for (const d of dias) {
    const vezes = Math.max(1, d.dias_semana?.length ?? 1)
    for (const e of d.exercicios) {
      const ex = porId[e.exercicio_id] ?? e.exercicio
      if (!ex) continue
      total[ex.musculo] = (total[ex.musculo] ?? 0) + e.series * vezes
      for (const m of ex.secundarios ?? []) total[m] = (total[m] ?? 0) + (e.series * vezes) / 2
    }
  }
  return total
}

// Alternativas para trocar um exercício: mesmo músculo, equipamento permitido
export function alternativas(exercicios, exercicioId, local = 'academia') {
  const atual = exercicios.find((e) => e.id === exercicioId)
  if (!atual) return []
  const permitidos = EQUIPAMENTOS[local]
  return exercicios
    .filter((e) => e.id !== exercicioId && e.musculo === atual.musculo && (!permitidos || permitidos.includes(e.equipamento)))
    .sort((a, b) => (a.tipo === atual.tipo ? 0 : 1) - (b.tipo === atual.tipo ? 0 : 1) || a.nome.localeCompare(b.nome))
}

/**
 * Monta o rascunho da rotina.
 * @param respostas { dias, minutos, objetivo, local, experiencia }
 * @param exercicios lista da biblioteca
 * @returns { nome, dias: [{ nome, dias_semana, exercicios: [{ exercicio_id, series, reps_min, reps_max, rir_alvo, descanso_s, metodo }] }] }
 */
export function montarRotina({ dias, minutos, objetivo, local, experiencia }, exercicios) {
  const porId = Object.fromEntries(exercicios.map((e) => [e.id, e]))
  const permitidos = EQUIPAMENTOS[local] ?? null
  const ok = (id) => porId[id] && (!permitidos || permitidos.includes(porId[id].equipamento))
  const tipos = DIVISOES[dias]
  const semana = DIAS_PADRAO[dias]
  const ocorrencia = {}
  const letras = {}

  // 1) Escolhe os exercícios de cada dia
  const rascunho = tipos.map((tipo, i) => {
    const k = (ocorrencia[tipo] = (ocorrencia[tipo] ?? -1) + 1)
    const usados = new Set()
    const vagas = []
    for (const vaga of VAGAS[tipo]) {
      const opcoes = PREFERIDOS[vaga.v].filter(ok).filter((id) => !usados.has(id))
      if (!opcoes.length) continue
      const id = opcoes[k % opcoes.length]
      usados.add(id)
      vagas.push({ ...vaga, exercicio_id: id, musculo: porId[id].musculo })
    }
    const repete = tipos.filter((t) => t === tipo).length > 1
    letras[tipo] = (letras[tipo] ?? 0) + 1
    const nome = repete ? `${NOMES[tipo]} ${'ABC'[letras[tipo] - 1]}` : NOMES[tipo]
    return { tipo, nome, dias_semana: [semana[i]], vagas }
  })

  // 2) Séries: alvo semanal por músculo dividido pelas vezes que ele aparece como principal
  const alvo = ALVO_SEMANAL[experiencia] ?? 10
  const aparicoes = {}
  for (const d of rascunho) for (const v of d.vagas) aparicoes[v.musculo] = (aparicoes[v.musculo] ?? 0) + 1
  for (const d of rascunho)
    for (const v of d.vagas) {
      const pequeno = ['Panturrilha', 'Abdômen', 'Bíceps', 'Tríceps'].includes(v.musculo) || v.v === 'ombros-lat' || v.v === 'ombros-post'
      const alvoMusculo = pequeno ? alvo - 2 : alvo
      v.series = Math.min(4, Math.max(2, Math.round(alvoMusculo / aparicoes[v.musculo])))
    }

  // 3) Tempo: cerca de 3 minutos por série (com o descanso)
  const limite = Math.max(6, Math.floor(minutos / 3))
  for (const d of rascunho) {
    const total = () => d.vagas.reduce((t, v) => t + v.series, 0)
    // primeiro tira séries das vagas menos importantes (mínimo 2), depois tira vagas
    for (let p = 5; p >= 1 && total() > limite; p--)
      for (const v of [...d.vagas].reverse()) {
        while (v.p >= p && v.series > 2 && total() > limite) v.series--
      }
    for (let p = 5; p >= 2 && total() > limite; p--) {
      for (let j = d.vagas.length - 1; j >= 0 && total() > limite; j--) if (d.vagas[j].p === p) d.vagas.splice(j, 1)
    }
  }

  // 4) Faixas, descanso e método
  const nomeObjetivo = Object.fromEntries(PERGUNTAS.objetivo)[objetivo]
  return {
    nome: `${nomeObjetivo} · ${dias}x por semana`,
    dias: rascunho.map((d) => ({
      nome: d.nome,
      dias_semana: d.dias_semana,
      exercicios: d.vagas.map((v) => {
        const ex = porId[v.exercicio_id]
        const faixa = faixaPara(ex, objetivo, v.pesado)
        // Iniciante: progressão linear nos compostos pesados (reps fixas), dupla no resto
        const linear = experiencia === 'iniciante' && v.pesado && ex.equipamento !== 'Peso do corpo' && objetivo !== 'condicionamento'
        return {
          exercicio_id: v.exercicio_id,
          series: v.series,
          ...(linear ? { reps_min: faixa.reps_min + 2, reps_max: faixa.reps_min + 2, descanso_s: faixa.descanso_s } : faixa),
          rir_alvo: 2,
          metodo: linear ? 'linear' : 'dupla'
        }
      })
    }))
  }
}
