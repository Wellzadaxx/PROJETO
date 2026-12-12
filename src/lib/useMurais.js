import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { ehErroDeRede, gravarCache, lerCache } from './offline.js'
import { apagarImagensDoMural, copiarImagem } from './imagensMural.js'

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
      supabase.from('mural_itens').select('id, mural_id, tipo, x, y, largura, altura, z, dados->cor, dados->forma, dados->de, dados->para, dados->pontoDe, dados->pontoPara').order('z', { ascending: true })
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
    // modelo: lista de elementos prontos (opcional)
    criar: async ({ titulo, contexto, itens = [] }) => {
      const data = await executar(supabase.from('murais').insert({ titulo, contexto: contexto || null }).select().single())
      if (itens.length > 0) {
        const { error } = await supabase.from('mural_itens').insert(itens.map((i) => ({ ...i, mural_id: data.id })))
        if (error) throw new Error(`Mural criado, mas o modelo não entrou: ${error.message}`)
        sessionStorage.setItem('dm-mural-enquadrar', data.id)
      }
      return data
    },
    renomear: (id, campos) => executar(supabase.from('murais').update(campos).eq('id', id)),
    // Apaga as imagens da pasta do mural e depois o mural (os elementos vão junto)
    apagar: async (id) => {
      if (!navigator.onLine) throw new Error(SEM_INTERNET)
      await apagarImagensDoMural(id)
      return executar(supabase.from('murais').delete().eq('id', id))
    },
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
        // Imagens ganham uma cópia própria na pasta do mural novo
        const copias = []
        const copiadas = new Map() // a mesma imagem usada duas vezes é copiada uma vez só
        // Ids novos definidos aqui, para as setas ligarem as cópias certas
        const novosIds = Object.fromEntries(itens.map((i) => [i.id, crypto.randomUUID()]))
        for (const { id, user_id, atualizado_em, ...resto } of itens) {
          const dados = { ...resto.dados }
          if (resto.tipo === 'seta') {
            if (dados.de?.id) dados.de = novosIds[dados.de.id] ? { id: novosIds[dados.de.id] } : null
            if (dados.para?.id) dados.para = novosIds[dados.para.id] ? { id: novosIds[dados.para.id] } : null
          }
          if (resto.tipo === 'imagem' && dados.caminho) {
            if (!copiadas.has(dados.caminho)) copiadas.set(dados.caminho, await copiarImagem(dados.caminho, novo.id))
            dados.caminho = copiadas.get(dados.caminho)
          }
          copias.push({ ...resto, id: novosIds[id], dados, mural_id: novo.id })
        }
        const { error: erroCopia } = await supabase.from('mural_itens').insert(copias)
        if (erroCopia) throw new Error(erroCopia.message)
      }
      await carregar()
      return novo
    }
  }

  return { murais, resumo, carregando, erro, carregar, acoes }
}
