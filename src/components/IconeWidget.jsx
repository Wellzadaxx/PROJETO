import { useRef } from 'react'
import Cronometro from './Cronometro.jsx'
import { formatarRestante } from '../lib/foco.js'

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
// `foco`: { fase: 'foco' | 'pausa', restante, duracao, acabou } para o anel e a contagem
export default function IconeWidget({ aoAbrir, aoArrastar, emAndamento, inicio, emergencias = 0, foco = null, lembrete = '', rotulo = 'Abrir assistente' }) {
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

  const titulo = foco
    ? `${rotulo} · ${foco.fase === 'foco' ? 'foco' : 'pausa'}: ${foco.acabou ? 'acabou' : formatarRestante(foco.restante)}`
    : emAndamento
      ? `${rotulo} · em andamento: ${emAndamento.titulo}`
      : rotulo
  const tituloCompleto = lembrete ? `${titulo} · ${lembrete}` : titulo
  const resta = foco && foco.duracao > 0 ? Math.max(0, Math.min(1, foco.restante / foco.duracao)) : 0

  return (
    <button
      type="button"
      className={`widget-icone ${emAndamento ? 'widget-icone-ativo' : ''} ${foco ? `widget-icone-${foco.fase}` : ''} ${foco?.acabou ? 'widget-icone-alerta' : ''}`}
      aria-label={tituloCompleto}
      title={tituloCompleto}
      onMouseDown={aoPressionar}
      onMouseMove={aoMover}
      onMouseUp={aoSoltar}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), aoAbrir())}
    >
      {foco && (
        <svg className="wi-anel" viewBox="0 0 64 64" preserveAspectRatio="none" aria-hidden="true">
          <rect x="3" y="3" width="58" height="58" pathLength="100" strokeDasharray={`${(resta * 100).toFixed(2)} 100`} />
        </svg>
      )}
      <EspadaDiagonal tamanho={emAndamento || foco ? 30 : 40} />
      {foco ? (
        <span className="wi-tempo">{foco.acabou ? 'FIM' : formatarRestante(foco.restante)}</span>
      ) : (
        emAndamento && <Cronometro className="wi-tempo" segundosAnteriores={emAndamento.tempo_gasto_seg} inicio={inicio} />
      )}
      {lembrete && !emergencias && <span className="wi-lembrete" aria-hidden="true" />}
      {emergencias > 0 && (
        <span className="wi-alerta" aria-label={`${emergencias} emergência(s)`}>
          {emergencias}
        </span>
      )}
    </button>
  )
}
