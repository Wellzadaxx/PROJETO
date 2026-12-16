// Fase 2: Planejar o dia (passo a passo da manhã)
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache } from './offline.js'
import { avisarTodos, ouvirMudancas } from './canal.js'
import { hojeISO, somarDias } from './tempo.js'
import { minutosDisponiveis } from './estimativa.js'
import { QUADRANTES, quadrante } from './prioridade.js'

export const ABRIR_PLANEJAR = 'abrir-planejar'
export const PREFS_PLANEJAR_PADRAO = { planejar_ativo: true, planejar_hora: '08:00' }

const horaAgora = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function prefsPlanejarGuardadas() {
  return { ...PREFS_PLANEJAR_PADRAO, ...(lerCache('prefs-planejar', {}) ?? {}) }
}

export function usePlanejamento() {
  const [dias, setDias] = useState(() => lerCache('planejamentos', []) ?? [])
  const [prefs, setPrefs] = useState(prefsPlanejarGuardadas)
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    if (!navigator.onLine) return setCarregando(false)
    const [r, p] = await Promise.all([
      supabase.from('planejamentos').select('dia, concluido_em').gte('dia', somarDias(hojeISO(), -7)).order('dia', { ascending: false }),
      supabase.from('preferencias').select('planejar_ativo, planejar_hora').maybeSingle()
    ])
    if (!r.error) {
      const lista = r.data.map((l) => l.dia)
      setDias(lista)
      gravarCache('planejamentos', lista)
    }
    if (!p.error && p.data) {
      const novas = { planejar_ativo: p.data.planejar_ativo, planejar_hora: String(p.data.planejar_hora).slice(0, 5) }
      setPrefs(novas)
      gravarCache('prefs-planejar', novas)
    }
    setCarregando(false)
  }, [])

  useEffect(() => {
    carregar()
    return ouvirMudancas((tipo) => tipo === 'planejamento' && carregar())
  }, [carregar])

  const hoje = hojeISO()
  const feitoHoje = dias.includes(hoje)
  const diaDeTrabalho = minutosDisponiveis(hoje) > 0
  return {
    carregando,
    prefs,
    feitoHoje,
    // Mostra o convite durante o dia de trabalho enquanto não planejou
    pendente: prefs.planejar_ativo && diaDeTrabalho && !feitoHoje,
    // Já passou da hora escolhida (para o lembrete do assistente)
    naHora: prefs.planejar_ativo && diaDeTrabalho && !feitoHoje && horaAgora() >= prefs.planejar_hora,
    salvarPrefs: async (campos) => {
      const { error } = await supabase.from('preferencias').upsert(campos)
      if (error) throw new Error(navigator.onLine ? error.message : 'Sem internet: as preferências precisam de conexão para salvar.')
      const novas = { ...prefs, ...campos, planejar_hora: String(campos.planejar_hora ?? prefs.planejar_hora).slice(0, 5) }
      setPrefs(novas)
      gravarCache('prefs-planejar', novas)
      avisarTodos('planejamento')
    },
    // Devolve { xp, confirmado }
    concluir: async (dia, resumo) => {
      const novos = [...new Set([dia, ...dias])]
      setDias(novos)
      gravarCache('planejamentos', novos)
      const r = await executar('concluir_planejamento', { dia, resumo })
      avisarTodos('planejamento')
      return { xp: r.enviado ? (r.data ?? 0) : 0, confirmado: r.enviado }
    }
  }
}

// Missões que vieram de dias anteriores (o app passa as pendentes para hoje sozinho)
export const veioDeAntes = (m, hoje = hojeISO()) =>
  !m.recorrencia_id && m.status !== 'concluida' && (m.adiada_vezes > 0 || (m.data_planejada && m.data_planejada < hoje))

// Prazo vence hoje, amanhã ou já venceu
export const prazoPerto = (m, hoje = hojeISO()) => m.prazo && m.prazo <= somarDias(hoje, 1) && m.status !== 'concluida'

// Ordem sugerida para o dia: emergências, prazo mais perto, quadrante da Matriz, rank
const PESO_RANK = { S: 0, A: 1, B: 2, C: 3 }
export function ordemDoDia(missoes) {
  return [...missoes].sort(
    (a, b) =>
      (b.emergencia ? 1 : 0) - (a.emergencia ? 1 : 0) ||
      (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') ||
      QUADRANTES[quadrante(a)].ordem - QUADRANTES[quadrante(b)].ordem ||
      PESO_RANK[a.rank] - PESO_RANK[b.rank] ||
      (a.ordem ?? 0) - (b.ordem ?? 0)
  )
}
