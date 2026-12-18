import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache } from './offline.js'

// Academia, Fase 2: rotina (montada à mão) e registro do treino.
// A rotina é editada com internet; o treino em andamento fica guardado no aparelho e cada série
// vai para o banco pela fila do modo offline, então dá para treinar sem sinal na academia.

const CHAVE_SESSAO = 'dm-treino-atual-v1'
const SELECAO_ROTINA =
  'id, nome, ativa, dias:rotina_dias(id, nome, ordem, dias_semana, exercicios:rotina_exercicios(id, exercicio_id, ordem, series, reps_min, reps_max, rir_alvo, descanso_s, nota, exercicio:exercicios(nome, musculo, equipamento, tipo, salto_kg)))'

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

export function useRotina() {
  const [rotina, setRotina] = useState(() => lerCache('rotina', null))
  const [carregando, setCarregando] = useState(() => lerCache('rotina', undefined) === undefined)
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
    gravarCache('rotina', r)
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
      exigir(await supabase.from('rotina_exercicios').insert({ dia_id: diaId, exercicio_id: ex.id, ordem, series: 3, ...padraoDoExercicio(ex) }))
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

// Monta as linhas de séries a partir da última vez (mesmo peso e reps da sessão anterior, como no Hevy)
function linhasIniciais(item, historico) {
  const ultima = historico?.ultima?.series ?? []
  return Array.from({ length: item.series }, (_, i) => {
    const ref = ultima[i] ?? ultima.at(-1)
    return { id: crypto.randomUUID(), serie: i + 1, peso: ref ? String(Number(ref.peso)) : '', reps: ref ? String(ref.reps) : '', rir: '', feita: false, recorde: null }
  })
}

export async function buscarHistorico(exercicioIds, excluir = null) {
  const { data, error } = await supabase.rpc('historico_exercicios', { p_exercicios: exercicioIds, p_excluir: excluir })
  if (error) return null
  return data ?? {}
}

export function useSessaoTreino() {
  const [sessao, setSessaoBruta] = useState(lerSessao)
  const setSessao = useCallback((fn) => {
    setSessaoBruta((atual) => {
      const nova = typeof fn === 'function' ? fn(atual) : fn
      gravarSessao(nova)
      return nova
    })
  }, [])

  const iniciar = useCallback(
    async (dia) => {
      const id = crypto.randomUUID()
      const ids = dia.exercicios.map((e) => e.exercicio_id)
      // Histórico: do banco; sem internet, a última cópia guardada
      const historico = (await buscarHistorico(ids)) ?? lerCache('historico-exercicios', {}) ?? {}
      gravarCache('historico-exercicios', { ...(lerCache('historico-exercicios', {}) ?? {}), ...historico })
      const nova = {
        id,
        dia_id: dia.id,
        nome: dia.nome,
        iniciado_em: new Date().toISOString(),
        historico,
        descanso: null,
        exercicios: dia.exercicios.map((e) => ({
          exercicio_id: e.exercicio_id,
          nome: e.exercicio?.nome ?? e.exercicio_id,
          musculo: e.exercicio?.musculo ?? '',
          series: e.series,
          reps_min: e.reps_min,
          reps_max: e.reps_max,
          rir_alvo: e.rir_alvo,
          descanso_s: e.descanso_s,
          nota: e.nota,
          linhas: linhasIniciais(e, historico[e.exercicio_id])
        }))
      }
      await executar('treino_iniciar', { linha: { id, dia_id: dia.id, nome: dia.nome, iniciado_em: nova.iniciado_em } })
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
      const hojeFeitas = ex.linhas.filter((x, j) => x.feita && j !== iLinha)
      const maxPeso = Math.max(Number(h.max_peso ?? 0), ...hojeFeitas.map((x) => Number(x.peso) || 0))
      const maxE1rm = Math.max(Number(h.max_e1rm ?? 0), ...hojeFeitas.map((x) => e1rm(x.peso, Number(x.reps))))
      const temHistorico = h.max_peso != null
      let recorde = null
      if (temHistorico && reps > 0 && peso > maxPeso) recorde = 'peso'
      else if (temHistorico && e1rm(peso, reps) > maxE1rm) recorde = 'e1rm'
      await executar('serie_salvar', {
        linha: { id: l.id, treino_id: s.id, exercicio_id: ex.exercicio_id, ordem_exercicio: iEx, serie: l.serie, peso_kg: peso, reps, rir, aquecimento: false, feita_em: new Date().toISOString() }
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
                  if (j > iLinha && !x.feita && x.peso === '' && x.reps === '') return { ...x, peso: String(peso), reps: String(reps) }
                  return x
                })
              }
        )
        return { ...atual, exercicios, descanso: { fim: Date.now() + ex.descanso_s * 1000, total: ex.descanso_s, exercicio: ex.nome } }
      })
      return { recorde, peso, reps, nome: ex.nome, completo: ex.linhas.every((x, j) => j === iLinha || x.feita) }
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
          const ultima = e.linhas.at(-1)
          return { ...e, linhas: [...e.linhas, { id: crypto.randomUUID(), serie: e.linhas.length + 1, peso: ultima?.peso ?? '', reps: ultima?.reps ?? '', rir: '', feita: false, recorde: null }] }
        })
        return { ...s, exercicios }
      }),
    [setSessao]
  )

  const removerSerie = useCallback(
    (iEx) =>
      setSessao((s) => {
        const exercicios = s.exercicios.map((e, i) => {
          if (i !== iEx || e.linhas.length <= 1 || e.linhas.at(-1).feita) return e
          return { ...e, linhas: e.linhas.slice(0, -1) }
        })
        return { ...s, exercicios }
      }),
    [setSessao]
  )

  const ajustarDescanso = useCallback(
    (delta) => setSessao((s) => (s?.descanso ? { ...s, descanso: delta === null ? null : { ...s.descanso, fim: s.descanso.fim + delta * 1000 } } : s)),
    [setSessao]
  )

  const finalizar = useCallback(async () => {
    const s = lerSessao() ?? sessao
    const feitas = s.exercicios.flatMap((e) => e.linhas.filter((l) => l.feita).map((l) => ({ ...l, exercicio: e.nome })))
    if (feitas.length === 0) throw new Error('Marque ao menos uma série feita antes de finalizar.')
    const r = await executar('treino_concluir', { id: s.id })
    const resumo = {
      nome: s.nome,
      duracao_s: Math.round((Date.now() - new Date(s.iniciado_em).getTime()) / 1000),
      series: feitas.length,
      volume: feitas.reduce((t, l) => t + (Number(l.peso) || 0) * Number(l.reps), 0),
      recordes: feitas.filter((l) => l.recorde).map((l) => `${l.exercicio}: ${l.peso} kg × ${l.reps}`),
      xp: r.enviado ? (r.data?.xp ?? 0) : null
    }
    setSessao(null)
    return resumo
  }, [sessao, setSessao])

  const descartar = useCallback(async () => {
    const s = lerSessao() ?? sessao
    await executar('treino_descartar', { id: s.id })
    setSessao(null)
  }, [sessao, setSessao])

  return { sessao, iniciar, mudarLinha, marcar, desmarcar, adicionarSerie, removerSerie, ajustarDescanso, finalizar, descartar }
}
