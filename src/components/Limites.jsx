import { LIMITES } from '../lib/prioridade.js'

// Chips "S · 0/1  A · 0/3  B · 2/6  C · 1/10" do limite do dia de um dia.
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
