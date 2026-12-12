import Cronometro from './Cronometro.jsx'
import { RANKS } from './Rank.jsx'
import { Pausa } from './Icones.jsx'
import { formatarDuracao } from '../lib/tempo.js'

export default function EmAndamento({ missao, sessao, aoPausar, aoConcluir }) {
  if (!missao) {
    return (
      <section className="em-andamento em-andamento-vazio" aria-label="Missão em andamento">
        <span className="rotulo rotulo-azul">NENHUMA MISSÃO EM ANDAMENTO</span>
        <span className="texto-suave">Toque em "Iniciar" numa missão para começar o cronômetro.</span>
      </section>
    )
  }

  const inicio = sessao?.missao_id === missao.id ? sessao.inicio : null
  const meta = [
    `Rank ${missao.rank}`,
    missao.estimativa_min ? `estimado ${formatarDuracao(missao.estimativa_min * 60)}` : null,
    `+${RANKS[missao.rank].xp + (missao.emergencia ? 10 : 0)} XP`
  ].filter(Boolean)

  return (
    <section className="em-andamento" aria-label="Missão em andamento">
      <div className="em-andamento-texto">
        <span className="rotulo rotulo-azul">EM ANDAMENTO</span>
        <div className="em-andamento-titulo">{missao.titulo}</div>
        <div className="em-andamento-meta">{meta.join(' · ')}</div>
      </div>
      <Cronometro className="cronometro" segundosAnteriores={missao.tempo_gasto_seg} inicio={inicio} />
      <div className="em-andamento-botoes">
        <button type="button" className="botao botao-azul" onClick={() => aoPausar(missao)}>
          <Pausa tamanho={14} /> Pausar
        </button>
        <button type="button" className="botao botao-ouro" onClick={() => aoConcluir(missao)}>
          Concluir
        </button>
      </div>
    </section>
  )
}
