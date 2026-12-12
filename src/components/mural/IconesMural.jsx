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
