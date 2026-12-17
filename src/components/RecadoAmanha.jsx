import { useState } from 'react'
import { hojeISO } from '../lib/tempo.js'
import { rotuloDia } from '../lib/diario.js'

const CHAVE = 'dm-recado-fechado'

// Rumo do dia, no topo da tela Hoje: o foco da semana (da revisão) e o "amanhã começo por" do diário de ontem
export default function RecadoAmanha({ recado, foco = null }) {
  const [fechado, setFechado] = useState(() => localStorage.getItem(CHAVE) === hojeISO())
  const mostrarRecado = recado && !fechado
  if (!mostrarRecado && !foco) return null
  return (
    <section className="rumo-dia" aria-label="Rumo do dia">
      {foco && (
        <p className="rumo-linha foco-semana-faixa">
          <span className="rotulo">FOCO DA SEMANA</span> <span className="rumo-texto">{foco}</span>
        </p>
      )}
      {mostrarRecado && (
        <p className="rumo-linha recado-amanha">
          <span className="rotulo">COMECE POR</span> <span className="rumo-texto recado-texto">{recado.amanha}</span>{' '}
          <span className="texto-fraco recado-origem">diário de {rotuloDia(recado.dia)}</span>
          <button
            type="button"
            className="botao-icone recado-fechar"
            aria-label="Esconder o recado de hoje"
            title="Esconder"
            onClick={() => {
              localStorage.setItem(CHAVE, hojeISO())
              setFechado(true)
            }}
          >
            ✕
          </button>
        </p>
      )}
    </section>
  )
}
