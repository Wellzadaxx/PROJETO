import Rank from '../Rank.jsx'
import { EtiquetaGrupo, EtiquetaPassos, EtiquetaPedido } from '../EtiquetasMissao.jsx'
import EtiquetaPrazo from '../EtiquetaPrazo.jsx'
import { horaCurta } from '../../lib/contextos.js'
import { dataCurta, hojeISO, nomeDoDia } from '../../lib/tempo.js'

const STATUS = { em_andamento: 'EM ANDAMENTO', pausada: 'PAUSADA', concluida: 'CONCLUÍDA' }

// Quando a missão está marcada: HOJE, AMANHÃ, QUA 16/12, ATRASADA ou NO QUADRO
export function quandoDaMissao(m) {
  if (!m.data_planejada) return 'NO QUADRO'
  let base
  if (m.status !== 'concluida' && m.data_planejada < hojeISO()) base = 'ATRASADA'
  else {
    const n = nomeDoDia(m.data_planejada)
    base = n === 'Hoje' ? 'HOJE' : n === 'Amanhã' ? 'AMANHÃ' : dataCurta(m.data_planejada).toUpperCase()
  }
  return m.hora_planejada ? `${base} ${horaCurta(m.hora_planejada)}` : base
}

// Missão dentro do Mural: lê a missão de verdade, então está sempre atualizada
export default function CartaoMissao({ missao, modo = 'icone', carregando }) {
  if (!missao) {
    return (
      <div className={`missao-mural missao-${modo} missao-sumiu`}>
        <span className="missao-aviso">{carregando ? 'Carregando missão…' : 'Missão apagada'}</span>
      </div>
    )
  }
  const status = STATUS[missao.status]
  const classes = ['missao-mural', `missao-${modo}`, `missao-status-${missao.status}`]
  if (modo === 'icone') {
    return (
      <div className={classes.join(' ')} title={`${missao.titulo} · ${status ?? quandoDaMissao(missao)}`}>
        <Rank rank={missao.rank} tamanho="pequeno" />
        <span className="missao-titulo-curto">{missao.titulo}</span>
        <span className="missao-quando">{missao.status === 'concluida' ? '✓' : status ?? quandoDaMissao(missao)}</span>
      </div>
    )
  }
  return (
    <div className={classes.join(' ')}>
      <span className="selo-missao">MISSÃO</span>
      <div className="missao-linha1">
        <Rank rank={missao.rank} />
        <span className="missao-titulo-cartao">{missao.titulo}</span>
      </div>
      <div className="missao-meta-cartao">
        {status && <span className={`etiqueta ${missao.status === 'concluida' ? 'etiqueta-ouro' : 'etiqueta-azul'}`}>{status}</span>}
        {missao.status !== 'concluida' && <span className="etiqueta">{quandoDaMissao(missao)}</span>}
        {missao.status !== 'concluida' && <EtiquetaPrazo prazo={missao.prazo} />}
        {missao.contexto && <span className="contexto">{missao.contexto}</span>}
        <EtiquetaGrupo missao={missao} />
        <EtiquetaPedido missao={missao} />
        <EtiquetaPassos missao={missao} />
      </div>
      {missao.status === 'concluida' && <span className="selo-concluida">✓</span>}
    </div>
  )
}
