import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase.js'
import { hojeISO } from './tempo.js'
import { ordemDoQuadro, usoDoDia } from './prioridade.js'
import { ehErroDeRede, gravarCache, lerCache } from './offline.js'
import { avisarMudanca, ouvirMudancas } from './canal.js'

// Quadro de Missões: tudo o que ainda não tem dia (data_planejada nula)
// e o que já foi agendado para os próximos dias.
export function useQuadro() {
  const cache = lerCache('quadro')
  const [semData, setSemData] = useState(cache?.semData ?? [])
  const [agendadas, setAgendadas] = useState(cache?.hoje === hojeISO() ? cache.agendadas : [])
  const [carregando, setCarregando] = useState(!cache)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const hoje = hojeISO()
    const [resSemData, resAgendadas] = await Promise.all([
      supabase.from('missoes').select('*, subtarefas(id, feita)').is('data_planejada', null).eq('na_caixa', false).neq('status', 'concluida').order('criada_em', { ascending: true }),
      supabase
        .from('missoes')
        .select('*, subtarefas(id, feita)')
        .gt('data_planejada', hoje)
        .neq('status', 'concluida')
        .order('data_planejada', { ascending: true })
        .order('hora_planejada', { ascending: true, nullsFirst: false })
        .order('ordem', { ascending: true })
    ])
    const falha = resSemData.error || resAgendadas.error
    setErro(falha && !ehErroDeRede(falha) ? falha.message : '')
    if (!resSemData.error) setSemData(resSemData.data)
    if (!resAgendadas.error) setAgendadas(resAgendadas.data)
    if (!falha) gravarCache('quadro', { hoje, semData: resSemData.data, agendadas: resAgendadas.data })
    setCarregando(false)
  }, [])

  useEffect(() => {
    carregar()
    // Outra janela (outra aba, o widget do PC) mexeu nas missões
    return ouvirMudancas((tipo) => tipo === 'missoes' && carregar())
  }, [carregar])

  async function executar(promessa) {
    if (!navigator.onLine) throw new Error('Sem internet: o Quadro precisa de conexão para salvar.')
    const { error } = await promessa
    if (error) {
      throw new Error(ehErroDeRede(error) ? 'Sem internet: o Quadro precisa de conexão para salvar.' : error.message)
    }
    await carregar()
    avisarMudanca('missoes')
  }

  // Agendadas de um dia (para conferir o limite do dia daquele dia)
  const usoDaData = useCallback(
    (data, ignorarId = null) => usoDoDia(agendadas.filter((m) => m.data_planejada === data), ignorarId),
    [agendadas]
  )

  // Agendadas agrupadas por dia, na ordem
  const porDia = useMemo(() => {
    const grupos = new Map()
    for (const m of agendadas) {
      if (!grupos.has(m.data_planejada)) grupos.set(m.data_planejada, [])
      grupos.get(m.data_planejada).push(m)
    }
    return [...grupos.entries()].map(([data, missoes]) => ({ data, missoes }))
  }, [agendadas])

  const acoes = {
    adicionar: ({ titulo, rank, contexto, importante, urgente, prazo, pedido_por, grupo, estimativa_min }) =>
      executar(
        supabase.from('missoes').insert({
          titulo,
          rank,
          contexto: contexto || null,
          importante,
          urgente,
          emergencia: false,
          prazo: prazo || null,
          pedido_por: pedido_por?.trim().slice(0, 60) || null,
          grupo: grupo?.trim().slice(0, 40) || null,
          estimativa_min: Number(estimativa_min) > 0 ? Number(estimativa_min) : null,
          data_planejada: null,
          ordem: 0
        })
      ),
    // Marca o dia (e, se quiser, a hora e o aviso). O app confere o limite antes de chamar.
    agendar: (id, { data, hora, lembrar_em }) =>
      executar(
        supabase
          .from('missoes')
          .update({ data_planejada: data, hora_planejada: hora || null, lembrar_em: lembrar_em ?? null, ordem: 999 })
          .eq('id', id)
      ),
    devolver: (id) =>
      executar(
        supabase.from('missoes').update({ data_planejada: null, hora_planejada: null, lembrar_em: null }).eq('id', id)
      ),
    salvar: (id, campos) => executar(supabase.from('missoes').update(campos).eq('id', id)),
    excluir: (id) => executar(supabase.from('missoes').delete().eq('id', id))
  }

  return { semData: ordemDoQuadro(semData), agendadas, porDia, usoDaData, carregando, erro, carregar, acoes }
}
