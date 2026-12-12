import { useCallback, useEffect, useRef, useState } from 'react'

export const TAMANHOS = {
  compacto: { width: 340, height: 200 },
  expandido: { width: 380, height: 600 }
}

// Chrome/Edge 116+ no PC têm a "Document Picture-in-Picture": uma janela que
// fica sempre por cima de todos os programas.
export const temJanelaFlutuante = typeof window !== 'undefined' && 'documentPictureInPicture' in window

// Copia o visual do app (CSS e fontes) para a janela flutuante.
function copiarEstilos(destino) {
  for (const folha of [...document.styleSheets]) {
    try {
      const css = [...folha.cssRules].map((regra) => regra.cssText).join('\n')
      const style = destino.document.createElement('style')
      style.textContent = css
      destino.document.head.appendChild(style)
    } catch {
      // Folhas de outro domínio (ex.: Google Fonts) não deixam ler as regras: copia o link
      if (folha.href) {
        const link = destino.document.createElement('link')
        link.rel = 'stylesheet'
        link.href = folha.href
        destino.document.head.appendChild(link)
      }
    }
  }
}

// Controla o assistente flutuante. `modo`:
//   null      → fechado
//   'janela'  → janela flutuante de verdade (sempre por cima)
//   'pagina'  → painel flutuante dentro da página (navegadores sem suporte)
export function useJanelaFlutuante() {
  const [modo, setModo] = useState(null)
  const [container, setContainer] = useState(null)
  const janelaRef = useRef(null)

  const fechar = useCallback(() => {
    if (janelaRef.current) janelaRef.current.close()
    janelaRef.current = null
    setContainer(null)
    setModo(null)
  }, [])

  // Precisa ser chamada dentro de um clique (regra do navegador)
  const abrir = useCallback(async () => {
    if (janelaRef.current) {
      janelaRef.current.focus()
      return
    }
    if (!temJanelaFlutuante) {
      setModo('pagina')
      return
    }
    try {
      const janela = await window.documentPictureInPicture.requestWindow(TAMANHOS.compacto)
      copiarEstilos(janela)
      janela.document.title = 'Diário de Missões'
      janela.document.documentElement.lang = 'pt-BR'
      janela.document.body.className = 'corpo-flutuante'
      const raiz = janela.document.createElement('div')
      raiz.id = 'assistente'
      janela.document.body.appendChild(raiz)
      janela.addEventListener('pagehide', () => {
        janelaRef.current = null
        setContainer(null)
        setModo(null)
      })
      janelaRef.current = janela
      setContainer(raiz)
      setModo('janela')
    } catch (e) {
      console.warn('Janela flutuante indisponível, usando o painel na página:', e)
      setModo('pagina')
    }
  }, [])

  // Muda o tamanho da janela (só funciona logo após um clique dentro dela)
  const redimensionar = useCallback((nivel) => {
    const janela = janelaRef.current
    if (!janela) return
    try {
      const { width, height } = TAMANHOS[nivel]
      janela.resizeTo(width, height)
    } catch {
      // Alguns navegadores não deixam: a pessoa pode redimensionar com o mouse
    }
  }, [])

  useEffect(() => () => janelaRef.current?.close(), [])

  return { modo, container, abrir, fechar, redimensionar }
}
