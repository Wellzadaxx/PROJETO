// "Pedido por": sugestões com os nomes já usados e o texto do aviso de entrega.
import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { progressoPassos } from './subtarefas.js'

const CHAVE = 'dm-nomes-pedido-v1'

// Nomes distintos (mais usados primeiro), para o campo e o filtro do Quadro
export function contarNomes(missoes, coluna = 'pedido_por') {
  const contagem = {}
  for (const m of missoes) {
    const n = m[coluna]?.trim()
    if (n) contagem[n] = (contagem[n] ?? 0) + 1
  }
  return Object.keys(contagem).sort((a, b) => contagem[b] - contagem[a] || a.localeCompare(b, 'pt-BR'))
}

// Valores já usados numa coluna de texto das missões (pedido_por, grupo), mais usados primeiro
function useValoresUsados(coluna, chave) {
  const [nomes, setNomes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(chave) || '[]')
    } catch {
      return []
    }
  })
  useEffect(() => {
    if (!navigator.onLine) return
    supabase
      .from('missoes')
      .select(coluna)
      .not(coluna, 'is', null)
      .order('criada_em', { ascending: false })
      .limit(500)
      .then(({ data }) => {
        if (!data) return
        const lista = contarNomes(data, coluna)
        setNomes(lista)
        try {
          localStorage.setItem(chave, JSON.stringify(lista.slice(0, 50)))
        } catch {
          // sem armazenamento: só nesta sessão
        }
      })
  }, [coluna, chave])
  return nomes
}

export const useNomesPedidoPor = () => useValoresUsados('pedido_por', CHAVE)
export const useGruposUsados = () => useValoresUsados('grupo', 'dm-grupos-v1')

// Mensagem pronta para avisar quem pediu
export function textoAvisoEntrega(missao) {
  const nome = missao.pedido_por?.trim()
  return `Oi${nome ? `, ${nome.split(' ')[0]}` : ''}! Terminei: ${missao.titulo}.`
}

export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    // Sem permissão da área de transferência: plano B com seleção de texto
    const area = document.createElement('textarea')
    area.value = texto
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}

// Antes de concluir: pede confirmação se ainda há passos abertos.
// Depois de concluir: oferece "Copiar aviso" quando a missão tem "pedido por".
// Devolve true se pode seguir com a conclusão agora.
export function conferirPassos(m, avisar, concluirDeVez) {
  const { feitas, total } = progressoPassos(m)
  const abertos = total - feitas
  if (abertos <= 0) return true
  avisar(`"${m.titulo}" ainda tem ${abertos} ${abertos === 1 ? 'passo aberto' : 'passos abertos'}. Concluir mesmo assim?`, 'sistema', {
    rotulo: 'Concluir assim mesmo',
    fn: concluirDeVez
  })
  return false
}

export function acaoCopiarAviso(m, avisar) {
  if (!m.pedido_por) return null
  return {
    rotulo: 'Copiar aviso',
    fn: async () => {
      const ok = await copiarTexto(textoAvisoEntrega(m))
      avisar(ok ? `Mensagem copiada: "${textoAvisoEntrega(m)}" Cole no WhatsApp.` : 'Não consegui copiar. Seu navegador bloqueou a área de transferência.', ok ? 'sistema' : 'erro')
    }
  }
}
