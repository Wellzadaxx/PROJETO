// Ícones em pixel art (grade de 16x16), desenhados com retângulos.
function Pixel({ tamanho = 16, children, rotulo }) {
  const acessivel = rotulo ? { role: 'img', 'aria-label': rotulo } : { 'aria-hidden': true }
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 16 16" shapeRendering="crispEdges" {...acessivel}>
      {children}
    </svg>
  )
}

export function Espada(props) {
  return (
    <Pixel {...props}>
      <rect x="7" y="1" width="2" height="9" fill="#c9a45c" />
      <rect x="4" y="10" width="8" height="2" fill="#c9a45c" />
      <rect x="7" y="12" width="2" height="3" fill="#8a7442" />
    </Pixel>
  )
}

export function Chama(props) {
  return (
    <Pixel {...props}>
      <rect x="7" y="1" width="2" height="2" fill="#ff9a6b" />
      <rect x="6" y="3" width="4" height="2" fill="#ff9a6b" />
      <rect x="5" y="5" width="6" height="3" fill="#ff7a5c" />
      <rect x="4" y="8" width="8" height="4" fill="#c8492f" />
      <rect x="5" y="12" width="6" height="2" fill="#c8492f" />
      <rect x="7" y="9" width="2" height="3" fill="#ffd27a" />
    </Pixel>
  )
}

export function Mais(props) {
  return (
    <Pixel {...props}>
      <rect x="7" y="2" width="2" height="12" fill="currentColor" />
      <rect x="2" y="7" width="12" height="2" fill="currentColor" />
    </Pixel>
  )
}

export function Pausa(props) {
  return (
    <Pixel {...props}>
      <rect x="3" y="2" width="3" height="12" fill="currentColor" />
      <rect x="10" y="2" width="3" height="12" fill="currentColor" />
    </Pixel>
  )
}

export function Check(props) {
  return (
    <Pixel {...props}>
      <rect x="2" y="7" width="2" height="2" fill="currentColor" />
      <rect x="3" y="8" width="2" height="2" fill="currentColor" />
      <rect x="4" y="9" width="2" height="2" fill="currentColor" />
      <rect x="5" y="10" width="2" height="2" fill="currentColor" />
      <rect x="6" y="11" width="2" height="2" fill="currentColor" />
      <rect x="7" y="10" width="2" height="2" fill="currentColor" />
      <rect x="8" y="9" width="2" height="2" fill="currentColor" />
      <rect x="9" y="8" width="2" height="2" fill="currentColor" />
      <rect x="10" y="7" width="2" height="2" fill="currentColor" />
      <rect x="11" y="6" width="2" height="2" fill="currentColor" />
      <rect x="12" y="5" width="2" height="2" fill="currentColor" />
      <rect x="13" y="4" width="2" height="2" fill="currentColor" />
    </Pixel>
  )
}

export function Lapis(props) {
  return (
    <Pixel {...props}>
      <rect x="11" y="2" width="3" height="3" fill="currentColor" />
      <rect x="9" y="4" width="3" height="3" fill="currentColor" />
      <rect x="7" y="6" width="3" height="3" fill="currentColor" />
      <rect x="5" y="8" width="3" height="3" fill="currentColor" />
      <rect x="3" y="10" width="3" height="3" fill="currentColor" />
      <rect x="2" y="13" width="2" height="1" fill="currentColor" />
    </Pixel>
  )
}

export function SetaBaixo(props) {
  return (
    <Pixel {...props}>
      <rect x="3" y="6" width="10" height="2" fill="currentColor" />
      <rect x="5" y="8" width="6" height="2" fill="currentColor" />
      <rect x="7" y="10" width="2" height="2" fill="currentColor" />
    </Pixel>
  )
}
