import { useState } from 'react'
import { hojeISO } from '../lib/tempo.js'
import { rotuloDia } from '../lib/diario.js'

const CHAVE = 'dm-recado-fechado'

// "Amanhã começo por", escrito no diário de ontem, no topo da tela Hoje
export default function RecadoAmanha({ recado }) {
  const [fechado, setFechado] = useState(() => localStorage.getItem(CHAVE) === hojeISO())
  if (!recado || fechado) return null
  return (
    <section className="recado-amanha" aria-label="Por onde começar hoje">
      <span className="rotulo">HOJE VOCÊ COMEÇA POR</span>
      <p className="recado-texto">{recado.amanha}</p>
      <span className="texto-fraco recado-origem">do diário de {rotuloDia(recado.dia)}</span>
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
    </section>
  )
}
