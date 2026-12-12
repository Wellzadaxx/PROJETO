import { LIMITES } from '../lib/prioridade.js'

// Chips "A · 0/1  B · 2/3  C · 1/5" do limite 1-3-5 de um dia.
// `extra` acrescenta chips no fim (ex.: o contador de Diárias).
export default function Limites({ uso, rotulo, destaque = null, extra = null }) {
  return (
    <div className="limites" aria-label={rotulo}>
      {Object.keys(LIMITES).map((r) => (
        <span
          key={r}
          className={`limite ${uso[r] > LIMITES[r] ? 'limite-estourado' : uso[r] === LIMITES[r] ? 'limite-cheio' : ''} ${destaque === r ? 'limite-destaque' : ''}`}
          title={`Rank ${r}: ${uso[r]} de ${LIMITES[r]}`}
        >
          {r} · {uso[r]}/{LIMITES[r]}
        </span>
      ))}
      {extra}
    </div>
  )
}
