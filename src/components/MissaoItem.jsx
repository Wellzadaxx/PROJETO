import Rank, { RANKS } from './Rank.jsx'
import { Check, Lapis } from './Icones.jsx'
import { formatarDuracao, hojeISO } from '../lib/tempo.js'

export default function MissaoItem({ missao, aoIniciar, aoConcluir, aoEditar }) {
  const pausada = missao.status === 'pausada'
  const atrasada = missao.data_planejada < hojeISO()
  const detalhes = [
    missao.estimativa_min ? `estimado ${formatarDuracao(missao.estimativa_min * 60)}` : null,
    missao.tempo_gasto_seg > 0 ? `já feito: ${formatarDuracao(missao.tempo_gasto_seg)}` : null
  ].filter(Boolean)

  return (
    <li className={`missao ${missao.emergencia ? 'missao-emergencia' : ''}`}>
      <Rank rank={missao.rank} />
      <div className="missao-texto">
        <div className="missao-titulo">{missao.titulo}</div>
        <div className="missao-meta">
          {pausada && <span className="etiqueta etiqueta-azul">PAUSADA</span>}
          {atrasada && <span className="etiqueta etiqueta-brasa">DE OUTRO DIA</span>}
          {detalhes.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
      </div>
      <span className="missao-xp">+{RANKS[missao.rank].xp + (missao.emergencia ? 10 : 0)} XP</span>
      <div className="missao-acoes">
        <button type="button" className="botao botao-contorno" onClick={() => aoIniciar(missao)}>
          {pausada ? 'Retomar' : 'Iniciar'}
        </button>
        <button type="button" className="botao-icone" aria-label={`Concluir ${missao.titulo}`} title="Concluir" onClick={() => aoConcluir(missao)}>
          <Check tamanho={18} />
        </button>
        <button type="button" className="botao-icone" aria-label={`Editar ${missao.titulo}`} title="Editar" onClick={() => aoEditar(missao)}>
          <Lapis tamanho={18} />
        </button>
      </div>
    </li>
  )
}
