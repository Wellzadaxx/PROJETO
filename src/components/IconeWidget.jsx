import { useRef } from 'react'
import Cronometro from './Cronometro.jsx'

// Espada em diagonal (pixel art 16x16), feita para o ícone flutuante
function EspadaDiagonal({ tamanho }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="13" width="1" height="1" fill="#c9a45c"/>
      <rect x="1" y="14" width="1" height="1" fill="#8a7442"/>
      <rect x="2" y="13" width="1" height="1" fill="#c8492f"/>
      <rect x="2" y="14" width="1" height="1" fill="#c9a45c"/>
      <rect x="3" y="6" width="1" height="1" fill="#c9a45c"/>
      <rect x="3" y="12" width="1" height="1" fill="#5a4a2a"/>
      <rect x="4" y="6" width="1" height="1" fill="#8a7442"/>
      <rect x="4" y="7" width="1" height="1" fill="#c9a45c"/>
      <rect x="4" y="11" width="1" height="1" fill="#5a4a2a"/>
      <rect x="5" y="8" width="1" height="1" fill="#c9a45c"/>
      <rect x="5" y="10" width="1" height="1" fill="#5a4a2a"/>
      <rect x="6" y="8" width="1" height="1" fill="#e0c27a"/>
      <rect x="6" y="9" width="1" height="1" fill="#c9a45c"/>
      <rect x="7" y="7" width="1" height="1" fill="#e0c27a"/>
      <rect x="7" y="8" width="1" height="1" fill="#f3dca0"/>
      <rect x="7" y="10" width="1" height="1" fill="#c9a45c"/>
      <rect x="8" y="6" width="1" height="1" fill="#e0c27a"/>
      <rect x="8" y="7" width="1" height="1" fill="#f3dca0"/>
      <rect x="8" y="11" width="1" height="1" fill="#c9a45c"/>
      <rect x="9" y="5" width="1" height="1" fill="#e0c27a"/>
      <rect x="9" y="6" width="1" height="1" fill="#f3dca0"/>
      <rect x="9" y="11" width="1" height="1" fill="#8a7442"/>
      <rect x="9" y="12" width="1" height="1" fill="#c9a45c"/>
      <rect x="10" y="4" width="1" height="1" fill="#e0c27a"/>
      <rect x="10" y="5" width="1" height="1" fill="#f3dca0"/>
      <rect x="11" y="3" width="1" height="1" fill="#e0c27a"/>
      <rect x="11" y="4" width="1" height="1" fill="#f3dca0"/>
      <rect x="12" y="2" width="1" height="1" fill="#e0c27a"/>
      <rect x="12" y="3" width="1" height="1" fill="#f3dca0"/>
      <rect x="13" y="1" width="1" height="1" fill="#e0c27a"/>
      <rect x="13" y="2" width="1" height="1" fill="#f3dca0"/>
      <rect x="14" y="1" width="1" height="1" fill="#f3dca0"/>
    </svg>
  )
}

// O assistente recolhido: só um ícone flutuante.
// Clique abre o painel; segurar e arrastar move o ícone pela tela.
export default function IconeWidget({ aoAbrir, aoArrastar, emAndamento, inicio, emergencias = 0, rotulo = 'Abrir assistente' }) {
  const toque = useRef(null)

  function aoPressionar(e) {
    if (e.button !== 0) return
    toque.current = { x: e.clientX, y: e.clientY, arrastou: false }
  }

  function aoMover(e) {
    const t = toque.current
    if (!t || t.arrastou || !(e.buttons & 1)) return
    if (Math.abs(e.clientX - t.x) + Math.abs(e.clientY - t.y) > 4) {
      t.arrastou = true
      aoArrastar?.()
    }
  }

  function aoSoltar(e) {
    const t = toque.current
    toque.current = null
    if (e.button !== 0 || t?.arrastou) return
    aoAbrir()
  }

  const titulo = emAndamento ? `${rotulo} · em andamento: ${emAndamento.titulo}` : rotulo

  return (
    <button
      type="button"
      className={`widget-icone ${emAndamento ? 'widget-icone-ativo' : ''}`}
      aria-label={titulo}
      title={titulo}
      onMouseDown={aoPressionar}
      onMouseMove={aoMover}
      onMouseUp={aoSoltar}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), aoAbrir())}
    >
      <EspadaDiagonal tamanho={emAndamento ? 30 : 40} />
      {emAndamento && (
        <Cronometro className="wi-tempo" segundosAnteriores={emAndamento.tempo_gasto_seg} inicio={inicio} />
      )}
      {emergencias > 0 && (
        <span className="wi-alerta" aria-label={`${emergencias} emergência(s)`}>
          {emergencias}
        </span>
      )}
    </button>
  )
}
