import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { ehErroDeRede, gravarCache, lerCache } from './offline.js'

const SEM_INTERNET = 'Sem internet: criar, renomear ou apagar murais precisa de conexão.'

// Lista de murais (cada um é um "arquivo") com um resumo dos elementos para a miniatura.
export function useMurais() {
  const cache = lerCache('murais')
  const [murais, setMurais] = useState(cache?.murais ?? [])
  const [resumo, setResumo] = useState(cache?.resumo ?? {})
  const [carregando, setCarregando] = useState(!cache)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const [resMurais, resItens] = await Promise.all([
      supabase.from('murais').select('*').order('atualizado_em', { ascending: false }),
      supabase.from('mural_itens').select('mural_id, tipo, x, y, largura, altura, z, dados->cor').order('z', { ascending: true })
    ])
    const falha = resMurais.error || resItens.error
    setErro(falha && !ehErroDeRede(falha) ? falha.message : '')
    if (!falha) {
      const porMural = {}
      for (const i of resItens.data) (porMural[i.mural_id] ??= []).push(i)
      setMurais(resMurais.data)
      setResumo(porMural)
      gravarCache('murais', { murais: resMurais.data, resumo: porMural })
    }
    setCarregando(false)
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function executar(promessa) {
    if (!navigator.onLine) throw new Error(SEM_INTERNET)
    const { data, error } = await promessa
    if (error) throw new Error(ehErroDeRede(error) ? SEM_INTERNET : error.message)
    await carregar()
    return data
  }

  const acoes = {
    criar: async ({ titulo, contexto }) => {
      const data = await executar(supabase.from('murais').insert({ titulo, contexto: contexto || null }).select().single())
      return data
    },
    renomear: (id, campos) => executar(supabase.from('murais').update(campos).eq('id', id)),
    apagar: (id) => executar(supabase.from('murais').delete().eq('id', id)),
    // Cópia do mural com todos os elementos (ids novos)
    duplicar: async (mural) => {
      if (!navigator.onLine) throw new Error(SEM_INTERNET)
      const { data: novo, error } = await supabase
        .from('murais')
        .insert({ titulo: `${mural.titulo} (cópia)`.slice(0, 120), contexto: mural.contexto, vista: mural.vista })
        .select()
        .single()
      if (error) throw new Error(error.message)
      const { data: itens, error: erroItens } = await supabase.from('mural_itens').select('*').eq('mural_id', mural.id)
      if (erroItens) throw new Error(erroItens.message)
      if (itens.length > 0) {
        const copias = itens.map(({ id, user_id, atualizado_em, ...resto }) => ({ ...resto, mural_id: novo.id }))
        const { error: erroCopia } = await supabase.from('mural_itens').insert(copias)
        if (erroCopia) throw new Error(erroCopia.message)
      }
      await carregar()
      return novo
    }
  }

  return { murais, resumo, carregando, erro, carregar, acoes }
}
