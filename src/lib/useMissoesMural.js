import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase.js'
import { ehErroDeRede, gravarCache, lerCache } from './offline.js'
import { avisarTodos, ouvirMudancas } from './canal.js'
import { LIMITES, cabeNoDia, usoDoDia } from './prioridade.js'
import { hojeISO, nomeDoDiaFrase } from './tempo.js'

const SEM_INTERNET = 'Sem internet: mexer nas missões precisa de conexão.'

// Missões que o Mural mostra: todas as abertas (para o painel) + as ligadas a este mural,
// mesmo já concluídas (para o cartão mostrar o selo). Ficam sempre atualizadas.
export function useMissoesMural(idsLigados) {
  const cache = lerCache('missoes-mural')
  const [lista, setLista] = useState(cache ?? [])
  const [carregando, setCarregando] = useState(!cache)
  // Missões ligadas que não existem mais (apagadas em outra tela ou aparelho)
  const [ausentes, setAusentes] = useState([])
  const chaveIds = [...new Set(idsLigados)].sort().join(',')

  const carregar = useCallback(async () => {
    const ids = chaveIds ? chaveIds.split(',') : []
    const [abertas, ligadas] = await Promise.all([
      supabase.from('missoes').select('*, subtarefas(id, feita)').neq('status', 'concluida').eq('na_caixa', false),
      ids.length ? supabase.from('missoes').select('*, subtarefas(id, feita)').in('id', ids) : Promise.resolve({ data: [], error: null })
    ])
    if (!abertas.error && !ligadas.error) {
      const porId = new Map()
      for (const m of [...abertas.data, ...ligadas.data]) porId.set(m.id, m)
      const tudo = [...porId.values()]
      setLista(tudo)
      setAusentes(ids.filter((id) => !porId.has(id)))
      gravarCache('missoes-mural', tudo)
    }
    setCarregando(false)
  }, [chaveIds])

  useEffect(() => {
    carregar()
    const parar = ouvirMudancas((tipo) => tipo === 'missoes' && carregar())
    // Volta para a janela ou a cada minuto: confere se algo mudou (ex.: concluída pelo celular)
    const aoFocar = () => carregar()
    window.addEventListener('focus', aoFocar)
    const intervalo = setInterval(carregar, 60000)
    return () => {
      parar()
      window.removeEventListener('focus', aoFocar)
      clearInterval(intervalo)
    }
  }, [carregar])

  const porId = useMemo(() => Object.fromEntries(lista.map((m) => [m.id, m])), [lista])
  return { lista, porId, carregando, ausentes, carregar }
}

async function confirmar(promessa) {
  if (!navigator.onLine) throw new Error(SEM_INTERNET)
  const { data, error } = await promessa
  if (error) throw new Error(ehErroDeRede(error) ? SEM_INTERNET : error.message)
  avisarTodos('missoes')
  return data
}

// Salva a edição de uma missão aberta pelo Mural, respeitando o limite do dia do dia escolhido.
// Devolve true ou uma mensagem de erro (como as outras telas).
export async function salvarMissaoDoMural(original, campos) {
  try {
    const dia = campos.data_planejada
    if (original.status === 'em_andamento' && dia !== original.data_planejada) {
      return 'Essa missão está em andamento: pause antes de mudar o dia.'
    }
    const mudouDia = dia !== original.data_planejada
    const mudouRank = campos.rank !== original.rank
    if (dia && !campos.emergencia && !original.recorrencia_id && (mudouDia || mudouRank)) {
      if (!navigator.onLine) return SEM_INTERNET
      const { data, error } = await supabase
        .from('missoes')
        .select('id, rank, emergencia, recorrencia_id, estimativa_min')
        .eq('data_planejada', dia)
        .neq('id', original.id)
      if (error) return error.message
      const uso = usoDoDia(data)
      if (!cabeNoDia(campos.rank, false, uso)) {
        const quando = dia === hojeISO() ? 'Hoje' : nomeDoDiaFrase(dia)
        return `${quando} já está cheio no rank ${campos.rank} (${uso[campos.rank]}/${LIMITES[campos.rank]}). Escolha outro dia ou deixe sem dia.`
      }
    }
    await confirmar(supabase.from('missoes').update(campos).eq('id', original.id))
    return true
  } catch (e) {
    return e.message
  }
}

export async function apagarMissaoDoMural(id) {
  await confirmar(supabase.from('missoes').delete().eq('id', id))
}

// Cria uma missão no Quadro (sem dia) a partir do texto de uma nota ou forma
export async function criarMissaoDoTexto(texto, contexto) {
  const linhas = (texto || '').trim().split('\n')
  const titulo = (linhas[0] || 'Nova missão').trim().slice(0, 200)
  const notas = linhas.slice(1).join('\n').trim().slice(0, 2000) || null
  return confirmar(
    supabase
      .from('missoes')
      .insert({ titulo, notas, rank: 'C', contexto: contexto || null, importante: true, urgente: false, emergencia: false, data_planejada: null, ordem: 0 })
      .select()
      .single()
  )
}
