// Passos (subtarefas) de uma missão. Salvam na hora, também sem internet (fila).
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { executar } from './offline.js'
import { avisarTodos, ouvirMudancas } from './canal.js'

export const LIMITE_PASSOS = 30

// { feitas, total } a partir da lista que vem junto com a missão
export function progressoPassos(missao) {
  const lista = missao?.subtarefas ?? []
  return { feitas: lista.filter((s) => s.feita).length, total: lista.length }
}

const ordenar = (lista) => [...lista].sort((a, b) => a.ordem - b.ordem || String(a.criada_em ?? '').localeCompare(String(b.criada_em ?? '')))

// Lista de passos de uma missão, com as ações. Começa com o que veio junto
// com a missão (se veio completo) e confirma no banco em seguida.
export function useSubtarefas(missao) {
  const missaoId = missao?.id
  const inicial = (missao?.subtarefas ?? []).every((s) => 'titulo' in s) ? ordenar(missao?.subtarefas ?? []) : []
  const [lista, setLista] = useState(inicial)
  const [carregando, setCarregando] = useState(true)
  const listaRef = useRef(lista)
  listaRef.current = lista
  const mexendo = useRef(0)

  const carregar = useCallback(async () => {
    if (!missaoId || !navigator.onLine) return setCarregando(false)
    const { data, error } = await supabase
      .from('subtarefas')
      .select('id, titulo, feita, ordem, criada_em')
      .eq('missao_id', missaoId)
      .order('ordem')
      .order('criada_em')
    // Não sobrescreve enquanto uma mudança local ainda está indo para o banco
    if (!error && mexendo.current === 0) setLista(ordenar(data))
    setCarregando(false)
  }, [missaoId])

  useEffect(() => {
    carregar()
    return ouvirMudancas((tipo) => tipo === 'passos' && carregar())
  }, [carregar])

  async function enviar(tipo, args) {
    mexendo.current += 1
    try {
      await executar(tipo, args)
      avisarTodos('missoes')
      avisarTodos('passos')
    } finally {
      mexendo.current -= 1
    }
  }

  async function mudar(nova, tipo, args) {
    const antes = listaRef.current
    setLista(nova)
    try {
      await enviar(tipo, args)
    } catch (e) {
      setLista(antes)
      throw e
    }
  }

  return {
    lista,
    carregando,
    feitas: lista.filter((s) => s.feita).length,
    adicionar: async (titulo) => {
      const t = titulo.trim().slice(0, 200)
      if (!t) return
      if (listaRef.current.length >= LIMITE_PASSOS) throw new Error(`Limite de ${LIMITE_PASSOS} passos por missão.`)
      const linha = { id: crypto.randomUUID(), missao_id: missaoId, titulo: t, feita: false, ordem: listaRef.current.length }
      await mudar([...listaRef.current, { ...linha, criada_em: new Date().toISOString() }], 'sub_criar', { linha })
    },
    alternar: (id) => {
      const alvo = listaRef.current.find((s) => s.id === id)
      return mudar(
        listaRef.current.map((s) => (s.id === id ? { ...s, feita: !s.feita } : s)),
        'sub_atualizar',
        { id, campos: { feita: !alvo.feita } }
      )
    },
    renomear: (id, titulo) => {
      const t = titulo.trim().slice(0, 200)
      if (!t) return Promise.resolve()
      return mudar(listaRef.current.map((s) => (s.id === id ? { ...s, titulo: t } : s)), 'sub_atualizar', { id, campos: { titulo: t } })
    },
    apagar: (id) => mudar(listaRef.current.filter((s) => s.id !== id), 'sub_apagar', { id }),
    reordenar: (ids) => {
      const porId = Object.fromEntries(listaRef.current.map((s) => [s.id, s]))
      return mudar(ids.map((id, i) => ({ ...porId[id], ordem: i })), 'sub_ordenar', { ordem: ids })
    },
    // Vira uma missão própria no Quadro (precisa de internet para devolver a missão nova)
    virarMissao: async (id) => {
      if (!navigator.onLine) throw new Error('Sem internet: para virar missão, conecte-se primeiro.')
      const antes = listaRef.current
      setLista(antes.filter((s) => s.id !== id))
      try {
        await enviar('virar_missao', { id })
      } catch (e) {
        setLista(antes)
        throw e
      }
    }
  }
}
