import { LIMITES } from '../lib/prioridade.js'
import { formatarMin, minutosDisponiveis, nivelDaCarga, textoDaCarga, useEstimativas } from '../lib/estimativa.js'

// Chip "⏳ 6h30/8h": tempo planejado no dia × horas disponíveis. Só avisa, não bloqueia.
export function ChipCarga({ minutos, dia, extra = 0 }) {
  useEstimativas()
  const total = minutos + extra
  const disp = minutosDisponiveis(dia)
  const nivel = nivelDaCarga(total, disp)
  return (
    <span
      className={`limite limite-carga ${nivel === 'estourado' ? 'limite-estourado' : nivel === 'cheio' ? 'limite-cheio' : ''}`}
      title={`${textoDaCarga(total, disp)}${extra ? ` (contando esta missão: ${formatarMin(extra)})` : ''}. É só um aviso: não bloqueia.`}
    >
      ⏳ {formatarMin(total)}/{disp > 0 ? formatarMin(disp) : '0h'}
    </span>
  )
}

// Chips "S · 0/1  A · 0/3  B · 2/6  C · 1/10" do limite do dia de um dia, mais a carga em horas
// quando `dia` é informado. `extra` acrescenta chips no fim (ex.: o contador de Diárias).
export default function Limites({ uso, rotulo, destaque = null, extra = null, dia = null, minExtra = 0 }) {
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
      {dia && uso.min !== undefined && <ChipCarga minutos={uso.min} dia={dia} extra={minExtra} />}
      {extra}
    </div>
  )
}
