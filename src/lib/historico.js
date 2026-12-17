// Histórico: missões concluídas num período, para rever o que foi feito.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { lerCache, gravarCache } from './offline.js'
import { diaDaSemana, formatarDuracao, hojeISO, somarDias, dataCurta, dataHoraCurta } from './tempo.js'

export const PERIODOS = [
  { valor: 'hoje', nome: 'Hoje' },
  { valor: 'ontem', nome: 'Ontem' },
  { valor: 'semana', nome: 'Esta semana' },
  { valor: 'semana-passada', nome: 'Semana passada' },
  { valor: 'mes', nome: 'Este mês' },
  { valor: '30', nome: 'Últimos 30 dias' },
  { valor: 'personalizado', nome: 'Escolher datas' }
]

// Período -> { de, ate } (datas AAAA-MM-DD, as duas incluídas)
export function intervaloDoPeriodo(periodo, de, ate, hoje = hojeISO()) {
  const segunda = somarDias(hoje, -((diaDaSemana(hoje) + 6) % 7))
  switch (periodo) {
    case 'hoje':
      return { de: hoje, ate: hoje }
    case 'ontem': {
      const o = somarDias(hoje, -1)
      return { de: o, ate: o }
    }
    case 'semana':
      return { de: segunda, ate: hoje }
    case 'semana-passada':
      return { de: somarDias(segunda, -7), ate: somarDias(segunda, -1) }
    case 'mes':
      return { de: `${hoje.slice(0, 8)}01`, ate: hoje }
    case '30':
      return { de: somarDias(hoje, -29), ate: hoje }
    case '90':
      return { de: somarDias(hoje, -89), ate: hoje }
    default: {
      // Personalizado: aceita as datas em qualquer ordem
      const a = de || hoje
      const b = ate || a
      return a <= b ? { de: a, ate: b } : { de: b, ate: a }
    }
  }
}

const CAMPOS =
  'id, titulo, rank, grupo, contexto, pedido_por, emergencia, recorrencia_id, concluida_em, tempo_gasto_seg, estimativa_min, focos_feitos, notas, prazo, subtarefas(id, titulo, feita, ordem), xp_log(quantidade, origem)'

export function useHistorico(de, ate) {
  const chave = `historico-${de}-${ate}`
  const [missoes, setMissoes] = useState(() => lerCache(chave, null))
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(null)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro(null)
    if (!navigator.onLine) {
      // Sem internet: fica com o que já estava guardado neste aparelho
      setErro('Sem internet: mostrando o que já estava salvo neste aparelho.')
      setCarregando(false)
      return
    }
    const inicio = new Date(`${de}T00:00:00-03:00`).toISOString()
    const fim = new Date(`${somarDias(ate, 1)}T00:00:00-03:00`).toISOString()
    const { data, error } = await supabase
      .from('missoes')
      .select(CAMPOS)
      .eq('status', 'concluida')
      .gte('concluida_em', inicio)
      .lt('concluida_em', fim)
      .order('concluida_em', { ascending: false })
      .limit(1000)
    if (error) {
      const guardado = lerCache(chave, null)
      if (guardado) setMissoes(guardado)
      setErro(navigator.onLine ? 'Não foi possível carregar o histórico.' : 'Sem internet: mostrando o que já estava salvo neste aparelho.')
    } else {
      setMissoes(data)
      // Guarda só períodos pequenos (o resto volta a carregar quando houver internet)
      if (data.length <= 300) gravarCache(chave, data)
    }
    setCarregando(false)
  }, [de, ate, chave])

  useEffect(() => {
    setMissoes(lerCache(chave, null))
    carregar()
    // Voltou a internet: atualiza
    window.addEventListener('online', carregar)
    return () => window.removeEventListener('online', carregar)
  }, [carregar, chave])

  return { missoes: missoes ?? [], carregando, erro, carregar }
}

export const xpDaMissao = (m) => (m.xp_log ?? []).filter((x) => x.origem === 'missao').reduce((s, x) => s + x.quantidade, 0)
export const diaDaConclusao = (m) => hojeISO(new Date(m.concluida_em))
export const horaDaConclusao = (m) => dataHoraCurta(m.concluida_em).split(' ').pop()

// Agrupa por dia de conclusão (mais recente primeiro)
export function porDia(missoes) {
  const dias = new Map()
  for (const m of missoes) {
    const d = diaDaConclusao(m)
    if (!dias.has(d)) dias.set(d, [])
    dias.get(d).push(m)
  }
  return [...dias.entries()].sort(([a], [b]) => (a < b ? 1 : -1)).map(([dia, lista]) => ({ dia, missoes: lista }))
}

export function totais(missoes) {
  return {
    quantidade: missoes.length,
    xp: missoes.reduce((s, m) => s + xpDaMissao(m), 0),
    tempo: missoes.reduce((s, m) => s + (m.tempo_gasto_seg ?? 0), 0)
  }
}

// Texto para colar (ex.: mandar para quem pediu ou para o chefe)
export function textoDoHistorico(missoes, de, ate) {
  const titulo = de === ate ? `Concluído em ${dataCurta(de)}` : `Concluído de ${dataCurta(de)} a ${dataCurta(ate)}`
  const linhas = [titulo]
  for (const { dia, missoes: lista } of porDia(missoes).reverse()) {
    if (de !== ate) linhas.push('', dataCurta(dia))
    const grupos = new Map()
    for (const m of lista) {
      const g = m.grupo?.trim() || ''
      if (!grupos.has(g)) grupos.set(g, [])
      grupos.get(g).push(m)
    }
    const ordenados = [...grupos.entries()].sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b, 'pt-BR')))
    for (const [g, ms] of ordenados) {
      if (ordenados.length > 1 || g) linhas.push(`${g || 'Sem grupo'}:`)
      for (const m of [...ms].reverse()) linhas.push(`- ${m.titulo}`)
    }
  }
  const t = totais(missoes)
  linhas.push('', `Total: ${t.quantidade} ${t.quantidade === 1 ? 'missão' : 'missões'}${t.tempo >= 60 ? ` · ${formatarDuracao(t.tempo)} de cronômetro` : ''}`)
  return linhas.join('\n')
}
