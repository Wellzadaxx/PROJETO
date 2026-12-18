import { forwardRef } from 'react'
import { EtiquetaGrupo, EtiquetaPassos, EtiquetaPedido } from './EtiquetasMissao.jsx'
import Rank, { RANKS } from './Rank.jsx'
import { Check, Lapis } from './Icones.jsx'
import { dataHoraCurta, formatarDuracao, hojeISO, juntarDataHora } from '../lib/tempo.js'
import EtiquetaPrazo from './EtiquetaPrazo.jsx'
import { QUADRANTES, quadrante } from '../lib/prioridade.js'
import { horaCurta } from '../lib/contextos.js'

// Alça de arrastar (6 pontinhos em pixel art)
function Alca(props) {
  return (
    <button type="button" className="alca" aria-label="Arrastar para reordenar" {...props}>
      <svg width="12" height="20" viewBox="0 0 6 10" shapeRendering="crispEdges" aria-hidden="true">
        {[0, 4, 8].map((y) => (
          <g key={y}>
            <rect x="0" y={y} width="2" height="2" fill="currentColor" />
            <rect x="4" y={y} width="2" height="2" fill="currentColor" />
          </g>
        ))}
      </svg>
    </button>
  )
}

const MissaoItem = forwardRef(function MissaoItem(
  { missao, aoIniciar, aoFocar, aoConcluir, aoEditar, aoTreinar, propsAlca, estilo, arrastando = false },
  ref
) {
  const pausada = missao.status === 'pausada'
  const atrasada = missao.data_planejada < hojeISO()
  const q = quadrante(missao)
  const detalhes = [
    missao.estimativa_min ? `estimado ${formatarDuracao(missao.estimativa_min * 60)}` : null,
    missao.tempo_gasto_seg > 0 ? `já feito: ${formatarDuracao(missao.tempo_gasto_seg)}` : null,
    missao.focos_feitos > 0 ? `${missao.focos_feitos} ${missao.focos_feitos === 1 ? 'foco' : 'focos'}` : null
  ].filter(Boolean)

  return (
    <li ref={ref} style={estilo} className={`missao ${arrastando ? 'missao-arrastando' : ''}`}>
      {propsAlca && <Alca {...propsAlca} />}
      <Rank rank={missao.rank} />
      <div className="missao-texto">
        <div className="missao-titulo">{missao.titulo}</div>
        <div className="missao-meta">
          <span className={`quadrante quadrante-${q}`}>■ {QUADRANTES[q].nome}</span>
          {missao.contexto && <span className="contexto">{missao.contexto}</span>}
          <EtiquetaGrupo missao={missao} />
          <EtiquetaPedido missao={missao} />
          <EtiquetaPassos missao={missao} />
          {missao.recorrencia_id && (
            <span className="etiqueta etiqueta-ouro">
              DIÁRIA{missao.recorrencia?.horario_limite ? ` · ATÉ ${horaCurta(missao.recorrencia.horario_limite)}` : ''}
            </span>
          )}
          {missao.hora_planejada && <span className="etiqueta etiqueta-azul" title="Horário planejado">ÀS {horaCurta(missao.hora_planejada)}</span>}
          <EtiquetaPrazo prazo={missao.prazo} />
          {missao.lembrar_em && new Date(missao.lembrar_em) > new Date() &&
            new Date(missao.lembrar_em).getTime() !== new Date(juntarDataHora(missao.data_planejada, missao.hora_planejada) || 0).getTime() && (
            <span className="etiqueta etiqueta-azul" title="Lembrete marcado">LEMBRETE {dataHoraCurta(missao.lembrar_em)}</span>
          )}
          {pausada && <span className="etiqueta etiqueta-azul">PAUSADA</span>}
          {missao.adiada_vezes > 0 && (
            <span className="etiqueta etiqueta-brasa" title="Quantas vezes passou para o dia seguinte">
              ADIADA {missao.adiada_vezes}x
            </span>
          )}
          {atrasada && <span className="etiqueta etiqueta-brasa">DE OUTRO DIA</span>}
          {detalhes.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
      </div>
      <span className="missao-xp">+{RANKS[missao.rank].xp + (missao.emergencia ? 10 : 0)} XP</span>
      <div className="missao-acoes">
        {missao.rotina_dia_id && aoTreinar ? (
          <button type="button" className="botao botao-ouro" onClick={() => aoTreinar(missao)} title="Abrir a tela de treino deste dia">
            Treinar
          </button>
        ) : (
          <button type="button" className="botao botao-contorno" onClick={() => aoIniciar(missao)}>
            {pausada ? 'Retomar' : 'Iniciar'}
          </button>
        )}
        {aoFocar && !missao.rotina_dia_id && (
          <button type="button" className="botao botao-contorno botao-focar" onClick={() => aoFocar(missao)} title="Bloco de foco com pausa no final" aria-label={`Focar em ${missao.titulo}`}>
            Focar
          </button>
        )}
        <button type="button" className="botao-icone" aria-label={`Concluir ${missao.titulo}`} title="Concluir" onClick={() => aoConcluir(missao)}>
          <Check tamanho={18} />
        </button>
        <button type="button" className="botao-icone" aria-label={`Editar ${missao.titulo}`} title="Editar" onClick={() => aoEditar(missao)}>
          <Lapis tamanho={18} />
        </button>
      </div>
    </li>
  )
})

export default MissaoItem
