import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { formatarRestante } from '../lib/foco.js'
import { formatarDuracao } from '../lib/tempo.js'
import Rank from './Rank.jsx'
import ListaSubtarefas from './ListaSubtarefas.jsx'

// Quadradinhos do ciclo: os focos já feitos ficam acesos; o atual pisca
export function CicloFoco({ feitos, ciclos, emFoco = false }) {
  return (
    <span className="ciclo-foco" aria-hidden="true">
      {Array.from({ length: ciclos }, (_, i) => (
        <span key={i} className={`ciclo-ponto ${i < feitos ? 'ciclo-feito' : ''} ${emFoco && i === feitos ? 'ciclo-atual' : ''}`} />
      ))}
    </span>
  )
}

// Tela cheia do foco: tempo grande, a missão e os botões. Esc minimiza.
export default function TelaFoco({ foco, aoFechar, aoConcluir, aoEncerrarFoco, avisar }) {
  const { fase, sessao, missao, pausa, missaoDaPausa, numero, ciclos, feitos } = foco

  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar])

  useEffect(() => {
    if (!fase) aoFechar()
  }, [fase, aoFechar])
  if (!fase) return null

  const emFoco = fase === 'foco'
  const restante = emFoco ? sessao.restante : pausa.restante
  const duracao = emFoco ? sessao.duracao : pausa.duracao
  const fracao = duracao > 0 ? 1 - restante / duracao : 1
  const rotulo = emFoco ? `FOCO ${numero} DE ${ciclos}` : pausa.acabou ? 'PAUSA ACABOU' : pausa.longa ? 'PAUSA LONGA' : 'PAUSA'
  const alvo = emFoco ? missao : missaoDaPausa

  return createPortal(
    <div className={`tela-foco ${emFoco ? 'tela-foco-ativa' : 'tela-foco-pausa'}`} role="dialog" aria-modal="true" aria-label="Modo foco">
      <button type="button" className="tela-foco-minimizar" onClick={aoFechar} title="Minimizar (Esc)" aria-label="Minimizar modo foco">
        –
      </button>
      <div className="tela-foco-centro">
        <span className={`rotulo ${emFoco ? '' : 'rotulo-azul'}`}>{rotulo}</span>
        <CicloFoco feitos={feitos} ciclos={ciclos} emFoco={emFoco} />
        <div className="tela-foco-tempo" role="timer" aria-live="off">
          {formatarRestante(restante)}
        </div>
        <div className="tela-foco-barra" aria-hidden="true">
          <span style={{ width: `${Math.min(100, Math.max(0, fracao * 100))}%` }} />
        </div>
        {alvo ? (
          <div className="tela-foco-missao">
            <Rank rank={alvo.rank} />
            <div>
              <div className="tela-foco-titulo">{emFoco ? alvo.titulo : `Próximo: ${alvo.titulo}`}</div>
              <div className="texto-suave">
                {[
                  alvo.contexto,
                  alvo.focos_feitos > 0 ? `${alvo.focos_feitos} ${alvo.focos_feitos === 1 ? 'foco' : 'focos'}` : null,
                  alvo.tempo_gasto_seg > 0 ? `já feito: ${formatarDuracao(alvo.tempo_gasto_seg)}` : null
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            </div>
          </div>
        ) : (
          !emFoco && <p className="texto-suave">Respire, beba água, estique as pernas.</p>
        )}
        {emFoco && missao && (
          <div className="tela-foco-passos">
            <ListaSubtarefas key={missao.id} missao={missao} avisar={avisar} aoConcluir={aoConcluir} compacta />
          </div>
        )}
        <div className="tela-foco-botoes">
          {emFoco ? (
            <>
              <button type="button" className="botao botao-contorno" onClick={() => aoEncerrarFoco(missao)}>
                Encerrar foco
              </button>
              <button type="button" className="botao botao-ouro" onClick={() => aoConcluir(missao)}>
                Concluir missão
              </button>
            </>
          ) : (
            <>
              <button type="button" className="botao botao-contorno" onClick={foco.fecharPausa}>
                Encerrar pausa
              </button>
              {missaoDaPausa && (
                <button type="button" className="botao botao-ouro" onClick={() => foco.focar(missaoDaPausa)}>
                  {pausa.acabou ? 'Voltar ao foco' : 'Pular pausa e focar'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
