import { useState } from 'react'
import { vidaDoChefao } from '../lib/tesouro.js'
import { somarDias } from '../lib/tempo.js'
import Rank from './Rank.jsx'

// Chefão em pixel art (desenho original): . vazio, k contorno, r corpo, d sombra, o olho, w dente, g chifre
const DESENHO = [
  '..g..........g..',
  '..gg........gg..',
  '...gkkkkkkkkg...',
  '..kkrrrrrrrrkk..',
  '.krrrrrrrrrrrrk.',
  '.krrookrrkoorrk.',
  '.krrookrrkoorrk.',
  'kkrrrrrrrrrrrrkk',
  'krdrrkwkkwkrrdrk',
  'krddrkkkkkkrddrk',
  '.kdddrrrrrrdddk.',
  '..kkddddddddkk..',
  '.kk.kkd..dkk.kk.',
  'kk...kk..kk...kk'
]
const CORES = { k: '#1a0d0a', r: '#a8402a', d: '#6e2418', o: '#f3d36b', w: '#f1e6cf', g: '#d9b766' }

export function ChefaoPixel({ derrotado = false, tamanho = 64 }) {
  const larg = DESENHO[0].length
  return (
    <svg className={`chefao-pixel ${derrotado ? 'chefao-derrotado' : ''}`} viewBox={`0 0 ${larg} ${DESENHO.length}`} width={tamanho} height={(tamanho * DESENHO.length) / larg} shapeRendering="crispEdges" aria-hidden="true">
      {DESENHO.flatMap((linha, y) =>
        [...linha].map((c, x) => (c === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={derrotado && c !== 'k' ? '#5a5248' : CORES[c]} />))
      )}
    </svg>
  )
}

// Cartão "Chefão da semana": escolher uma missão S ou A e vencer até domingo (+30 XP e 15 de ouro)
export default function CartaoChefao({ chefao, avisar }) {
  const [escolhendo, setEscolhendo] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const c = chefao.chefe
  const m = c?.missao
  const vida = vidaDoChefao(m)
  const derrotado = Boolean(c?.derrotado_em)

  async function abrirEscolha() {
    setEscolhendo(true)
    await chefao.buscarCandidatas()
  }
  async function escolher(id) {
    setSalvando(true)
    try {
      await chefao.definir(id)
      avisar(id ? 'Chefão da semana escolhido. Vença até domingo!' : 'Chefão removido.')
      setEscolhendo(false)
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="painel cartao-chefao" aria-labelledby="titulo-chefao">
      <h2 id="titulo-chefao" className="painel-titulo">
        CHEFÃO DA SEMANA
      </h2>
      {c && m ? (
        <div className="chefao-corpo">
          <ChefaoPixel derrotado={derrotado} />
          <div className="chefao-info">
            <div className="chefao-nome">
              <Rank rank={m.rank} tamanho="pequeno" /> {m.titulo}
            </div>
            {derrotado ? (
              <p className="chefao-vitoria">Derrotado! +30 XP e 15 de ouro.</p>
            ) : (
              <>
                <div className="chefao-vida" role="progressbar" aria-label="Vida do chefão" aria-valuenow={vida} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${vida}%` }} />
                </div>
                <p className="texto-fraco chefao-nota">
                  {m.subtarefas?.length ? `Cada passo feito tira vida. ` : 'Conclua a missão para derrotá-lo. '}Até domingo, {somarDias(c.semana, 6).slice(8, 10)}/{somarDias(c.semana, 6).slice(5, 7)}.
                </p>
              </>
            )}
          </div>
        </div>
      ) : (
        <p className="texto-suave painel-nota">Escolha uma missão S ou A para ser o chefão: vencer até domingo vale +30 XP e 15 de ouro.</p>
      )}
      {!derrotado &&
        (escolhendo ? (
          <div className="chefao-escolha">
            {chefao.candidatas.length === 0 ? (
              <p className="texto-fraco">Nenhuma missão S ou A aberta. Crie uma (ou mude o rank) e volte aqui.</p>
            ) : (
              <ul className="lista chefao-lista">
                {chefao.candidatas.map((x) => (
                  <li key={x.id}>
                    <button type="button" className="chefao-opcao" disabled={salvando} onClick={() => escolher(x.id)}>
                      <Rank rank={x.rank} tamanho="pequeno" /> <span>{x.titulo}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="chefao-botoes">
              {c && (
                <button type="button" className="botao botao-contorno botao-pequeno" disabled={salvando} onClick={() => escolher(null)}>
                  Sem chefão
                </button>
              )}
              <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEscolhendo(false)}>
                Fechar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={abrirEscolha}>
            {c ? 'Trocar chefão' : 'Escolher chefão'}
          </button>
        ))}
    </section>
  )
}
