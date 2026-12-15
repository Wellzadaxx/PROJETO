// Diário de bordo: uma entrada por dia (o que fiz, onde travei, amanhã começo por).
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache } from './offline.js'
import { avisarTodos, ouvirMudancas } from './canal.js'
import { formatarDuracao, hojeISO, somarDias } from './tempo.js'

export const PREFS_DIARIO_PADRAO = { diario_ativo: true, diario_hora: '18:00' }
export const DIAS_PARA_TRAS = 7
// Evento (entre janelas) para abrir o diário de hoje na janela principal
export const ABRIR_DIARIO = 'abrir-diario'

const temTexto = (e) => Boolean(e && (e.fiz?.trim() || e.travei?.trim() || e.amanha?.trim()))
export const entradaPreenchida = temTexto

// ---------- preferências do lembrete ----------
export function prefsDiarioGuardadas() {
  return { ...PREFS_DIARIO_PADRAO, ...(lerCache('prefs-diario', {}) ?? {}) }
}

export async function carregarPrefsDiario() {
  const { data, error } = await supabase.from('preferencias').select('diario_ativo, diario_hora').maybeSingle()
  if (error || !data) return prefsDiarioGuardadas()
  const prefs = { diario_ativo: data.diario_ativo, diario_hora: String(data.diario_hora).slice(0, 5) }
  gravarCache('prefs-diario', prefs)
  return prefs
}

export async function salvarPrefsDiario(campos) {
  const { error } = await supabase.from('preferencias').upsert(campos)
  if (error) throw new Error(navigator.onLine ? error.message : 'Sem internet: as preferências precisam de conexão para salvar.')
  const novas = { ...prefsDiarioGuardadas(), ...campos, diario_hora: String(campos.diario_hora ?? prefsDiarioGuardadas().diario_hora).slice(0, 5) }
  gravarCache('prefs-diario', novas)
  avisarTodos('diario')
  return novas
}

// ---------- entradas ----------
export function useDiario() {
  const [entradas, setEntradas] = useState(() => lerCache('diario', []) ?? [])
  const [prefs, setPrefs] = useState(prefsDiarioGuardadas)
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    if (!navigator.onLine) {
      setEntradas(lerCache('diario', []) ?? [])
      return setCarregando(false)
    }
    const { data, error } = await supabase
      .from('diario')
      .select('dia, fiz, travei, amanha, atualizado_em')
      .order('dia', { ascending: false })
      .limit(180)
    if (!error) {
      setEntradas(data)
      gravarCache('diario', data)
    }
    setCarregando(false)
  }, [])

  useEffect(() => {
    carregar()
    carregarPrefsDiario().then(setPrefs)
    const parar = ouvirMudancas((tipo) => {
      if (tipo !== 'diario') return
      carregar()
      setPrefs(prefsDiarioGuardadas())
    })
    window.addEventListener('online', carregar)
    return () => {
      parar()
      window.removeEventListener('online', carregar)
    }
  }, [carregar])

  const porDia = Object.fromEntries(entradas.map((e) => [e.dia, e]))
  const hoje = hojeISO()
  // "Amanhã começo por" mais recente de antes de hoje (até 3 dias atrás: depois disso perdeu o sentido)
  const recado = entradas.find((e) => e.dia < hoje && e.dia >= somarDias(hoje, -3) && e.amanha?.trim()) ?? null

  return {
    entradas: entradas.filter(temTexto),
    porDia,
    hoje: porDia[hoje] ?? null,
    escritoHoje: temTexto(porDia[hoje]),
    recado,
    prefs,
    carregando,
    carregar,
    salvarPrefs: async (campos) => setPrefs(await salvarPrefsDiario(campos)),
    // Devolve { xp, confirmado }
    salvar: async (dia, { fiz, travei, amanha }) => {
      const linha = { dia, fiz: fiz?.trim() || null, travei: travei?.trim() || null, amanha: amanha?.trim() || null, atualizado_em: new Date().toISOString() }
      if (!temTexto(linha)) throw new Error('Escreva pelo menos um dos três campos.')
      const novas = [linha, ...entradas.filter((e) => e.dia !== dia)].sort((a, b) => (a.dia < b.dia ? 1 : -1))
      setEntradas(novas)
      gravarCache('diario', novas)
      const r = await executar('salvar_diario', linha)
      avisarTodos('diario')
      // Sem internet: o XP (+5 na primeira vez do dia) é confirmado quando a fila subir
      return { xp: r.enviado ? (r.data ?? 0) : 0, confirmado: r.enviado }
    }
  }
}

// ---------- "O que fiz" pré-preenchido ----------
// Missões concluídas no dia (com o tempo) e o tempo de foco
export async function sugestaoDoDia(dia, missoesLocais = []) {
  const linhas = []
  let foco = { seg: 0, focos: 0 }
  if (navigator.onLine) {
    const inicio = new Date(`${dia}T00:00:00-03:00`).toISOString()
    const fim = new Date(`${somarDias(dia, 1)}T00:00:00-03:00`).toISOString()
    const [m, s] = await Promise.all([
      supabase.from('missoes').select('titulo, tempo_gasto_seg').eq('status', 'concluida').gte('concluida_em', inicio).lt('concluida_em', fim).order('concluida_em'),
      supabase.from('sessoes_tempo').select('inicio, fim, completa').eq('foco', true).gte('inicio', inicio).lt('inicio', fim).not('fim', 'is', null)
    ])
    for (const x of m.data ?? []) linhas.push(`- ${x.titulo}${x.tempo_gasto_seg >= 60 ? ` (${formatarDuracao(x.tempo_gasto_seg)})` : ''}`)
    for (const x of s.data ?? []) {
      foco.seg += (new Date(x.fim) - new Date(x.inicio)) / 1000
      if (x.completa) foco.focos += 1
    }
  } else {
    for (const x of missoesLocais.filter((x) => x.status === 'concluida')) linhas.push(`- ${x.titulo}`)
  }
  if (foco.seg >= 60) linhas.push(`- Foco: ${formatarDuracao(foco.seg)}${foco.focos ? ` em ${foco.focos} ${foco.focos === 1 ? 'foco' : 'focos'}` : ''}`)
  return linhas.join('\n')
}

// ---------- resumo em texto simples ----------
const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
export function rotuloDia(dia) {
  const [a, m, d] = dia.split('-').map(Number)
  const data = new Date(a, m - 1, d)
  return `${NOMES_DIA[data.getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

export function textoDoDia(e) {
  const partes = [`Diário de bordo · ${rotuloDia(e.dia)}`]
  if (e.fiz?.trim()) partes.push(`O que fiz:\n${e.fiz.trim()}`)
  if (e.travei?.trim()) partes.push(`Onde travei:\n${e.travei.trim()}`)
  if (e.amanha?.trim()) partes.push(`Próximo passo: ${e.amanha.trim()}`)
  return partes.join('\n\n')
}

// Segunda-feira da semana do dia
export function inicioDaSemana(dia = hojeISO()) {
  const [a, m, d] = dia.split('-').map(Number)
  const dow = new Date(a, m - 1, d).getDay()
  return somarDias(dia, -((dow + 6) % 7))
}

export function textoDaSemana(entradas, dia = hojeISO()) {
  const seg = inicioDaSemana(dia)
  const daSemana = entradas.filter((e) => e.dia >= seg && e.dia <= somarDias(seg, 6) && temTexto(e)).sort((a, b) => (a.dia > b.dia ? 1 : -1))
  if (!daSemana.length) return ''
  return [`Resumo da semana (${rotuloDia(seg)} a ${rotuloDia(somarDias(seg, 6))})`, ...daSemana.map(textoDoDia)].join('\n\n———\n\n')
}
