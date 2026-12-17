// Fase 7: ouro, recompensas, conquistas e chefão da semana
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { gravarCache, lerCache } from './offline.js'
import { avisarTodos, ouvirMudancas } from './canal.js'
import { hojeISO, somarDias, diaDaSemana } from './tempo.js'

export const OURO_POR_RANK = { S: 20, A: 10, B: 5, C: 2 }
export const segundaDaSemana = (dia = hojeISO()) => somarDias(dia, -((diaDaSemana(dia) + 6) % 7))

function useCarregado(chave, buscar, tipos) {
  const [dados, setDados] = useState(() => lerCache(chave, null))
  const [carregando, setCarregando] = useState(true)
  const carregar = useCallback(async () => {
    if (!navigator.onLine) return setCarregando(false)
    const r = await buscar()
    if (!r.error) {
      setDados(r.data)
      gravarCache(chave, r.data)
    }
    setCarregando(false)
    return r.data
  }, [chave, buscar])
  useEffect(() => {
    carregar()
    return ouvirMudancas((tipo) => tipos.includes(tipo) && carregar())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregar])
  return { dados, carregando, carregar }
}

const buscarSaldo = () => supabase.rpc('saldo_ouro')
export function useOuro() {
  const { dados, carregar } = useCarregado('ouro', buscarSaldo, ['ouro', 'missoes', 'habitos', 'planejamento'])
  return { saldo: dados?.saldo ?? 0, ganho: dados?.ganho ?? 0, gasto: dados?.gasto ?? 0, hoje: dados?.hoje ?? 0, carregar }
}

const buscarRecompensas = async () => {
  const [r, c] = await Promise.all([
    supabase.from('recompensas').select('*').eq('arquivada', false).order('preco'),
    supabase.from('compras').select('*').order('criado_em', { ascending: false }).limit(15)
  ])
  if (r.error || c.error) return { error: r.error ?? c.error }
  return { data: { recompensas: r.data, compras: c.data } }
}
export function useRecompensas() {
  const { dados, carregando, carregar } = useCarregado('recompensas', buscarRecompensas, ['recompensas'])
  const erro = (e) => new Error(navigator.onLine ? e.message.replace(/^.*?: /, '') : 'Sem internet: a loja precisa de conexão.')
  const depois = async () => {
    await carregar()
    avisarTodos('recompensas')
    avisarTodos('ouro')
  }
  return {
    carregando,
    recompensas: dados?.recompensas ?? [],
    compras: dados?.compras ?? [],
    salvar: async ({ nome, preco, icone }, id = null) => {
      const campos = { nome: nome.trim().slice(0, 60), preco: Math.max(1, Math.min(100000, Math.round(Number(preco) || 0))), icone: icone?.trim() ? [...icone.trim()].slice(0, 2).join('') : null }
      const { error } = id ? await supabase.from('recompensas').update(campos).eq('id', id) : await supabase.from('recompensas').insert(campos)
      if (error) throw erro(error)
      await depois()
    },
    arquivar: async (r) => {
      const { error } = await supabase.from('recompensas').update({ arquivada: true }).eq('id', r.id)
      if (error) throw erro(error)
      await depois()
    },
    comprar: async (r) => {
      const { data, error } = await supabase.rpc('comprar_recompensa', { p_recompensa: r.id })
      if (error) throw erro(error)
      await depois()
      return data
    },
    desfazer: async (compraId) => {
      const { error } = await supabase.rpc('desfazer_compra', { p_compra: compraId })
      if (error) throw erro(error)
      await depois()
    }
  }
}

const buscarConquistas = () => supabase.rpc('lista_conquistas')
export function useConquistas() {
  const { dados, carregar } = useCarregado('conquistas', buscarConquistas, ['conquistas'])
  return {
    lista: dados ?? [],
    carregar,
    // Registra as que foram alcançadas agora e devolve as novas
    verificar: async () => {
      if (!navigator.onLine) return []
      const { data, error } = await supabase.rpc('verificar_conquistas')
      if (error || !data?.length) return []
      await carregar()
      avisarTodos('conquistas')
      avisarTodos('ouro')
      return data
    }
  }
}

const buscarChefao = async () => {
  const semana = segundaDaSemana()
  const { data, error } = await supabase
    .from('chefoes')
    .select('semana, derrotado_em, missao:missoes(id, titulo, rank, status, grupo, subtarefas(id, feita))')
    .eq('semana', semana)
    .maybeSingle()
  return { data: data ?? { semana, vazio: true }, error }
}
export function useChefao() {
  const { dados, carregando, carregar } = useCarregado('chefao', buscarChefao, ['chefao', 'missoes', 'passos'])
  const [candidatas, setCandidatas] = useState([])
  const semanaAtual = segundaDaSemana()
  const chefe = dados && dados.semana === semanaAtual && !dados.vazio ? dados : null
  return {
    carregando,
    carregar,
    chefe,
    candidatas,
    buscarCandidatas: async () => {
      const { data } = await supabase
        .from('missoes')
        .select('id, titulo, rank, data_planejada')
        .in('rank', ['S', 'A'])
        .neq('status', 'concluida')
        .eq('na_caixa', false)
        .order('data_planejada', { ascending: true, nullsFirst: false })
        .limit(200)
      // Primeiro as desta semana (as de hoje no topo), depois S antes de A, depois as mais próximas
      const fim = somarDias(semanaAtual, 6)
      const hoje = hojeISO()
      const peso = (m) => (m.data_planejada === hoje ? 0 : m.data_planejada && m.data_planejada >= semanaAtual && m.data_planejada <= fim ? 1 : 2)
      setCandidatas((data ?? []).sort((x, y) => peso(x) - peso(y) || (x.rank === y.rank ? 0 : x.rank === 'S' ? -1 : 1)).slice(0, 40))
    },
    definir: async (missaoId) => {
      const { error } = await supabase.rpc('definir_chefao', { p_missao: missaoId })
      if (error) throw new Error(navigator.onLine ? error.message : 'Sem internet: escolher o chefão precisa de conexão.')
      await carregar()
      avisarTodos('chefao')
    }
  }
}

// Vida do chefão: passos que faltam (sem passos, 100% até concluir)
export function vidaDoChefao(missao) {
  if (!missao || missao.status === 'concluida') return 0
  const passos = missao.subtarefas ?? []
  if (!passos.length) return 100
  return Math.round((passos.filter((p) => !p.feita).length / passos.length) * 100)
}
