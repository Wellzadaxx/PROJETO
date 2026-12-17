// Fase 4: estatísticas (contas feitas no banco; aqui só busca e guarda)
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { gravarCache, lerCache } from './offline.js'

export const PERIODOS_ESTATISTICA = [
  { valor: 'semana', nome: 'Esta semana' },
  { valor: 'semana-passada', nome: 'Semana passada' },
  { valor: 'mes', nome: 'Este mês' },
  { valor: '30', nome: 'Últimos 30 dias' },
  { valor: '90', nome: 'Últimos 3 meses' },
  { valor: 'personalizado', nome: 'Escolher datas' }
]
export const NOMES_DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
export const NOMES_DOW_LONGO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

export function useEstatisticas(de, ate, grupo) {
  const chave = `estatisticas-${de}-${ate}-${grupo ?? ''}`
  const [dados, setDados] = useState(() => lerCache(chave, null))
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(null)

  const carregar = useCallback(async () => {
    setErro(null)
    if (!navigator.onLine) {
      setErro('Sem internet: mostrando o que já estava salvo neste aparelho.')
      return setCarregando(false)
    }
    setCarregando(true)
    const { data, error } = await supabase.rpc('estatisticas', { p_de: de, p_ate: ate, p_grupo: grupo || null })
    if (error) setErro('Não foi possível carregar as estatísticas.')
    else {
      setDados(data)
      gravarCache(chave, data)
    }
    setCarregando(false)
  }, [de, ate, grupo, chave])

  useEffect(() => {
    setDados(lerCache(chave, null))
    carregar()
  }, [carregar, chave])

  return { dados, carregando, erro, carregar }
}

// Frases curtas com o que mais chama atenção no período
export function destaques(d) {
  if (!d) return []
  const lista = []
  const melhorDow = [...d.por_dia_semana].sort((a, b) => b.missoes - a.missoes)[0]
  if (melhorDow && d.por_dia_semana.length > 1) lista.push({ id: 'dia', texto: `Melhor dia: ${NOMES_DOW_LONGO[melhorDow.dow]}, com ${melhorDow.missoes} missões concluídas.` })
  const horas = d.por_hora.filter((h) => h.minutos > 0)
  if (horas.length) {
    const top = [...horas].sort((a, b) => b.minutos - a.minutos)[0]
    lista.push({ id: 'hora', texto: `Horário que mais rende: ${String(top.hora).padStart(2, '0')}h às ${String((top.hora + 1) % 24).padStart(2, '0')}h.` })
  }
  const grupos = d.por_grupo.filter((g) => g.grupo)
  if (grupos.length) {
    const total = d.por_grupo.reduce((s, g) => s + g.minutos, 0) || 1
    lista.push({ id: 'grupo', texto: `Grupo que mais tomou tempo: ${grupos[0].grupo} (${Math.round((grupos[0].minutos / total) * 100)}% do cronômetro).` })
  }
  const est = d.estimativas.filter((e) => e.estimado > 0)
  if (est.length) {
    const n = est.reduce((s, e) => s + e.missoes, 0)
    const razao = est.reduce((s, e) => s + (e.real / e.estimado) * e.missoes, 0) / n
    const pct = Math.round((razao - 1) * 100)
    lista.push({
      id: 'estimativa',
      texto: Math.abs(pct) < 10 ? `Suas estimativas acertam bem (erro médio de ${Math.abs(pct)}%).` : pct > 0 ? `As missões levam em média ${pct}% a mais do que o estimado.` : `As missões levam em média ${-pct}% a menos do que o estimado.`
    })
  }
  return lista
}
