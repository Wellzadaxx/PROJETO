// Caixa de entrada: o que foi anotado rápido e ainda não foi organizado.
// Anotar funciona sem internet (fila). Organizar decide rank, contexto e destino.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { executar, gravarCache, lerCache } from './offline.js'
import { avisarTodos, ouvirMudancas } from './canal.js'
import { amanhaISO, hojeISO } from './tempo.js'

// Item parado há mais tempo que isso ganha um aviso
export const DIAS_PARADO = 2

// "Ajustar relatório @Carlos !amanhã" → { titulo, pedido_por: 'Carlos', dia_sugerido }
// @nome aceita letras, números, ponto e hífen; "_" vira espaço (@Ana_Paula → Ana Paula).
export function interpretarCaptura(texto) {
  let pedido_por = null
  let grupo = null
  let dia = null
  const titulo = (texto ?? '')
    .replace(/(^|\s)@([\p{L}\p{N}._-]+)/gu, (_, espaco, nome) => {
      pedido_por = nome.replace(/_/g, ' ').slice(0, 60)
      return espaco
    })
    // #Grupo (começa com letra, para não pegar "#123"); _ vira espaço: #Folha_de_pedido
    .replace(/(^|\s)#(\p{L}[\p{L}\p{N}._-]*)/gu, (_, espaco, nome) => {
      grupo = nome.replace(/_/g, ' ').slice(0, 40)
      return espaco
    })
    .replace(/(^|\s)!(hoje|amanh[ãa])(?=\s|$)/giu, (_, espaco, palavra) => {
      dia = palavra.toLowerCase() === 'hoje' ? 'hoje' : 'amanha'
      return espaco
    })
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)
  return { titulo, pedido_por, grupo, dia_sugerido: dia === 'hoje' ? hojeISO() : dia === 'amanha' ? amanhaISO() : null, dia }
}

// Anota na caixa. Devolve o item criado (na hora, mesmo sem internet).
export async function anotarNaCaixa(texto) {
  const { titulo, pedido_por, grupo, dia_sugerido } = interpretarCaptura(texto)
  if (!titulo) throw new Error('Escreva o que precisa ser feito.')
  const linha = {
    id: crypto.randomUUID(),
    titulo,
    pedido_por,
    grupo,
    dia_sugerido,
    na_caixa: true,
    data_planejada: null,
    rank: 'C',
    importante: true,
    urgente: false,
    emergencia: false,
    ordem: 0
  }
  const r = await executar('caixa_anotar', { linha })
  // Sem internet o item ainda não está no banco: guarda no cache para aparecer na caixa
  if (!r.enviado) gravarCache('caixa', [...(lerCache('caixa', []) ?? []), { ...linha, criada_em: new Date().toISOString(), pendente: true }])
  avisarTodos('missoes')
  avisarTodos('caixa')
  return { ...linha, enviado: r.enviado }
}

export function useCaixa() {
  const [itens, setItens] = useState(() => lerCache('caixa', []) ?? [])
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    if (!navigator.onLine) {
      // Sem internet: mostra o que está guardado no aparelho (inclui o que foi anotado agora)
      setItens(lerCache('caixa', []) ?? [])
      return setCarregando(false)
    }
    const { data, error } = await supabase
      .from('missoes')
      .select('id, titulo, pedido_por, grupo, dia_sugerido, criada_em, rank, contexto, importante, urgente, notas, estimativa_min')
      .eq('na_caixa', true)
      .order('criada_em', { ascending: true })
    if (!error) {
      setItens(data)
      gravarCache('caixa', data)
    }
    setCarregando(false)
  }, [])

  useEffect(() => {
    carregar()
    const parar = ouvirMudancas((tipo) => (tipo === 'caixa' || tipo === 'missoes') && carregar())
    const voltou = () => carregar()
    window.addEventListener('online', voltou)
    window.addEventListener('focus', voltou)
    return () => {
      parar()
      window.removeEventListener('online', voltou)
      window.removeEventListener('focus', voltou)
    }
  }, [carregar])

  async function mudar(id, tipo, args) {
    const antes = itens
    setItens((lista) => lista.filter((i) => i.id !== id))
    try {
      await executar(tipo, args)
      gravarCache('caixa', antes.filter((i) => i.id !== id))
      avisarTodos('missoes')
      avisarTodos('caixa')
    } catch (e) {
      setItens(antes)
      throw e
    }
  }

  return {
    itens,
    carregando,
    carregar,
    // destino: { data_planejada?, hora_planejada?, lembrar_em? } (sem data = Quadro); campos: rank, contexto, título…
    organizar: (id, campos) =>
      mudar(id, 'atualizar_missao', { id, campos: { ...campos, na_caixa: false, dia_sugerido: null } }),
    virarPasso: (id, missaoId) => {
      if (!navigator.onLine) return Promise.reject(new Error('Sem internet: para virar passo, conecte-se primeiro.'))
      return mudar(id, 'caixa_virar_passo', { id, missaoId })
    },
    apagar: (id) => mudar(id, 'excluir_missao', { id })
  }
}

// Há quantos dias o item está na caixa
export function diasNaCaixa(item) {
  return Math.floor((Date.now() - new Date(item.criada_em).getTime()) / 86_400_000)
}
