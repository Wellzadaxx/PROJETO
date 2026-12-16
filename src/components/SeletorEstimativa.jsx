import { OPCOES_ESTIMATIVA, formatarMin, tempoTipico } from '../lib/estimativa.js'

// Estimativa de tempo: botões rápidos + minutos livres. Vazio = automático (tempo típico do rank).
export default function SeletorEstimativa({ valor, aoMudar, rank, rotulo = 'ESTIMATIVA', id }) {
  const numero = Number(valor) || 0
  const outro = numero > 0 && !OPCOES_ESTIMATIVA.includes(numero)
  return (
    <div className="campo seletor-estimativa" role="group" aria-label="Estimativa de tempo">
      <span className="rotulo">{rotulo}</span>
      <div className="estimativa-opcoes">
        {OPCOES_ESTIMATIVA.map((min) => (
          <button
            key={min}
            type="button"
            className={`filtro filtro-pequeno ${numero === min ? 'filtro-ativo' : ''}`}
            aria-pressed={numero === min}
            onClick={() => aoMudar(numero === min ? '' : min)}
          >
            {formatarMin(min)}
          </button>
        ))}
        <label className="estimativa-livre">
          <input
            id={id}
            type="number"
            min="1"
            max="1440"
            inputMode="numeric"
            aria-label="Estimativa em minutos"
            placeholder="min"
            value={outro ? numero : ''}
            onChange={(e) => aoMudar(e.target.value ? Math.min(1440, Math.max(1, Math.round(Number(e.target.value)))) : '')}
          />
          <span aria-hidden="true">min</span>
        </label>
      </div>
      <span className="texto-fraco estimativa-dica">
        {numero > 0 ? `${formatarMin(numero)} estimados` : `Automático: ~${formatarMin(tempoTipico(rank ?? 'C'))} (tempo típico do rank ${rank ?? 'C'})`}
      </span>
    </div>
  )
}
