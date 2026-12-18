import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache } from './offline.js'
import { aquecimento, saltoDe, sugerir } from './progressao.js'
import { hojeISO, somarDias } from './tempo.js'

// Academia, Fase 2: rotina (montada à mão) e registro do treino.
// A rotina é editada com internet; o treino em andamento fica guardado no aparelho e cada série
// vai para o banco pela fila do modo offline, então dá para treinar sem sinal na academia.

const CHAVE_SESSAO = 'dm-treino-atual-v1'
const SELECAO_ROTINA =
  'id, nome, ativa, inicio_ciclo, deload_inicio, deload_adiado_ate, dias:rotina_dias(id, nome, ordem, dias_semana, exercicios:rotina_exercicios(id, exercicio_id, ordem, series, reps_min, reps_max, rir_alvo, descanso_s, nota, metodo, exercicio:exercicios(nome, musculo, secundarios, equipamento, tipo, salto_kg)))'

function ordenar(rotina) {
  if (!rotina) return null
  const dias = [...(rotina.dias ?? [])].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome))
  for (const d of dias) d.exercicios = [...(d.exercicios ?? [])].sort((a, b) => a.ordem - b.ordem)
  return { ...rotina, dias }
}

// Faixas e descanso padrão de um exercício novo na rotina (como no plano)
export function padraoDoExercicio(ex) {
  if (['Panturrilha', 'Abdômen'].includes(ex.musculo)) return { reps_min: 12, reps_max: 15, descanso_s: 60 }
  if (ex.tipo === 'composto' && ['Barra', 'Máquina'].includes(ex.equipamento) && ['Quadríceps', 'Peito', 'Costas', 'Posteriores'].includes(ex.musculo))
    return { reps_min: 6, reps_max: 10, descanso_s: 150 }
  if (ex.tipo === 'composto') return { reps_min: 8, reps_max: 12, descanso_s: 120 }
  return { reps_min: 8, reps_max: 12, descanso_s: 75 }
}

// Guardado com nome próprio: "rotina" é a chave do Acampamento (missões diárias) e as duas se misturavam
const CACHE_ROTINA = 'rotina-treino'
const rotinaGuardada = () => {
  const r = lerCache(CACHE_ROTINA, undefined)
  if (r === undefined) return undefined
  return r && Array.isArray(r.dias) ? r : null
}

export function useRotina() {
  const [rotina, setRotina] = useState(() => rotinaGuardada() ?? null)
  const [carregando, setCarregando] = useState(() => rotinaGuardada() === undefined)
  const [erro, setErro] = useState(null)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('rotinas').select(SELECAO_ROTINA).eq('ativa', true).maybeSingle()
    setCarregando(false)
    if (error) {
      setErro(error.message)
      return
    }
    const r = ordenar(data)
    setErro(null)
    setRotina(r)
    gravarCache(CACHE_ROTINA, r)
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  const exigir = (r) => {
    if (r.error) throw new Error(r.error.message)
    return r.data
  }

  const acoes = {
    criarRotina: async (nome) => {
      exigir(await supabase.from('rotinas').insert({ nome: nome.trim() || 'Minha rotina' }))
      await carregar()
    },
    renomearRotina: async (nome) => {
      if (!nome.trim() || nome.trim() === rotina.nome) return
      exigir(await supabase.from('rotinas').update({ nome: nome.trim() }).eq('id', rotina.id))
      await carregar()
    },
    criarDia: async (nome, dias_semana = []) => {
      const ordem = (rotina.dias.at(-1)?.ordem ?? -1) + 1
      exigir(await supabase.from('rotina_dias').insert({ rotina_id: rotina.id, nome, dias_semana, ordem }))
      await carregar()
    },
    atualizarDia: async (id, campos) => {
      exigir(await supabase.from('rotina_dias').update(campos).eq('id', id))
      await carregar()
    },
    apagarDia: async (id) => {
      exigir(await supabase.from('rotina_dias').delete().eq('id', id))
      await carregar()
    },
    moverDia: async (id, delta) => {
      const lista = [...rotina.dias]
      const i = lista.findIndex((d) => d.id === id)
      const j = i + delta
      if (j < 0 || j >= lista.length) return
      ;[lista[i], lista[j]] = [lista[j], lista[i]]
      await Promise.all(lista.map((d, k) => (d.ordem === k ? null : supabase.from('rotina_dias').update({ ordem: k }).eq('id', d.id))))
      await carregar()
    },
    adicionarExercicio: async (diaId, ex) => {
      const dia = rotina.dias.find((d) => d.id === diaId)
      const ordem = (dia?.exercicios.at(-1)?.ordem ?? -1) + 1
      exigir(await supabase.from('rotina_exercicios').insert({ dia_id: diaId, exercicio_id: ex.id, ordem, series: 3, rir_alvo: 2, ...padraoDoExercicio(ex) }))
      await carregar()
    },
    atualizarExercicio: async (id, campos) => {
      exigir(await supabase.from('rotina_exercicios').update(campos).eq('id', id))
      await carregar()
    },
    removerExercicio: async (id) => {
      exigir(await supabase.from('rotina_exercicios').delete().eq('id', id))
      await carregar()
    },
    trocarExercicio: async (id, ex) => {
      exigir(await supabase.from('rotina_exercicios').update({ exercicio_id: ex.id }).eq('id', id))
      await carregar()
    },
    // Rotina inteira de uma vez (assistente); a rotina ativa anterior fica guardada, desativada
    criarRotinaCompleta: async (rascunho) => {
      exigir(await supabase.rpc('criar_rotina_completa', { p: rascunho }))
      await carregar()
    },
    aceitarDeload: async () => {
      exigir(await supabase.from('rotinas').update({ deload_inicio: hojeISO(), deload_adiado_ate: null }).eq('id', rotina.id))
      await carregar()
    },
    adiarDeload: async () => {
      exigir(await supabase.from('rotinas').update({ deload_adiado_ate: somarDias(hojeISO(), 7) }).eq('id', rotina.id))
      await carregar()
    },
    encerrarDeload: async () => {
      exigir(await supabase.from('rotinas').update({ deload_inicio: somarDias(hojeISO(), -7) }).eq('id', rotina.id))
      await carregar()
    },
    moverExercicio: async (diaId, id, delta) => {
      const lista = [...rotina.dias.find((d) => d.id === diaId).exercicios]
      const i = lista.findIndex((e) => e.id === id)
      const j = i + delta
      if (j < 0 || j >= lista.length) return
      ;[lista[i], lista[j]] = [lista[j], lista[i]]
      await Promise.all(lista.map((e, k) => (e.ordem === k ? null : supabase.from('rotina_exercicios').update({ ordem: k }).eq('id', e.id))))
      await carregar()
    }
  }

  return { rotina, carregando, erro, carregar, acoes }
}

// Últimos treinos feitos (para a lista e para conferência)
export function useUltimosTreinos(limite = 5) {
  const [treinos, setTreinos] = useState(() => lerCache('ultimos-treinos', []))
  const carregar = useCallback(async () => {
    const { data, error } = await supabase
      .from('treinos')
      .select('id, nome, iniciado_em, concluido_em, series:treino_series(peso_kg, reps, aquecimento)')
      .not('concluido_em', 'is', null)
      .order('iniciado_em', { ascending: false })
      .limit(limite)
    if (error) return
    setTreinos(data)
    gravarCache('ultimos-treinos', data)
  }, [limite])
  useEffect(() => {
    carregar()
  }, [carregar])
  return { treinos, carregar }
}

export const volumeDe = (series) => series.filter((s) => !s.aquecimento).reduce((t, s) => t + Number(s.peso_kg) * s.reps, 0)

// 1RM estimado (Epley): peso × (1 + reps ÷ 30)
export const e1rm = (peso, reps) => (reps > 0 && reps <= 30 ? Math.round(Number(peso) * (1 + reps / 30) * 10) / 10 : 0)


// ---- Deload ----
// Depois de 5 semanas de ciclo, ou quando 3 ou mais exercícios param de avançar, o app propõe
// uma semana com metade das séries e a mesma carga. Você aceita ou adia por 7 dias.
export function estadoDeload(rotina, estagnados = 0, hoje = hojeISO()) {
  if (!rotina) return { emDeload: false, propor: false }
  const ini = rotina.deload_inicio
  const fimDeload = ini ? somarDias(ini, 7) : null
  if (ini && hoje >= ini && hoje < fimDeload) return { emDeload: true, ate: somarDias(ini, 6), propor: false }
  const inicioCiclo = fimDeload && fimDeload > (rotina.inicio_ciclo ?? '') ? fimDeload : rotina.inicio_ciclo
  const dias = inicioCiclo ? Math.round((new Date(`${hoje}T12:00:00`) - new Date(`${inicioCiclo}T12:00:00`)) / 86400000) : 0
  const semanas = Math.floor(dias / 7)
  const adiado = rotina.deload_adiado_ate && hoje < rotina.deload_adiado_ate
  const porTempo = semanas >= 5
  const porEstagnacao = estagnados >= 3
  return {
    emDeload: false,
    semanas,
    propor: !adiado && (porTempo || porEstagnacao),
    motivo: porEstagnacao ? `${estagnados} exercícios estão há 3 treinos sem avançar.` : `Você está há ${semanas} semanas no mesmo ciclo.`
  }
}

// ---- Pesos da academia: saltos por equipamento e por exercício ----
export function usePreferenciasAcademia() {
  const [prefs, setPrefs] = useState(() => lerCache('academia-prefs', { academia: { saltos: {} }, exercicios: {} }))
  const carregar = useCallback(async () => {
    const [a, e] = await Promise.all([supabase.from('academia_preferencias').select('saltos').maybeSingle(), supabase.from('exercicio_preferencias').select('exercicio_id, salto_kg, trocas')])
    if (a.error || e.error) return lerCache('academia-prefs', null)
    const novo = { academia: { saltos: a.data?.saltos ?? {} }, exercicios: Object.fromEntries((e.data ?? []).map((x) => [x.exercicio_id, x])) }
    setPrefs(novo)
    gravarCache('academia-prefs', novo)
    return novo
  }, [])
  useEffect(() => {
    carregar()
  }, [carregar])
  const atualizar = (fn) =>
    setPrefs((p) => {
      const novo = fn(p)
      gravarCache('academia-prefs', novo)
      return novo
    })
  const acoes = {
    salvarSaltoEquipamento: async (equipamento, salto) => {
      const saltos = { ...prefs.academia.saltos }
      if (salto == null) delete saltos[equipamento]
      else saltos[equipamento] = salto
      atualizar((p) => ({ ...p, academia: { saltos } }))
      await executar('academia_pref_salvar', { linha: { saltos, atualizado_em: new Date().toISOString() } })
    },
    salvarSaltoExercicio: async (exercicioId, salto) => {
      const atual = prefs.exercicios[exercicioId] ?? { exercicio_id: exercicioId, trocas: {} }
      const linha = { exercicio_id: exercicioId, salto_kg: salto, trocas: atual.trocas ?? {}, atualizado_em: new Date().toISOString() }
      atualizar((p) => ({ ...p, exercicios: { ...p.exercicios, [exercicioId]: linha } }))
      await executar('exercicio_pref_salvar', { linha })
    }
  }
  return { prefs, carregar, acoes }
}

// Guarda "não tenho esse peso" (peso sugerido → peso que existe) para o exercício
export async function salvarTroca(exercicioId, sugerido, existe) {
  const cache = lerCache('academia-prefs', { academia: { saltos: {} }, exercicios: {} })
  const atual = cache.exercicios[exercicioId] ?? { salto_kg: null, trocas: {} }
  const linha = { exercicio_id: exercicioId, salto_kg: atual.salto_kg ?? null, trocas: { ...(atual.trocas ?? {}), [String(sugerido)]: existe }, atualizado_em: new Date().toISOString() }
  gravarCache('academia-prefs', { ...cache, exercicios: { ...cache.exercicios, [exercicioId]: linha } })
  await executar('exercicio_pref_salvar', { linha })
}

// ---- Evolução (gráficos e séries por músculo) ----
export function useEvolucao(dias = 180) {
  const [pontos, setPontos] = useState(() => lerCache('evolucao-treinos', []))
  const carregar = useCallback(async () => {
    const desde = new Date(Date.now() - dias * 86400000).toISOString()
    const { data, error } = await supabase.rpc('evolucao_treinos', { p_desde: desde })
    if (error) return
    setPontos(data ?? [])
    gravarCache('evolucao-treinos', data ?? [])
  }, [dias])
  useEffect(() => {
    carregar()
  }, [carregar])
  return { pontos, carregar }
}

// Segunda-feira desta semana, 00:00 local
export function inicioDaSemana(agora = new Date()) {
  const d = new Date(agora)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

// Sugestão do próximo treino de um item da rotina, com os saltos e trocas do usuário
export function sugestaoPara(item, historico, prefs, deload = false) {
  const ex = item.exercicio ?? {}
  const pe = prefs?.exercicios?.[item.exercicio_id]
  const salto = saltoDe(ex, prefs?.academia, pe)
  return { salto, sugestao: sugerir(historico?.sessoes ?? [], item, { salto, trocas: pe?.trocas ?? {}, deload }) }
}

// ---- Treino em andamento ----

export function lerSessao() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_SESSAO) ?? 'null')
  } catch {
    return null
  }
}

function gravarSessao(s) {
  try {
    if (s) localStorage.setItem(CHAVE_SESSAO, JSON.stringify(s))
    else localStorage.removeItem(CHAVE_SESSAO)
  } catch {
    // sem armazenamento: o treino segue só na memória
  }
}

// Monta as linhas de séries pela sugestão da progressão; sem sugestão (primeira vez), em branco
const novaLinha = (serie, peso, reps, extra = {}) => ({ id: crypto.randomUUID(), serie, peso, reps, rir: '', feita: false, recorde: null, aquecimento: false, ...extra })
function linhasIniciais(n, sugestao) {
  return Array.from({ length: n }, (_, i) => novaLinha(i + 1, sugestao ? String(sugestao.peso) : '', sugestao ? String(sugestao.reps[i] ?? sugestao.reps.at(-1)) : ''))
}

export async function buscarHistorico(exercicioIds, excluir = null) {
  const { data, error } = await supabase.rpc('historico_exercicios', { p_exercicios: exercicioIds, p_excluir: excluir })
  if (error) return null
  return data ?? {}
}

function montarExercicio(e, h, prefs, deload) {
  const { salto, sugestao } = sugestaoPara(e, h, prefs, deload)
  const series = deload ? Math.ceil(e.series / 2) : e.series
  return {
    re_id: e.id,
    exercicio_id: e.exercicio_id,
    nome: e.exercicio?.nome ?? e.exercicio_id,
    musculo: e.exercicio?.musculo ?? '',
    equipamento: e.exercicio?.equipamento ?? '',
    series,
    series_rotina: e.series,
    reps_min: e.reps_min,
    reps_max: e.reps_max,
    rir_alvo: e.rir_alvo,
    descanso_s: e.descanso_s,
    metodo: e.metodo ?? 'dupla',
    nota: e.nota,
    salto,
    sugestao,
    linhas: linhasIniciais(series, sugestao)
  }
}

const proximaSerie = (linhas) => Math.max(0, ...linhas.map((l) => l.serie)) + 1

export function useSessaoTreino() {
  const [sessao, setSessaoBruta] = useState(lerSessao)
  const setSessao = useCallback((fn) => {
    setSessaoBruta((atual) => {
      const nova = typeof fn === 'function' ? fn(atual) : fn
      gravarSessao(nova)
      return nova
    })
  }, [])

  // Começa o treino de um dia: busca histórico e preferências e monta cada exercício pela sugestão
  const iniciar = useCallback(
    async (dia, { deload = false } = {}) => {
      const id = crypto.randomUUID()
      const ids = dia.exercicios.map((e) => e.exercicio_id)
      // Histórico: do banco; sem internet, a última cópia guardada
      const historico = (await buscarHistorico(ids)) ?? lerCache('historico-exercicios', {}) ?? {}
      gravarCache('historico-exercicios', { ...(lerCache('historico-exercicios', {}) ?? {}), ...historico })
      const prefs = lerCache('academia-prefs', null)
      const nova = {
        id,
        dia_id: dia.id,
        nome: dia.nome,
        deload,
        iniciado_em: new Date().toISOString(),
        historico,
        descanso: null,
        exercicios: dia.exercicios.map((e) => montarExercicio(e, historico[e.exercicio_id], prefs, deload))
      }
      await executar('treino_iniciar', { linha: { id, dia_id: dia.id, nome: dia.nome, iniciado_em: nova.iniciado_em, deload } })
      setSessao(nova)
      return nova
    },
    [setSessao]
  )

  const mudarLinha = useCallback(
    (iEx, iLinha, campos) =>
      setSessao((s) => {
        const exercicios = s.exercicios.map((e, i) => (i !== iEx ? e : { ...e, linhas: e.linhas.map((l, j) => (j !== iLinha ? l : { ...l, ...campos })) }))
        return { ...s, exercicios }
      }),
    [setSessao]
  )

  // Marca a série como feita (grava no banco) e devolve se foi recorde
  const marcar = useCallback(
    async (iEx, iLinha) => {
      const s = lerSessao() ?? sessao
      const ex = s.exercicios[iEx]
      const l = ex.linhas[iLinha]
      const peso = Number(String(l.peso).replace(',', '.')) || 0
      const reps = Number(l.reps)
      if (!Number.isInteger(reps) || reps < 0 || reps > 200) throw new Error('Digite as repetições feitas (0 a 200).')
      if (peso < 0 || peso > 1000) throw new Error('Peso entre 0 e 1000 kg.')
      const rir = l.rir === '' ? null : Number(l.rir)
      // Recorde em relação ao histórico e às séries já feitas hoje
      const h = s.historico?.[ex.exercicio_id] ?? {}
      const hojeFeitas = ex.linhas.filter((x, j) => x.feita && j !== iLinha && !x.aquecimento)
      const maxPeso = Math.max(Number(h.max_peso ?? 0), ...hojeFeitas.map((x) => Number(x.peso) || 0))
      const maxE1rm = Math.max(Number(h.max_e1rm ?? 0), ...hojeFeitas.map((x) => e1rm(x.peso, Number(x.reps))))
      const temHistorico = h.max_peso != null
      let recorde = null
      const chavePeso = String(Math.round(peso * 100) / 100)
      const maxRepsNoPeso = Math.max(Number(h.reps_por_peso?.[chavePeso] ?? -1), ...hojeFeitas.filter((x) => Number(x.peso) === peso).map((x) => Number(x.reps)))
      if (l.aquecimento) recorde = null
      else if (temHistorico && reps > 0 && peso > maxPeso) recorde = 'peso'
      else if (temHistorico && e1rm(peso, reps) > maxE1rm) recorde = 'e1rm'
      else if (temHistorico && maxRepsNoPeso >= 0 && reps > maxRepsNoPeso) recorde = 'reps'
      await executar('serie_salvar', {
        linha: { id: l.id, treino_id: s.id, exercicio_id: ex.exercicio_id, ordem_exercicio: iEx, serie: l.serie, peso_kg: peso, reps, rir, aquecimento: Boolean(l.aquecimento), feita_em: new Date().toISOString() }
      })
      setSessao((atual) => {
        const exercicios = atual.exercicios.map((e, i) =>
          i !== iEx
            ? e
            : {
                ...e,
                linhas: e.linhas.map((x, j) => {
                  if (j === iLinha) return { ...x, peso: String(peso), reps: String(reps), feita: true, recorde }
                  // séries seguintes ainda em branco herdam o peso e as reps desta
                  if (j > iLinha && !x.feita && !x.aquecimento && !l.aquecimento && x.peso === '' && x.reps === '') return { ...x, peso: String(peso), reps: String(reps) }
                  return x
                })
              }
        )
        const pausa = l.aquecimento ? Math.min(60, ex.descanso_s) : ex.descanso_s
        return { ...atual, exercicios, descanso: { fim: Date.now() + pausa * 1000, total: pausa, exercicio: ex.nome } }
      })
      return { recorde, peso, reps, nome: ex.nome, completo: !l.aquecimento && ex.linhas.every((x, j) => j === iLinha || x.feita || x.aquecimento) }
    },
    [sessao, setSessao]
  )

  const desmarcar = useCallback(
    async (iEx, iLinha) => {
      const l = (lerSessao() ?? sessao).exercicios[iEx].linhas[iLinha]
      await executar('serie_apagar', { id: l.id })
      mudarLinha(iEx, iLinha, { feita: false, recorde: null })
    },
    [sessao, mudarLinha]
  )

  const adicionarSerie = useCallback(
    (iEx) =>
      setSessao((s) => {
        const exercicios = s.exercicios.map((e, i) => {
          if (i !== iEx) return e
          const ultima = e.linhas.filter((l) => !l.aquecimento).at(-1)
          return { ...e, linhas: [...e.linhas, novaLinha(proximaSerie(e.linhas), ultima?.peso ?? '', ultima?.reps ?? '')] }
        })
        return { ...s, exercicios }
      }),
    [setSessao]
  )

  const removerSerie = useCallback(
    (iEx) =>
      setSessao((s) => {
        const exercicios = s.exercicios.map((e, i) => {
          if (i !== iEx || e.linhas.filter((l) => !l.aquecimento).length <= 1 || e.linhas.at(-1).feita) return e
          return { ...e, linhas: e.linhas.slice(0, -1) }
        })
        return { ...s, exercicios }
      }),
    [setSessao]
  )

  // Séries de aquecimento antes das de trabalho (50% × 10 e 75% × 5)
  const adicionarAquecimento = useCallback(
    (iEx) =>
      setSessao((s) => {
        const exercicios = s.exercicios.map((e, i) => {
          if (i !== iEx || e.linhas.some((l) => l.aquecimento)) return e
          const trabalho = Number(String(e.linhas.find((l) => !l.aquecimento)?.peso ?? '').replace(',', '.')) || 0
          const lista = aquecimento(trabalho, e.salto)
          if (!lista.length) return e
          let n = proximaSerie(e.linhas)
          const aq = lista.map((a) => novaLinha(n++, String(a.peso), String(a.reps), { aquecimento: true }))
          return { ...e, linhas: [...aq, ...e.linhas] }
        })
        return { ...s, exercicios }
      }),
    [setSessao]
  )

  // "Não tenho esse peso": troca nas séries ainda não feitas e guarda para as próximas sugestões
  const trocarPeso = useCallback(
    async (iEx, existe) => {
      const s = lerSessao() ?? sessao
      const ex = s.exercicios[iEx]
      const sugerido = ex.sugestao?.peso
      if (sugerido == null) return
      setSessao((atual) => ({
        ...atual,
        exercicios: atual.exercicios.map((e, i) =>
          i !== iEx
            ? e
            : {
                ...e,
                sugestao: { ...e.sugestao, peso: existe, trocadoDe: sugerido },
                linhas: e.linhas.map((l) => (!l.feita && !l.aquecimento && Number(l.peso) === Number(sugerido) ? { ...l, peso: String(existe) } : l))
              }
        )
      }))
      await salvarTroca(ex.exercicio_id, sugerido, existe)
    },
    [sessao, setSessao]
  )

  // Troca o exercício (antes de marcar séries dele) por outro, com a sugestão do novo
  const trocarExercicio = useCallback(
    async (iEx, novo) => {
      const historico = (await buscarHistorico([novo.id])) ?? {}
      const prefs = lerCache('academia-prefs', null)
      setSessao((s) => {
        const atual = s.exercicios[iEx]
        if (atual.linhas.some((l) => l.feita)) return s
        const item = { id: atual.re_id, exercicio_id: novo.id, exercicio: novo, series: atual.series_rotina ?? atual.series, reps_min: atual.reps_min, reps_max: atual.reps_max, rir_alvo: atual.rir_alvo, descanso_s: atual.descanso_s, metodo: atual.metodo, nota: atual.nota }
        const ex = montarExercicio(item, historico[novo.id], prefs, s.deload)
        return { ...s, historico: { ...s.historico, ...historico }, exercicios: s.exercicios.map((e, i) => (i === iEx ? ex : e)) }
      })
    },
    [setSessao]
  )

  const ajustarDescanso = useCallback(
    (delta) => setSessao((s) => (s?.descanso ? { ...s, descanso: delta === null ? null : { ...s.descanso, fim: s.descanso.fim + delta * 1000 } } : s)),
    [setSessao]
  )

  const finalizar = useCallback(async () => {
    const s = lerSessao() ?? sessao
    const feitas = s.exercicios.flatMap((e) => e.linhas.filter((l) => l.feita && !l.aquecimento).map((l) => ({ ...l, exercicio: e.nome })))
    if (feitas.length === 0) throw new Error('Marque ao menos uma série feita antes de finalizar.')
    const r = await executar('treino_concluir', { id: s.id })
    const resumo = {
      nome: s.nome,
      duracao_s: Math.round((Date.now() - new Date(s.iniciado_em).getTime()) / 1000),
      series: feitas.length,
      volume: feitas.reduce((t, l) => t + (Number(l.peso) || 0) * Number(l.reps), 0),
      recordes: feitas.filter((l) => l.recorde).map((l) => `${l.exercicio}: ${l.peso} kg × ${l.reps}`),
      xp: r.enviado ? (r.data?.xp ?? 0) : null,
      xpRecordes: r.enviado ? (r.data?.xp_recordes ?? 0) : 0
    }
    setSessao(null)
    return resumo
  }, [sessao, setSessao])

  const descartar = useCallback(async () => {
    const s = lerSessao() ?? sessao
    await executar('treino_descartar', { id: s.id })
    setSessao(null)
  }, [sessao, setSessao])

  return { sessao, iniciar, mudarLinha, marcar, desmarcar, adicionarSerie, removerSerie, adicionarAquecimento, trocarPeso, trocarExercicio, ajustarDescanso, finalizar, descartar }
}

// ---- Treino em andamento visto de fora (assistente flutuante e widget do PC) ----
export const ABRIR_TREINO = 'abrir-treino'
export const CHAVE_ABRIR_TREINO = 'dm-treino-abrir'

// Próximo exercício, série e alvo, e o descanso que falta
export function resumoDaSessao(s, agora = Date.now()) {
  if (!s?.exercicios?.length) return null
  const trabalho = (e) => e.linhas.filter((l) => !l.aquecimento)
  const total = s.exercicios.reduce((t, e) => t + trabalho(e).length, 0)
  const feitas = s.exercicios.reduce((t, e) => t + trabalho(e).filter((l) => l.feita).length, 0)
  const ex = s.exercicios.find((e) => e.linhas.some((l) => !l.feita))
  let proximo = null
  if (ex) {
    const linha = ex.linhas.find((l) => !l.feita)
    const n = linha.aquecimento ? null : trabalho(ex).indexOf(linha) + 1
    const alvo = linha.peso !== '' || linha.reps !== '' ? `${linha.peso || '–'} kg × ${linha.reps || '–'}` : null
    proximo = { nome: ex.nome, serie: n, series: trabalho(ex).length, aquecimento: !!linha.aquecimento, alvo }
  }
  const descansando = s.descanso && s.descanso.fim > agora
  return { nome: s.nome, deload: !!s.deload, feitas, total, proximo, descansoFim: descansando ? s.descanso.fim : null, iniciado_em: s.iniciado_em }
}

// Lê o treino em andamento do aparelho a cada segundo (funciona em outra janela, como o widget)
export function useTreinoAgora() {
  // Só muda o estado quando algo muda (o relógio do descanso conta sozinho na tela)
  const [texto, setTexto] = useState(() => JSON.stringify(resumoDaSessao(lerSessao())))
  useEffect(() => {
    const id = setInterval(() => {
      const novo = JSON.stringify(resumoDaSessao(lerSessao()))
      setTexto((v) => (v === novo ? v : novo))
    }, 1000)
    return () => clearInterval(id)
  }, [])
  return useMemo(() => JSON.parse(texto), [texto])
}
