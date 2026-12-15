// Grupos de missões: um nome livre (ex.: Atendimento, Gestão, Folha de pedido)
// para separar as tarefas por área.
import { useState } from 'react'

export const SEM_GRUPO = '__sem_grupo__'

export const nomeDoGrupo = (m) => m.grupo?.trim() || ''

// Grupos presentes numa lista, em ordem alfabética
export function gruposDaLista(missoes) {
  const set = new Set()
  for (const m of missoes) {
    const g = nomeDoGrupo(m)
    if (g) set.add(g)
  }
  return [...set].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

// Filtro: '' = todos, SEM_GRUPO = só as sem grupo, ou o nome do grupo
export function passaGrupo(m, filtro) {
  if (!filtro) return true
  if (filtro === SEM_GRUPO) return !nomeDoGrupo(m)
  return nomeDoGrupo(m) === filtro
}

// Separa a lista em blocos por grupo (mantendo a ordem dentro de cada um). "Sem grupo" fica por último.
export function separarPorGrupo(missoes) {
  const blocos = new Map()
  for (const m of missoes) {
    const g = nomeDoGrupo(m)
    if (!blocos.has(g)) blocos.set(g, [])
    blocos.get(g).push(m)
  }
  return [...blocos.entries()]
    .sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b, 'pt-BR')))
    .map(([grupo, lista]) => ({ grupo, missoes: lista }))
}

// Preferência guardada no aparelho (ex.: "separar por grupo")
export function usePreferenciaLocal(chave, inicial) {
  const [valor, setValor] = useState(() => {
    try {
      const v = localStorage.getItem(chave)
      return v === null ? inicial : JSON.parse(v)
    } catch {
      return inicial
    }
  })
  const mudar = (v) => {
    setValor(v)
    try {
      localStorage.setItem(chave, JSON.stringify(v))
    } catch {
      // sem armazenamento
    }
  }
  return [valor, mudar]
}
