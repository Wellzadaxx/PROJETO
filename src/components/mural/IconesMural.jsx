// Ícones pixel (16x16) da barra de ferramentas do Mural
function Pixel({ children, tamanho = 20 }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {children}
    </svg>
  )
}

export const IconeSelecionar = () => (
  <Pixel>
    <path d="M3 1H5V2H6V3H7V4H8V5H9V6H10V7H11V8H8V9H9V11H10V13H8V11H7V9H6V10H5V11H3Z" fill="#e0c27a" />
  </Pixel>
)

export const IconeNota = () => (
  <Pixel>
    <rect x="2" y="2" width="12" height="12" fill="#d9b45f" />
    <rect x="11" y="11" width="3" height="3" fill="#8a7442" />
    <rect x="4" y="5" width="7" height="1" fill="#1d170d" />
    <rect x="4" y="8" width="5" height="1" fill="#1d170d" />
  </Pixel>
)

export const IconeTexto = () => (
  <Pixel>
    <rect x="2" y="2" width="12" height="2" fill="#b7a888" />
    <rect x="7" y="4" width="2" height="10" fill="#b7a888" />
  </Pixel>
)

export const IconeForma = () => (
  <Pixel>
    <rect x="1" y="4" width="8" height="8" fill="none" stroke="#b7a888" strokeWidth="2" />
    <path d="M12 3L15 8L12 13L9 8Z" fill="none" stroke="#b7a888" strokeWidth="1.5" />
  </Pixel>
)

export const IconeImagem = () => (
  <Pixel>
    <rect x="1" y="3" width="14" height="10" fill="none" stroke="#b7a888" strokeWidth="1.5" />
    <path d="M3 11L6 7L8 9L10 6L13 11Z" fill="#8fbfe6" />
    <rect x="11" y="4" width="2" height="2" fill="#d9b45f" />
  </Pixel>
)

// Desenho pequeno de cada forma de fluxograma (barra rápida e escolha da forma)
export function MiniForma({ forma, tamanho = 18 }) {
  const traco = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 }
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 20 20" aria-hidden="true">
      {forma === 'retangulo' && <rect x="2" y="5" width="16" height="10" {...traco} />}
      {forma === 'losango' && <polygon points="10,2 18,10 10,18 2,10" {...traco} />}
      {forma === 'pilula' && <rect x="2" y="6" width="16" height="8" rx="4" {...traco} />}
      {forma === 'circulo' && <circle cx="10" cy="10" r="7" {...traco} />}
    </svg>
  )
}

export const IconeSeta = () => (
  <Pixel>
    <rect x="2" y="7" width="9" height="2" fill="#b7a888" />
    <path d="M10 4H11V5H12V6H13V7H14V9H13V10H12V11H11V12H10Z" fill="#b7a888" />
  </Pixel>
)

export const IconeMoldura = () => (
  <Pixel>
    <path d="M1 3H4M6 3H10M12 3H15V6M15 8V11M15 13H12M10 13H6M4 13H1V10M1 8V5" stroke="#b7a888" strokeWidth="1.5" fill="none" />
  </Pixel>
)

export const IconeMissao = () => (
  <Pixel>
    <rect x="7" y="1" width="2" height="9" fill="#c9a45c" />
    <rect x="4" y="10" width="8" height="2" fill="#c9a45c" />
    <rect x="7" y="12" width="2" height="3" fill="#8a7442" />
  </Pixel>
)

export const IconeCaneta = () => (
  <Pixel>
    <path d="M11 1H13V2H14V3H15V5H14V6H13V7H12V8H11V9H10V10H9V11H8V12H7V13H5V14H2V11H3V9H4V8H5V7H6V6H7V5H8V4H9V3H10V2H11Z" fill="#b7a888" />
    <rect x="2" y="12" width="2" height="2" fill="#d9b45f" />
  </Pixel>
)
