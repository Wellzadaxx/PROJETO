import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { hojeISO } from './tempo.js'
import {
  ATRIBUTOS,
  calcularSequencia,
  nivelPorXp,
  proximoTitulo,
  rankDoPersonagem,
  tituloDoNivel
} from './rpg.js'

function montar(ficha) {
  const xpTotal = ficha?.xp_total ?? 0
  const { nivel, xpNoNivel, xpParaProximo } = nivelPorXp(xpTotal)
  return {
    xpTotal,
    xpHoje: ficha?.xp_hoje ?? 0,
    nivel,
    xpNoNivel,
    xpParaProximo,
    rank: rankDoPersonagem(nivel),
    titulo: tituloDoNivel(nivel),
    proximoTitulo: proximoTitulo(nivel),
    atributos: ATRIBUTOS.map((a) => {
      const xp = ficha?.xp_atributos?.[a.nome] ?? 0
      return { ...a, xp, ...nivelPorXp(xp, 50) }
    }),
    sequencia: calcularSequencia(ficha?.dias ?? [], hojeISO()),
    horasMes: ficha?.horas_mes ?? {}
  }
}

// Ficha do personagem calculada a partir do XP guardado no banco.
export function usePersonagem() {
  const [ficha, setFicha] = useState(null)
  const fichaRef = useRef(null)

  // Devolve a ficha nova já calculada (útil para saber se subiu de nível)
  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('ficha_personagem')
    if (error) {
      console.warn('ficha_personagem:', error.message)
      return fichaRef.current ? montar(fichaRef.current) : montar(null)
    }
    fichaRef.current = data
    setFicha(data)
    return montar(data)
  }, [])

  useEffect(() => {
    carregar()
    const aoVoltar = () => document.visibilityState === 'visible' && carregar()
    document.addEventListener('visibilitychange', aoVoltar)
    return () => document.removeEventListener('visibilitychange', aoVoltar)
  }, [carregar])

  const personagem = useMemo(() => montar(ficha), [ficha])
  return { ...personagem, carregado: ficha !== null, carregar }
}
