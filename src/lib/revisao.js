// Revisão da semana: números, empacadas, pedidos, caixa, diário, planejamento e foco da semana.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache } from './offline.js'
import { avisarTodos, ouvirMudancas } from './canal.js'
import { formatarDuracao, hojeISO, somarDias } from './tempo.js'
import { CONTEXTOS } from './contextos.js'

export const PREFS_REVISAO_PADRAO = { revisao_ativo: true, revisao_dia: 0, revisao_hora: '18:00' }
export const NOMES_DIA_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
export const ADIADA_EMPACADA = 3
export const ABRIR_REVISAO = 'abrir-revisao'

const diaDaSemana = (dia) => {
  const [a, m, d] = dia.split('-').map(Number)
  return new Date(a, m - 1, d).getDay()
}

// Segunda-feira da semana que a revisão olha: a atual; na segunda-feira, a que acabou de passar
export function semanaRevisada(hoje = hojeISO()) {
  const dow = diaDaSemana(hoje)
  const segunda = somarDias(hoje, -((dow + 6) % 7))
  return dow === 1 ? somarDias(segunda, -7) : segunda
}

// Os 7 dias que a revisão ajuda a planejar: a semana seguinte (nunca antes de hoje)
export function diasDoPlanejamento(semana, hoje = hojeISO()) {
  let inicio = somarDias(semana, 7)
  if (inicio < hoje) inicio = hoje
  return Array.from({ length: 7 }, (_, i) => somarDias(inicio, i))
}

// ---------- preferências do lembrete ----------
export function prefsRevisaoGuardadas() {
  return { ...PREFS_REVISAO_PADRAO, ...(lerCache('prefs-revisao', {}) ?? {}) }
}

async function carregarPrefsRevisao() {
  const { data, error } = await supabase.from('preferencias').select('revisao_ativo, revisao_dia, revisao_hora').maybeSingle()
  if (error || !data) return prefsRevisaoGuardadas()
  const prefs = { revisao_ativo: data.revisao_ativo, revisao_dia: data.revisao_dia, revisao_hora: String(data.revisao_hora).slice(0, 5) }
  gravarCache('prefs-revisao', prefs)
  return prefs
}

// ---------- revisões feitas ----------
export function useRevisoes() {
  const [revisoes, setRevisoes] = useState(() => lerCache('revisoes', []) ?? [])
  const [prefs, setPrefs] = useState(prefsRevisaoGuardadas)
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    if (!navigator.onLine) return setCarregando(false)
    const { data, error } = await supabase
      .from('revisoes_semana')
      .select('semana, foco_semana, resumo, concluida_em')
      .order('semana', { ascending: false })
      .limit(30)
    if (!error) {
      setRevisoes(data)
      gravarCache('revisoes', data)
    }
    setCarregando(false)
  }, [])

  useEffect(() => {
    carregar()
    carregarPrefsRevisao().then(setPrefs)
    return ouvirMudancas((tipo) => {
      if (tipo !== 'revisao') return
      carregar()
      setPrefs(prefsRevisaoGuardadas())
    })
  }, [carregar])

  const semana = semanaRevisada()
  const hoje = hojeISO()
  // Foco da semana: o da revisão mais recente, por até 10 dias
  const recente = revisoes.find((r) => r.foco_semana && new Date(r.concluida_em) >= new Date(Date.now() - 10 * 86_400_000))

  return {
    revisoes,
    prefs,
    carregando,
    semana,
    feita: revisoes.some((r) => r.semana === semana),
    focoDaSemana: recente?.foco_semana ?? null,
    // Hoje é o dia (e já passou da hora) da revisão, ou é segunda e a semana passada ficou sem revisão
    naHora: (() => {
      if (!prefs.revisao_ativo || revisoes.some((r) => r.semana === semana)) return false
      const agora = new Date()
      const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
      const dow = diaDaSemana(hoje)
      return (dow === prefs.revisao_dia && hora >= prefs.revisao_hora) || dow === 1
    })(),
    salvarPrefs: async (campos) => {
      const { error } = await supabase.from('preferencias').upsert(campos)
      if (error) throw new Error(navigator.onLine ? error.message : 'Sem internet: as preferências precisam de conexão para salvar.')
      const novas = { ...prefs, ...campos, revisao_hora: String(campos.revisao_hora ?? prefs.revisao_hora).slice(0, 5) }
      gravarCache('prefs-revisao', novas)
      setPrefs(novas)
      avisarTodos('revisao')
    },
    // Devolve { xp, confirmado }
    concluir: async (semanaRev, foco, resumo) => {
      const linha = { semana: semanaRev, foco_semana: foco?.trim() || null, resumo, concluida_em: new Date().toISOString() }
      const novas = [linha, ...revisoes.filter((r) => r.semana !== semanaRev)]
      setRevisoes(novas)
      gravarCache('revisoes', novas)
      const r = await executar('concluir_revisao', { semana: semanaRev, foco: linha.foco_semana, resumo })
      avisarTodos('revisao')
      return { xp: r.enviado ? (r.data ?? 0) : 0, confirmado: r.enviado }
    }
  }
}

// ---------- dados da revisão (precisa de internet) ----------
export async function carregarDadosRevisao(semana) {
  if (!navigator.onLine) throw new Error('Sem internet: a revisão da semana precisa de conexão.')
  const dias = diasDoPlanejamento(semana)
  const abertas = () => supabase.from('missoes').select('*, subtarefas(id, feita)').neq('status', 'concluida').eq('na_caixa', false)
  const [numeros, empacadas, pedidos, quadro, agenda, diario] = await Promise.all([
    supabase.rpc('numeros_semana', { p_segunda: semana }),
    abertas().gte('adiada_vezes', ADIADA_EMPACADA).order('adiada_vezes', { ascending: false }),
    abertas().not('pedido_por', 'is', null).order('criada_em', { ascending: true }),
    abertas().is('data_planejada', null).order('prazo', { ascending: true, nullsFirst: false }).order('criada_em', { ascending: true }),
    supabase
      .from('missoes')
      .select('id, titulo, rank, emergencia, recorrencia_id, data_planejada, status, contexto, estimativa_min')
      .gte('data_planejada', dias[0])
      .lte('data_planejada', dias[6]),
    supabase.from('diario').select('dia, fiz, travei, amanha').gte('dia', semana).lte('dia', somarDias(semana, 6)).order('dia')
  ])
  const erro = [numeros, empacadas, pedidos, quadro, agenda, diario].find((r) => r.error)?.error
  if (erro) throw new Error(erro.message)
  return {
    dias,
    numeros: numeros.data ?? {},
    empacadas: empacadas.data,
    pedidos: pedidos.data,
    quadro: quadro.data,
    agenda: agenda.data,
    diario: diario.data
  }
}

// Linhas da tabela de números: um contexto por linha, com a semana anterior ao lado
export function linhasDosNumeros(numeros) {
  const atual = numeros.atual ?? {}
  const anterior = numeros.anterior ?? {}
  const contextos = [...CONTEXTOS, 'Sem contexto'].filter(
    (c) => CONTEXTOS.includes(c) || atual.concluidas?.[c] || anterior.concluidas?.[c] || atual.foco?.[c] || anterior.foco?.[c]
  )
  return contextos.map((c) => ({
    contexto: c,
    concluidas: atual.concluidas?.[c] ?? 0,
    concluidasAntes: anterior.concluidas?.[c] ?? 0,
    foco: atual.foco?.[c] ?? 0,
    focoAntes: anterior.foco?.[c] ?? 0
  }))
}

export function totaisDosNumeros(numeros) {
  const soma = (o) => Object.values(o ?? {}).reduce((s, v) => s + v, 0)
  return {
    concluidas: soma(numeros.atual?.concluidas),
    concluidasAntes: soma(numeros.anterior?.concluidas),
    foco: soma(numeros.atual?.foco),
    focoAntes: soma(numeros.anterior?.foco),
    tempo: numeros.atual?.tempo ?? 0,
    xp: numeros.atual?.xp ?? 0,
    xpAntes: numeros.anterior?.xp ?? 0
  }
}

// Texto simples para copiar e mandar
export function textoDaRevisao({ semana, dados, foco }) {
  const t = totaisDosNumeros(dados.numeros)
  const fim = somarDias(semana, 6)
  const br = (d) => d.split('-').reverse().slice(0, 2).join('/')
  const partes = [
    `Revisão da semana ${br(semana)} a ${br(fim)}`,
    `Concluídas: ${t.concluidas} missões (semana anterior: ${t.concluidasAntes})` +
      (t.foco ? ` · Foco: ${formatarDuracao(t.foco)}` : '') +
      ` · XP: +${t.xp}`,
    linhasDosNumeros(dados.numeros)
      .filter((l) => l.concluidas || l.foco)
      .map((l) => `- ${l.contexto}: ${l.concluidas} concluídas${l.foco ? `, ${formatarDuracao(l.foco)} de foco` : ''}`)
      .join('\n')
  ]
  if (dados.pedidos.length) {
    const porNome = {}
    for (const m of dados.pedidos) (porNome[m.pedido_por] ??= []).push(m.titulo)
    partes.push(`Pedidos em aberto:\n${Object.entries(porNome).map(([n, l]) => `- ${n}: ${l.join('; ')}`).join('\n')}`)
  }
  const travei = dados.diario.filter((e) => e.travei?.trim())
  if (travei.length) partes.push(`Onde travei:\n${travei.map((e) => `- ${e.travei.trim()}`).join('\n')}`)
  if (foco?.trim()) partes.push(`Foco da próxima semana: ${foco.trim()}`)
  return partes.filter(Boolean).join('\n\n')
}
