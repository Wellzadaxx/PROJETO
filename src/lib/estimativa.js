// Fase 1: estimativa de tempo das missões e carga do dia (horas planejadas × disponíveis).
import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { lerCache, gravarCache } from './offline.js'
import { diaDaSemana } from './tempo.js'

// Quando a missão não tem estimativa nem há histórico suficiente do rank
export const PADRAO_MIN = { S: 240, A: 120, B: 60, C: 20 }
export const OPCOES_ESTIMATIVA = [15, 30, 60, 120, 240]
// Minutos disponíveis por dia da semana (0 = domingo)
export const HORAS_PADRAO = [0, 480, 480, 480, 480, 480, 0]

const EVENTO = 'dm-estimativa-atualizada'
let tipicos = lerCache('tempo-tipico', {}) // { B: 70, C: 25 }
let horas = lerCache('horas-dia', HORAS_PADRAO)

// "1h30", "45 min", "2h"
export function formatarMin(min) {
  const m = Math.round(min)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`
}

// Tempo típico real de um rank (mediana dos últimos 90 dias) ou o padrão
export const tempoTipico = (rank) => tipicos[rank] ?? PADRAO_MIN[rank] ?? 30

// Minutos que a missão ocupa no dia. `estimada` diz se veio da própria missão.
export function minutosDaMissao(m) {
  if (m.estimativa_min > 0) return m.estimativa_min
  return tempoTipico(m.rank)
}

// Soma das estimativas de uma lista de missões (todas as do dia, inclusive concluídas, Diárias e emergências)
export function cargaDe(missoes, ignorarId = null) {
  return missoes.reduce((s, m) => (m.id === ignorarId || m.na_caixa ? s : s + minutosDaMissao(m)), 0)
}

export const minutosDisponiveis = (diaISO) => horas[diaDaSemana(diaISO)] ?? 0
export const horasDaSemana = () => [...horas]

// '' | 'cheio' (acima de 90%) | 'estourado' (passou)
export function nivelDaCarga(min, disponivel) {
  if (min <= 0) return ''
  if (disponivel <= 0 || min > disponivel) return 'estourado'
  return min > disponivel * 0.9 ? 'cheio' : ''
}

export function textoDaCarga(min, disponivel) {
  if (disponivel <= 0) return `${formatarMin(min)} planejadas num dia sem horas de trabalho`
  return `${formatarMin(min)} planejadas de ${formatarMin(disponivel)} disponíveis`
}

let carregando = null
export function atualizarEstimativas() {
  if (!navigator.onLine) return Promise.resolve()
  carregando ??= Promise.all([
    supabase.rpc('tempo_tipico_por_rank'),
    supabase.from('preferencias').select('horas_dia').maybeSingle()
  ])
    .then(([t, p]) => {
      if (!t.error && t.data) {
        tipicos = Object.fromEntries(t.data.map((l) => [l.rank, l.minutos]))
        gravarCache('tempo-tipico', tipicos)
      }
      if (!p.error && p.data?.horas_dia?.length === 7) {
        horas = p.data.horas_dia
        gravarCache('horas-dia', horas)
      }
      window.dispatchEvent(new Event(EVENTO))
    })
    .finally(() => {
      setTimeout(() => (carregando = null), 60_000)
    })
  return carregando
}

export async function salvarHorasDia(novas) {
  const valores = novas.map((v) => Math.max(0, Math.min(1440, Math.round(v))))
  const { error } = await supabase.from('preferencias').upsert({ horas_dia: valores })
  if (error) return error.message
  horas = valores
  gravarCache('horas-dia', horas)
  window.dispatchEvent(new Event(EVENTO))
  return null
}

// Faz o componente redesenhar quando as médias ou as horas mudam
export function useEstimativas() {
  const [, setVersao] = useState(0)
  useEffect(() => {
    const atualizar = () => setVersao((v) => v + 1)
    window.addEventListener(EVENTO, atualizar)
    atualizarEstimativas()
    return () => window.removeEventListener(EVENTO, atualizar)
  }, [])
}
