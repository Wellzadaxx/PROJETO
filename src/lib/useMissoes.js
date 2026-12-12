import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase.js'
import { amanhaISO, hojeISO } from './tempo.js'

// Carrega as missões do dia e expõe as ações (criar, iniciar, pausar, concluir…).
export function useMissoes() {
  const [missoes, setMissoes] = useState([])
  const [sessaoAberta, setSessaoAberta] = useState(null) // { missao_id, inicio }
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const hoje = hojeISO()
    const inicioDoDia = `${hoje}T00:00:00-03:00`
    // Passa pendentes de dias anteriores para hoje e cria as Missões Diárias
    const preparo = await supabase.rpc('preparar_dia', { p_hoje: hoje })
    if (preparo.error) console.warn('preparar_dia:', preparo.error.message)
    const [resMissoes, resSessao] = await Promise.all([
      supabase
        .from('missoes')
        .select('*, recorrencia:recorrencias(horario_limite, dias_semana)')
        // Hoje + pendentes de dias anteriores + concluídas hoje
        .or(
          `data_planejada.eq.${hoje},` +
            `and(status.neq.concluida,data_planejada.lt.${hoje},recorrencia_id.is.null),` +
            `and(status.eq.concluida,concluida_em.gte."${inicioDoDia}")`
        )
        .order('ordem', { ascending: true })
        .order('criada_em', { ascending: true }),
      supabase.from('sessoes_tempo').select('missao_id, inicio').is('fim', null).limit(1)
    ])
    if (resMissoes.error) {
      setErro(resMissoes.error.message)
    } else {
      setErro('')
      setMissoes(resMissoes.data)
    }
    if (!resSessao.error) setSessaoAberta(resSessao.data[0] ?? null)
    setCarregando(false)
  }, [])

  // Recarrega ao abrir, ao voltar para a aba/app e a cada minuto,
  // assim o que você fez no celular aparece no PC (e vice-versa).
  useEffect(() => {
    carregar()
    const aoVoltar = () => document.visibilityState === 'visible' && carregar()
    window.addEventListener('focus', carregar)
    document.addEventListener('visibilitychange', aoVoltar)
    const intervalo = setInterval(carregar, 60_000)
    return () => {
      window.removeEventListener('focus', carregar)
      document.removeEventListener('visibilitychange', aoVoltar)
      clearInterval(intervalo)
    }
  }, [carregar])

  async function executar(promessa) {
    const { error } = await promessa
    if (error) throw new Error(error.message)
    await carregar()
  }

  const acoes = {
    adicionar: async ({ titulo, rank, emergencia, importante, urgente, contexto, data_planejada }) => {
      const maiorOrdem = missoes.reduce((max, m) => Math.max(max, m.ordem), 0)
      await executar(
        supabase.from('missoes').insert({
          titulo,
          rank,
          emergencia,
          importante,
          urgente,
          contexto: contexto || null,
          data_planejada: data_planejada || hojeISO(),
          ordem: maiorOrdem + 1
        })
      )
    },
    salvar: (id, campos) => executar(supabase.from('missoes').update(campos).eq('id', id)),
    excluir: (id) => executar(supabase.from('missoes').delete().eq('id', id)),
    iniciar: (id) => executar(supabase.rpc('iniciar_missao', { p_id: id })),
    pausar: (id) => executar(supabase.rpc('pausar_missao', { p_id: id })),
    // Devolve o XP ganho
    concluir: async (id) => {
      const { data, error } = await supabase.rpc('concluir_missao', { p_id: id })
      if (error) throw new Error(error.message)
      await carregar()
      return data ?? 0
    },
    reabrir: (id) => executar(supabase.rpc('reabrir_missao', { p_id: id })),
    adiarParaAmanha: (id) => executar(supabase.from('missoes').update({ data_planejada: amanhaISO() }).eq('id', id)),
    // Salva a nova ordem. Atualiza a tela na hora e depois confirma no banco.
    reordenar: async (idsEmOrdem) => {
      const posicao = new Map(idsEmOrdem.map((id, i) => [id, i + 1]))
      setMissoes((atual) =>
        [...atual]
          .map((m) => (posicao.has(m.id) ? { ...m, ordem: posicao.get(m.id) } : m))
          .sort((a, b) => a.ordem - b.ordem)
      )
      await executar(supabase.rpc('reordenar_missoes', { p_ids: idsEmOrdem }))
    }
  }

  const grupos = useMemo(() => {
    const emAndamento = missoes.find((m) => m.status === 'em_andamento') ?? null
    const abertas = missoes.filter((m) => m.status === 'pendente' || m.status === 'pausada')
    return {
      emAndamento,
      emergencias: abertas.filter((m) => m.emergencia),
      proximas: abertas.filter((m) => !m.emergencia),
      concluidas: missoes.filter((m) => m.status === 'concluida')
    }
  }, [missoes])

  return { missoes, ...grupos, sessaoAberta, carregando, erro, carregar, acoes }
}
