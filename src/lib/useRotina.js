import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase.js'
import { amanhaISO, diaDaSemana } from './tempo.js'
import { usoDoDia } from './prioridade.js'
import { ehErroDeRede, gravarCache, lerCache } from './offline.js'

// Dados do Acampamento: missões de amanhã e Missões Diárias (recorrências).
export function useRotina() {
  // Só aceita o formato do Acampamento (a versão antiga da Academia gravava a rotina de treino nesta chave)
  const guardado = lerCache('rotina')
  const cache = guardado && Array.isArray(guardado.recorrencias) ? guardado : null
  const [missoesAmanha, setMissoesAmanha] = useState(cache?.amanha === amanhaISO() ? cache.missoesAmanha : [])
  const [recorrencias, setRecorrencias] = useState(cache?.recorrencias ?? [])
  const [carregando, setCarregando] = useState(!cache)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const [resMissoes, resRec] = await Promise.all([
      supabase
        .from('missoes')
        .select('*')
        .eq('data_planejada', amanhaISO())
        .order('ordem', { ascending: true })
        .order('criada_em', { ascending: true }),
      supabase.from('recorrencias').select('*').order('criada_em', { ascending: true })
    ])
    const falha = resMissoes.error || resRec.error
    setErro(falha && !ehErroDeRede(falha) ? falha.message : '')
    if (!resMissoes.error) setMissoesAmanha(resMissoes.data)
    if (!resRec.error) setRecorrencias(resRec.data)
    if (!falha) gravarCache('rotina', { amanha: amanhaISO(), missoesAmanha: resMissoes.data, recorrencias: resRec.data })
    setCarregando(false)
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function executar(promessa) {
    if (!navigator.onLine) throw new Error('Sem internet: o Acampamento precisa de conexão para salvar.')
    const { error } = await promessa
    if (error) {
      throw new Error(ehErroDeRede(error) ? 'Sem internet: o Acampamento precisa de conexão para salvar.' : error.message)
    }
    await carregar()
  }

  // Diárias que serão criadas amanhã (ainda não existem como missão)
  const diariasDeAmanha = useMemo(() => {
    const dia = diaDaSemana(amanhaISO())
    return recorrencias.filter((r) => r.ativa && r.dias_semana.includes(dia))
  }, [recorrencias])

  // Uso do limite do dia amanhã (as Diárias têm limite próprio e não entram aqui)
  const usoAmanha = useMemo(() => usoDoDia(missoesAmanha), [missoesAmanha])

  const acoes = {
    adicionarAmanha: async ({ titulo, rank, emergencia, importante, urgente, contexto }) => {
      const maiorOrdem = missoesAmanha.reduce((max, m) => Math.max(max, m.ordem), 0)
      await executar(
        supabase.from('missoes').insert({
          titulo,
          rank,
          emergencia,
          importante,
          urgente,
          contexto: contexto || null,
          data_planejada: amanhaISO(),
          ordem: maiorOrdem + 1
        })
      )
    },
    moverPara: (id, data) => executar(supabase.from('missoes').update({ data_planejada: data }).eq('id', id)),
    criarDiaria: (dados) => executar(supabase.from('recorrencias').insert(dados)),
    salvarDiaria: (id, dados) => executar(supabase.from('recorrencias').update(dados).eq('id', id)),
    excluirDiaria: (id) => executar(supabase.from('recorrencias').delete().eq('id', id)),
    alternarDiaria: (r) => executar(supabase.from('recorrencias').update({ ativa: !r.ativa }).eq('id', r.id))
  }

  return { missoesAmanha, recorrencias, diariasDeAmanha, usoAmanha, carregando, erro, carregar, acoes }
}
