// Fase 3: hábitos bons (+) e ruins (−), com meta por dia ou por semana
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache } from './offline.js'
import { avisarTodos, ouvirMudancas } from './canal.js'
import { diaDaSemana, hojeISO, somarDias } from './tempo.js'

export const DIAS_HISTORICO = 91 // 13 semanas no calendário
export const TIPOS_HABITO = [
  { valor: 'bom', nome: 'Bom (+)' },
  { valor: 'ruim', nome: 'Ruim (−)' },
  { valor: 'ambos', nome: '+ e −' }
]
export const SUGESTOES_HABITO = [
  { nome: 'Beber água', icone: '💧', tipo: 'bom', meta: 8, periodo: 'dia' },
  { nome: 'Treino', icone: '🏋', tipo: 'bom', meta: 3, periodo: 'semana' },
  { nome: 'Estudar Python', icone: '🐍', tipo: 'bom', meta: 1, periodo: 'dia' },
  { nome: 'Ler 10 páginas', icone: '📖', tipo: 'bom', meta: 1, periodo: 'dia' },
  { nome: 'Celular antes de dormir', icone: '📵', tipo: 'ruim', meta: null, periodo: 'dia' }
]

// Hábitos que se marcam sozinhos quando o dia fecha (Academia, Fase 6)
export const HABITOS_AUTO = {
  dieta_registro: { nome: 'Registrar a alimentação', icone: '🍽', regra: 'Marca quando o dia fecha com pelo menos 3 alimentos registrados e metade da meta de calorias.' },
  dieta_proteina: { nome: 'Bater a proteína', icone: '🍖', regra: 'Marca quando o dia fecha com pelo menos 95% da meta de proteína.' }
}

// Marca os dias que já fecharam (uma vez por dia neste aparelho); devolve quantos marcou
export async function fecharHabitosAuto(forcar = false) {
  const chave = `dm-auto-fechado-${hojeISO()}`
  if (!navigator.onLine || (!forcar && localStorage.getItem(chave))) return { marcados: 0, xp: 0 }
  const { data, error } = await supabase.rpc('fechar_habitos_auto')
  if (error) return { marcados: 0, xp: 0 }
  try {
    localStorage.setItem(chave, '1')
  } catch {
    // sem armazenamento: confere de novo na próxima vez
  }
  if (data?.marcados) avisarTodos('habitos')
  return data ?? { marcados: 0, xp: 0 }
}

export const segundaDe = (dia) => somarDias(dia, -((diaDaSemana(dia) + 6) % 7))

// Conta + e − de um hábito por dia: { '2026-12-17': { mais: 3, menos: 1 } }
function porDia(registros) {
  const m = {}
  for (const r of registros) {
    const d = (m[r.dia] ??= { mais: 0, menos: 0 })
    if (r.valor > 0) d.mais += 1
    else d.menos += 1
  }
  return m
}

// Situação de um hábito: contagens de hoje e do período, meta batida, sequência
export function situacao(h, registros, hoje = hojeISO()) {
  const dias = porDia(registros)
  const meta = h.meta ?? 1
  const doDia = (d) => dias[d] ?? { mais: 0, menos: 0 }
  const somaSemana = (seg) => {
    let s = 0
    for (let i = 0; i < 7; i++) s += doDia(somarDias(seg, i)).mais
    return s
  }
  const hojeC = doDia(hoje)
  const periodoMais = h.periodo === 'semana' ? somaSemana(segundaDe(hoje)) : hojeC.mais
  const cumpriu = (d) => (h.tipo === 'ruim' ? doDia(d).menos === 0 : doDia(d).mais >= meta)

  // Sequência: dias seguidos (ou semanas, se a meta é semanal) cumprindo. Hoje só entra se já cumpriu.
  let sequencia = 0
  if (h.periodo === 'semana' && h.tipo !== 'ruim') {
    let seg = segundaDe(hoje)
    if (somaSemana(seg) < meta) seg = somarDias(seg, -7)
    const inicio = somarDias(hoje, -DIAS_HISTORICO)
    while (seg >= inicio && somaSemana(seg) >= meta) {
      sequencia += 1
      seg = somarDias(seg, -7)
    }
  } else {
    const criado = (h.criado_em ?? '').slice(0, 10)
    let d = cumpriu(hoje) ? hoje : somarDias(hoje, -1)
    if (h.tipo === 'ruim' && hojeC.menos > 0) d = null
    const limite = somarDias(hoje, -DIAS_HISTORICO)
    while (d && d >= limite && (!criado || d >= criado) && cumpriu(d)) {
      sequencia += 1
      d = somarDias(d, -1)
    }
  }
  return {
    hojeMais: hojeC.mais,
    hojeMenos: hojeC.menos,
    periodoMais,
    meta: h.meta,
    metaBatida: h.tipo !== 'ruim' && periodoMais >= meta,
    sequencia,
    dias
  }
}

// Nível de cor de um dia no calendário (0 a 4); -1 = dia com recaída (−)
export function nivelDoDia(h, c) {
  if (!c) return 0
  if (c.menos > 0 && h.tipo !== 'bom') return -1
  if (h.tipo === 'ruim') return 0
  const meta = h.periodo === 'dia' ? h.meta ?? 1 : 1
  if (c.mais === 0) return 0
  return Math.min(4, Math.max(1, Math.ceil((c.mais / meta) * 4)))
}

export function useHabitos() {
  const [habitos, setHabitos] = useState(() => lerCache('habitos', []) ?? [])
  const [registros, setRegistros] = useState(() => lerCache('habitos-registros', []) ?? [])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(null)

  const carregar = useCallback(async () => {
    if (!navigator.onLine) return setCarregando(false)
    const desde = somarDias(hojeISO(), -DIAS_HISTORICO - 7)
    const [h, r] = await Promise.all([
      supabase.from('habitos').select('*').order('arquivado').order('ordem').order('criado_em'),
      supabase.from('habitos_registros').select('id, habito_id, dia, valor, criado_em').gte('dia', desde).order('criado_em').limit(5000)
    ])
    if (h.error || r.error) setErro((h.error ?? r.error).message)
    else {
      setErro(null)
      setHabitos(h.data)
      setRegistros(r.data)
      gravarCache('habitos', h.data)
      gravarCache('habitos-registros', r.data)
    }
    setCarregando(false)
  }, [])

  useEffect(() => {
    carregar()
    fecharHabitosAuto()
    return ouvirMudancas((tipo) => tipo === 'habitos' && carregar())
  }, [carregar])

  const porHabito = useMemo(() => {
    const m = {}
    for (const r of registros) (m[r.habito_id] ??= []).push(r)
    return m
  }, [registros])

  const ativos = habitos.filter((h) => !h.arquivado)
  const guardarRegistros = (fn) =>
    setRegistros((rs) => {
      const novos = fn(rs)
      gravarCache('habitos-registros', novos)
      return novos
    })

  return {
    carregando,
    erro,
    habitos,
    ativos,
    situacaoDe: (h) => situacao(h, porHabito[h.id] ?? []),
    registrosDe: (h) => porHabito[h.id] ?? [],
    carregar,

    // + ou − (funciona sem internet: entra na fila e sobe depois). Devolve o XP ganho (0 se offline).
    marcar: async (h, valor) => {
      const quando = new Date().toISOString()
      const temp = { id: `tmp-${crypto.randomUUID()}`, habito_id: h.id, dia: hojeISO(), valor, criado_em: quando }
      guardarRegistros((rs) => [...rs, temp])
      try {
        const r = await executar('marcar_habito', { habito: h.id, valor, quando })
        if (r.enviado) {
          guardarRegistros((rs) => rs.map((x) => (x.id === temp.id ? { ...x, id: r.data.id } : x)))
          avisarTodos('habitos')
          return r.data.xp ?? 0
        }
        return 0
      } catch (e) {
        guardarRegistros((rs) => rs.filter((x) => x.id !== temp.id))
        throw e
      }
    },

    // Desfaz a última marcação de hoje com esse valor
    desfazer: async (h, valor) => {
      const hoje = hojeISO()
      let removido = null
      guardarRegistros((rs) => {
        const i = rs.findLastIndex((x) => x.habito_id === h.id && x.dia === hoje && x.valor === valor)
        if (i < 0) return rs
        removido = rs[i]
        return rs.filter((_, j) => j !== i)
      })
      try {
        await executar('desfazer_habito', { habito: h.id, valor })
        avisarTodos('habitos')
      } catch (e) {
        if (removido) guardarRegistros((rs) => [...rs, removido])
        throw e
      }
    },

    salvar: async (dados, id = null) => {
      const campos = {
        nome: dados.nome.trim().slice(0, 60),
        tipo: dados.auto ? 'bom' : dados.tipo,
        meta: dados.tipo === 'ruim' ? null : Number(dados.meta) > 0 ? Math.min(50, Number(dados.meta)) : null,
        periodo: dados.periodo,
        icone: dados.icone?.trim() ? [...dados.icone.trim()].slice(0, 2).join('') : null
      }
      const q = id ? supabase.from('habitos').update(campos).eq('id', id) : supabase.from('habitos').insert({ ...campos, ordem: habitos.length })
      const { error } = await q
      if (error) throw new Error(navigator.onLine ? error.message : 'Sem internet: criar e editar hábitos precisa de conexão.')
      await carregar()
      avisarTodos('habitos')
    },

    // Cria (ou desarquiva) um hábito automático da dieta
    ligarAuto: async (auto) => {
      const existente = habitos.find((h) => h.auto === auto)
      const q = existente
        ? supabase.from('habitos').update({ arquivado: false }).eq('id', existente.id)
        : supabase.from('habitos').insert({ nome: HABITOS_AUTO[auto].nome, icone: HABITOS_AUTO[auto].icone, tipo: 'bom', meta: 1, periodo: 'dia', auto, ordem: habitos.length })
      const { error } = await q
      if (error) throw new Error(navigator.onLine ? error.message : 'Sem internet: ligar o hábito precisa de conexão.')
      await carregar()
      await fecharHabitosAuto(true)
      avisarTodos('habitos')
    },

    arquivar: async (h, arquivado = true) => {
      const { error } = await supabase.from('habitos').update({ arquivado }).eq('id', h.id)
      if (error) throw new Error(error.message)
      await carregar()
      avisarTodos('habitos')
    },

    apagar: async (h) => {
      const { error } = await supabase.from('habitos').delete().eq('id', h.id)
      if (error) throw new Error(error.message)
      await carregar()
      avisarTodos('habitos')
    }
  }
}
