import Cronometro from './Cronometro.jsx'
import { RANKS } from './Rank.jsx'
import { Pausa } from './Icones.jsx'
import { formatarDuracao } from '../lib/tempo.js'
import { formatarRestante } from '../lib/foco.js'
import { CicloFoco } from './TelaFoco.jsx'
import ListaSubtarefas from './ListaSubtarefas.jsx'

// Cartão do topo da tela Hoje: missão em andamento (com ou sem foco) ou a pausa entre focos.
export default function EmAndamento({ missao, sessao, foco, aoPausar, aoConcluir, aoFocar, aoAbrirFoco, avisar, pausada, aoRetomar }) {
  const emFoco = foco?.fase === 'foco' && foco.sessao?.missao_id === missao?.id

  if (!missao && foco?.fase === 'pausa') {
    const p = foco.pausa
    return (
      <section className="em-andamento em-andamento-pausa" aria-label="Pausa entre focos">
        <div className="em-andamento-texto">
          <span className="rotulo rotulo-azul">
            {p.acabou ? 'PAUSA ACABOU' : p.longa ? 'PAUSA LONGA' : 'PAUSA'} <CicloFoco feitos={foco.feitos} ciclos={foco.ciclos} />
          </span>
          <div className="em-andamento-titulo">{foco.missaoDaPausa ? `Próximo: ${foco.missaoDaPausa.titulo}` : 'Respire um pouco'}</div>
          <div className="em-andamento-meta">{p.acabou ? 'Hora de voltar ao foco.' : 'O tempo da missão está parado durante a pausa.'}</div>
        </div>
        <span className="cronometro" role="timer" aria-live="off">{formatarRestante(p.restante)}</span>
        <div className="em-andamento-botoes">
          <button type="button" className="botao botao-contorno" onClick={foco.fecharPausa}>
            Encerrar pausa
          </button>
          {foco.missaoDaPausa && (
            <button type="button" className="botao botao-ouro" onClick={() => aoFocar(foco.missaoDaPausa)}>
              {p.acabou ? 'Voltar ao foco' : 'Pular pausa'}
            </button>
          )}
        </div>
      </section>
    )
  }

  if (!missao && pausada) {
    return (
      <section className="em-andamento em-andamento-pausada" aria-label="Missão pausada">
        <div className="em-andamento-texto">
          <span className="rotulo rotulo-azul">PAUSADA · CONTINUE DE ONDE PAROU</span>
          <div className="em-andamento-titulo">{pausada.titulo}</div>
          <div className="em-andamento-meta">
            {[`Rank ${pausada.rank}`, pausada.grupo, pausada.tempo_gasto_seg > 0 ? `${formatarDuracao(pausada.tempo_gasto_seg)} feitos` : null].filter(Boolean).join(' · ')}
          </div>
        </div>
        <div className="em-andamento-botoes">
          {aoFocar && (
            <button type="button" className="botao botao-contorno" onClick={() => aoFocar(pausada)}>
              Focar
            </button>
          )}
          <button type="button" className="botao botao-azul" onClick={() => aoRetomar(pausada)}>
            Retomar
          </button>
        </div>
      </section>
    )
  }

  if (!missao) {
    return (
      <section className="em-andamento em-andamento-vazio" aria-label="Missão em andamento">
        <span className="rotulo rotulo-azul">NENHUMA MISSÃO EM ANDAMENTO</span>
        <span className="texto-suave">Toque em "Iniciar" numa missão para começar o cronômetro, ou em "Focar" para um bloco de foco.</span>
      </section>
    )
  }

  const inicio = sessao?.missao_id === missao.id ? sessao.inicio : null
  const meta = [
    `Rank ${missao.rank}`,
    missao.estimativa_min ? `estimado ${formatarDuracao(missao.estimativa_min * 60)}` : null,
    missao.focos_feitos > 0 ? `${missao.focos_feitos} ${missao.focos_feitos === 1 ? 'foco' : 'focos'}` : null,
    missao.pedido_por ? `pedido por ${missao.pedido_por}` : null,
    `+${RANKS[missao.rank].xp + (missao.emergencia ? 10 : 0)} XP`
  ].filter(Boolean)

  if (emFoco) {
    const s = foco.sessao
    const fracao = s.duracao > 0 ? 1 - s.restante / s.duracao : 1
    return (
      <section className="em-andamento em-andamento-foco" aria-label="Missão em foco">
        <div className="em-andamento-texto">
          <span className="rotulo">
            FOCO {foco.numero} DE {foco.ciclos} <CicloFoco feitos={foco.feitos} ciclos={foco.ciclos} emFoco />
          </span>
          <div className="em-andamento-titulo">{missao.titulo}</div>
          <div className="em-andamento-meta">
            {meta.join(' · ')} · total <Cronometro segundosAnteriores={missao.tempo_gasto_seg} inicio={inicio} />
          </div>
          <div className="barra barra-fina barra-foco" aria-hidden="true">
            <span className="barra-preenchida" style={{ width: `${Math.round(fracao * 100)}%` }} />
          </div>
          <ListaSubtarefas key={missao.id} missao={missao} avisar={avisar} aoConcluir={aoConcluir} compacta />
        </div>
        <button type="button" className="cronometro cronometro-foco" onClick={aoAbrirFoco} title="Abrir a tela de foco" role="timer" aria-live="off">
          {formatarRestante(s.restante)}
        </button>
        <div className="em-andamento-botoes">
          <button type="button" className="botao botao-contorno" onClick={() => aoPausar(missao)} title="Para o foco agora (sem o XP do foco)">
            Encerrar foco
          </button>
          <button type="button" className="botao botao-ouro" onClick={() => aoConcluir(missao)}>
            Concluir
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="em-andamento" aria-label="Missão em andamento">
      <div className="em-andamento-texto">
        <span className="rotulo rotulo-azul">EM ANDAMENTO</span>
        <div className="em-andamento-titulo">{missao.titulo}</div>
        <div className="em-andamento-meta">{meta.join(' · ')}</div>
        <ListaSubtarefas key={missao.id} missao={missao} avisar={avisar} aoConcluir={aoConcluir} compacta />
      </div>
      <Cronometro className="cronometro" segundosAnteriores={missao.tempo_gasto_seg} inicio={inicio} />
      <div className="em-andamento-botoes">
        {aoFocar && (
          <button type="button" className="botao botao-contorno" onClick={() => aoFocar(missao)} title="Transforma em um bloco de foco com pausa no final">
            Focar
          </button>
        )}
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
