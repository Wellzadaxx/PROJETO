import { memo, useLayoutEffect, useRef } from 'react'
import { CORES_FORMA, corDaForma } from './constantes.js'

const AZUL_SELECAO = '#6fb6ff'
// Ponta de flecha em pixel (8x8)
const PONTA = 'M0 0H2V1H4V2H6V3H8V5H6V6H4V7H2V8H0Z'

function Marcadores() {
  const cores = [...CORES_FORMA.map((c) => [c.valor, c.cor]), ['sel', AZUL_SELECAO]]
  return (
    <defs>
      {cores.map(([nome, cor]) => (
        <marker
          key={nome}
          id={`seta-ponta-${nome}`}
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="5"
          markerHeight="5"
          markerUnits="strokeWidth"
          orient="auto-start-reverse"
        >
          <path d={PONTA} fill={cor} shapeRendering="crispEdges" />
        </marker>
      ))}
    </defs>
  )
}

// Campo para escrever o rótulo da seta (sim, não, depois...)
function EdicaoRotulo({ id, inicial, aoConfirmarTexto }) {
  const ref = useRef(null)
  const valor = useRef(inicial)
  const confirmado = useRef(false)
  const confirmar = () => {
    if (confirmado.current) return
    confirmado.current = true
    aoConfirmarTexto(id, valor.current, 0)
  }
  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true })
    ref.current?.select()
    return () => confirmar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <input
      ref={ref}
      className="seta-rotulo-edicao"
      defaultValue={inicial}
      maxLength={80}
      placeholder="Rótulo"
      aria-label="Rótulo da seta"
      size={Math.max(6, inicial.length + 1)}
      onInput={(e) => {
        valor.current = e.target.value
        e.target.size = Math.max(6, e.target.value.length + 1)
      }}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === 'Escape' || e.key === 'Enter') {
          e.preventDefault()
          e.target.blur()
        }
        e.stopPropagation()
      }}
    />
  )
}

// Todas as setas do mural numa camada SVG (por cima dos elementos) + os rótulos
function CamadaSetas({ setas, geometrias, selecao, unica, editando, temporaria, aoConfirmarTexto }) {
  // A camada ocupa exatamente a área das setas (um SVG de 1 px com "overflow" é cortado
  // pelo Chrome quando o mural está com zoom)
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const s of setas) {
    const c = geometrias[s.id]?.caixa
    if (!c) continue
    x0 = Math.min(x0, c.x)
    y0 = Math.min(y0, c.y)
    x1 = Math.max(x1, c.x + c.largura)
    y1 = Math.max(y1, c.y + c.altura)
  }
  if (x0 === Infinity) x0 = y0 = x1 = y1 = 0
  // Enquanto uma seta é puxada, ela pode ir a qualquer lugar: área bem maior
  const folga = temporaria ? 20000 : 60
  const caixa = { x: x0 - folga, y: y0 - folga, largura: x1 - x0 + folga * 2, altura: y1 - y0 + folga * 2 }
  return (
    <>
      <svg
        className="camada-setas"
        aria-hidden="true"
        style={{ left: caixa.x, top: caixa.y, width: caixa.largura, height: caixa.altura }}
        viewBox={`${caixa.x} ${caixa.y} ${caixa.largura} ${caixa.altura}`}
      >
        <Marcadores />
        {setas.map((s) => {
          const g = geometrias[s.id]
          if (!g) return null
          const sel = selecao.has(s.id)
          const nomeCor = sel ? 'sel' : s.dados.cor ?? 'ouro'
          const cor = sel ? AZUL_SELECAO : corDaForma(s.dados.cor).cor
          const ponta = s.dados.ponta ?? 'fim'
          const marca = `url(#seta-ponta-${nomeCor})`
          return (
            <g key={s.id} data-item={s.id} data-tipo="seta" className={`seta ${sel ? 'seta-selecionada' : ''}`}>
              <path className="seta-toque" d={g.d} fill="none" stroke="transparent" />
              <path
                className="seta-linha"
                d={g.d}
                fill="none"
                strokeWidth={sel ? 3 : 2.5}
                strokeLinejoin="round"
                stroke={cor}
                strokeDasharray={s.dados.tracejada ? '8 6' : undefined}
                markerEnd={ponta !== 'nenhuma' ? marca : undefined}
                markerStart={ponta === 'ambas' ? marca : undefined}
              />
              {sel && unica && (
                <>
                  <circle className="seta-alca" data-ponta="de" data-item={s.id} cx={g.A.x} cy={g.A.y} />
                  <circle className="seta-alca" data-ponta="para" data-item={s.id} cx={g.B.x} cy={g.B.y} />
                  <circle className="seta-alca seta-alca-meio" data-curva="1" data-item={s.id} cx={g.alca.x} cy={g.alca.y}>
                    <title>{s.dados.estilo === 'cotovelo' ? 'Arraste para mover o trecho do meio' : 'Arraste para curvar a linha'}</title>
                  </circle>
                </>
              )}
            </g>
          )
        })}
        {temporaria && <path className="seta-linha seta-temporaria" d={temporaria} stroke={AZUL_SELECAO} markerEnd="url(#seta-ponta-sel)" />}
      </svg>
      {setas.map((s) => {
        const g = geometrias[s.id]
        const rotulo = s.dados.rotulo ?? ''
        if (!g || (!rotulo && editando !== s.id)) return null
        return (
          <div
            key={s.id}
            data-item={s.id}
            data-tipo="seta"
            className={`seta-rotulo ${selecao.has(s.id) ? 'seta-rotulo-selecionado' : ''}`}
            style={{ left: g.meio.x, top: g.meio.y }}
          >
            {editando === s.id ? <EdicaoRotulo id={s.id} inicial={rotulo} aoConfirmarTexto={aoConfirmarTexto} /> : rotulo}
          </div>
        )
      })}
    </>
  )
}

export default memo(CamadaSetas)
