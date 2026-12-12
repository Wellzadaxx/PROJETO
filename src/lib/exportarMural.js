// Exporta o mural inteiro como imagem PNG (com as fontes do app e as imagens).

const LADO_MAXIMO = 8000 // px do arquivo final
let fontesEmbutidas = null

async function paraDataUrl(url) {
  const resposta = await fetch(url)
  const blob = await resposta.blob()
  return new Promise((ok, erro) => {
    const leitor = new FileReader()
    leitor.onload = () => ok(leitor.result)
    leitor.onerror = erro
    leitor.readAsDataURL(blob)
  })
}

// Baixa o CSS das fontes (Google Fonts) e troca os links dos arquivos pelos próprios arquivos,
// para a imagem sair com Jacquard, VT323 e Alegreya Sans. Só os caracteres latinos.
async function cssDasFontes() {
  if (fontesEmbutidas !== null) return fontesEmbutidas
  try {
    const link = document.querySelector('link[rel="stylesheet"][href*="fonts.googleapis.com/css2"]')
    if (!link) return (fontesEmbutidas = '')
    const css = await (await fetch(link.href)).text()
    const blocos = [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*{[^}]*})/g)]
      .filter(([, subconjunto]) => subconjunto === 'latin' || subconjunto === 'latin-ext')
      .map(([, , bloco]) => bloco)
    const prontos = await Promise.all(
      blocos.map(async (bloco) => {
        const url = bloco.match(/url\(([^)]+)\)/)?.[1]
        if (!url) return bloco
        return bloco.replace(url, await paraDataUrl(url.replace(/['"]/g, '')))
      })
    )
    fontesEmbutidas = prontos.join('\n')
  } catch {
    fontesEmbutidas = '' // sem as fontes, a imagem sai com a fonte padrão
  }
  return fontesEmbutidas
}

// mundo: o elemento com todos os elementos do mural; caixa: área ocupada (coordenadas do mural)
export async function exportarMuralPng(mundo, caixa, nomeArquivo) {
  const { toPng } = await import('html-to-image')
  const margem = 48
  const largura = Math.ceil(caixa.largura + margem * 2)
  const altura = Math.ceil(caixa.altura + margem * 2)
  const pixelRatio = Math.max(0.25, Math.min(2, LADO_MAXIMO / Math.max(largura, altura)))
  const fontEmbedCSS = await cssDasFontes()
  const url = await toPng(mundo, {
    width: largura,
    height: altura,
    pixelRatio,
    backgroundColor: '#0f0e0c',
    fontEmbedCSS,
    cacheBust: false,
    style: {
      transform: `translate(${margem - caixa.x}px, ${margem - caixa.y}px)`,
      left: '0px',
      top: '0px'
    },
    // Sem alças, bolinhas e marcas de seleção
    filter: (no) => !(no.classList && (no.classList.contains('alca-mural') || no.classList.contains('ponto-ligar') || no.classList.contains('seta-alca')))
  })
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  return { largura: Math.round(largura * pixelRatio), altura: Math.round(altura * pixelRatio) }
}
