import { situacaoDoPrazo } from '../lib/tempo.js'

// "PRAZO HOJE", "PRAZO AMANHÃ", "PRAZO QUA, 16/12" ou vencido (em vermelho)
export default function EtiquetaPrazo({ prazo }) {
  const s = situacaoDoPrazo(prazo)
  if (!s) return null
  return (
    <span className={`etiqueta etiqueta-prazo prazo-${s.tipo}`} title="Prazo de entrega">
      {s.texto}
    </span>
  )
}
