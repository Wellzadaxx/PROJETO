import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { hojeISO } from './tempo.js'
import { ehErroDeRede, gravarCache, lerCache } from './offline.js'
import { ouvirMudancas } from './canal.js'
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
    horasMes: ficha?.horas_mes ?? {},
    focoSemana: ficha?.foco_semana ?? {}
  }
}

// Ficha do personagem calculada a partir do XP guardado no banco.
export function usePersonagem() {
  const [ficha, setFicha] = useState(() => lerCache('ficha'))
  const fichaRef = useRef(ficha)

  const guardar = useCallback((nova) => {
    fichaRef.current = nova
    setFicha(nova)
    gravarCache('ficha', nova)
  }, [])

  // Devolve a ficha nova já calculada (útil para saber se subiu de nível)
  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('ficha_personagem')
    if (error) {
      if (!ehErroDeRede(error)) console.warn('ficha_personagem:', error.message)
      return montar(fichaRef.current)
    }
    guardar(data)
    return montar(data)
  }, [guardar])

  // Sem internet: soma o XP no aparelho até o banco confirmar
  const somarLocal = useCallback(
    (xp, atributo) => {
      const atual = fichaRef.current ?? { xp_total: 0, xp_hoje: 0, xp_atributos: {}, dias: [], horas_mes: {} }
      const hoje = hojeISO()
      const nova = {
        ...atual,
        xp_total: (atual.xp_total ?? 0) + xp,
        xp_hoje: (atual.xp_hoje ?? 0) + xp,
        xp_atributos: atributo
          ? { ...atual.xp_atributos, [atributo]: (atual.xp_atributos?.[atributo] ?? 0) + xp }
          : atual.xp_atributos,
        dias: (atual.dias ?? []).includes(hoje) ? atual.dias : [...(atual.dias ?? []), hoje]
      }
      guardar(nova)
      return montar(nova)
    },
    [guardar]
  )

  useEffect(() => {
    carregar()
    const aoVoltar = () => document.visibilityState === 'visible' && carregar()
    document.addEventListener('visibilitychange', aoVoltar)
    const pararDeOuvir = ouvirMudancas((tipo) => tipo === 'missoes' && carregar())
    return () => {
      document.removeEventListener('visibilitychange', aoVoltar)
      pararDeOuvir()
    }
  }, [carregar])

  const personagem = useMemo(() => montar(ficha), [ficha])
  return { ...personagem, carregado: ficha !== null, carregar, somarLocal }
}
