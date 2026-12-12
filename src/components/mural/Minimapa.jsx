import { useRef } from 'react'
import { corDaForma, corDaNota } from './constantes.js'

const LARGURA = 180

// Mapa pequeno do mural inteiro com o retângulo do que está na tela.
// Clique ou arraste nele para ir até lá.
export default function Minimapa({ retangulos, vista, tela, aoIrPara }) {
  const ref = useRef(null)
  const arrastando = useRef(false)
  if (!tela || retangulos.length === 0) return null

  // Área visível, em coordenadas do mural
  const vis = { x: -vista.x / vista.zoom, y: -vista.y / vista.zoom, largura: tela.largura / vista.zoom, altura: tela.altura / vista.zoom }
  let x0 = vis.x, y0 = vis.y, x1 = vis.x + vis.largura, y1 = vis.y + vis.altura
  for (const r of retangulos) {
    x0 = Math.min(x0, r.x)
    y0 = Math.min(y0, r.y)
    x1 = Math.max(x1, r.x + r.largura)
    y1 = Math.max(y1, r.y + r.altura)
  }
  const margem = Math.max(x1 - x0, y1 - y0) * 0.05
  x0 -= margem
  y0 -= margem
  x1 += margem
  y1 += margem
  const largura = x1 - x0
  const altura = y1 - y0
  const alturaTela = Math.max(60, Math.min(140, (LARGURA * altura) / largura))
  const traco = largura / LARGURA // 1 px na tela

  function irPara(e) {
    const r = ref.current.getBoundingClientRect()
    aoIrPara(x0 + ((e.clientX - r.left) / r.width) * largura, y0 + ((e.clientY - r.top) / r.height) * altura)
  }

  return (
    <div className="minimapa-mural" data-controle title="Clique ou arraste para ir até lá">
      <svg
        ref={ref}
        width={LARGURA}
        height={alturaTela}
        viewBox={`${x0} ${y0} ${largura} ${altura}`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Minimapa do mural"
        onPointerDown={(e) => {
          arrastando.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          irPara(e)
        }}
        onPointerMove={(e) => arrastando.current && irPara(e)}
        onPointerUp={() => (arrastando.current = false)}
        onPointerCancel={() => (arrastando.current = false)}
      >
        {retangulos.map((r) => (
          <rect
            key={r.id}
            x={r.x}
            y={r.y}
            width={r.largura}
            height={r.altura}
            fill={r.tipo === 'nota' ? corDaNota(r.cor).fundo : r.tipo === 'imagem' ? '#d6dbe2' : r.tipo === 'moldura' ? 'none' : '#2a241a'}
            stroke={r.tipo === 'moldura' || r.tipo === 'forma' || r.tipo === 'desenho' ? corDaForma(r.cor).cor : 'none'}
            strokeWidth={traco * 1.2}
            strokeDasharray={r.tipo === 'moldura' ? `${traco * 3} ${traco * 2}` : undefined}
          />
        ))}
        <rect className="minimapa-visivel" x={vis.x} y={vis.y} width={vis.largura} height={vis.altura} strokeWidth={traco * 1.5} />
      </svg>
    </div>
  )
}
