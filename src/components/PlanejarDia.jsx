import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQuadro } from '../lib/useQuadro.js'
import { cabeNoDia, LIMITES, usoDoDia } from '../lib/prioridade.js'
import { formatarMin, minutosDaMissao, minutosDisponiveis, textoDaCarga } from '../lib/estimativa.js'
import { ordemDoDia, prazoPerto, veioDeAntes } from '../lib/planejamento.js'
import { dataPorExtenso, hojeISO, nomeDoDiaFrase } from '../lib/tempo.js'
import { SEM_GRUPO, gruposDaLista, passaGrupo } from '../lib/grupos.js'
import Limites from './Limites.jsx'
import Rank from './Rank.jsx'
import EtiquetaPrazo from './EtiquetaPrazo.jsx'
import { EtiquetaGrupo } from './EtiquetasMissao.jsx'
import FiltroGrupo from './FiltroGrupo.jsx'

const PASSOS = [
  ['antes', 'O que ficou de antes'],
  ['prazos', 'Prazos chegando'],
  ['escolher', 'Escolher do Quadro'],
  ['ordem', 'Ordem do dia'],
  ['pronto', 'Pronto']
]

function Linha({ missao: m, children, apagada = false }) {
  return (
    <li className={`missao planejar-item ${apagada ? 'planejar-item-feito' : ''}`}>
      <Rank rank={m.rank} />
      <div className="missao-texto">
        <div className="missao-titulo">{m.titulo}</div>
        <div className="missao-meta">
          <span className="etiqueta" title={m.estimativa_min ? 'Estimativa' : 'Tempo típico do rank'}>
            ⏳ {formatarMin(minutosDaMissao(m))}
          </span>
          {m.contexto && <span className="contexto">{m.contexto}</span>}
          <EtiquetaGrupo missao={m} />
          {m.prazo && <EtiquetaPrazo prazo={m.prazo} />}
          {m.adiada_vezes > 0 && <span className="etiqueta etiqueta-brasa">ADIADA {m.adiada_vezes}x</span>}
          {m.emergencia && <span className="etiqueta etiqueta-brasa">EMERGÊNCIA</span>}
        </div>
      </div>
      <div className="planejar-acoes">{children}</div>
    </li>
  )
}

// Passo a passo de uns 3 minutos para montar um dia que cabe nas horas
export default function PlanejarDia({ missoes, acoes, planejamento, avisar, aoFechar, aoComecar, aoMudarHoje }) {
  const hoje = hojeISO()
  const quadro = useQuadro()
  const [passo, setPasso] = useState(0)
  const [decididas, setDecididas] = useState(() => new Set())
  const [ocupado, setOcupado] = useState(null)
  const [grupo, setGrupo] = useState('')
  const [ordem, setOrdem] = useState(null) // ids na ordem escolhida (null = a atual)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && aoFechar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar])

  const uso = usoDoDia(missoes)
  const disponivel = minutosDisponiveis(hoje)
  const abertas = missoes.filter((m) => m.status !== 'concluida')
  const deAntes = abertas.filter((m) => veioDeAntes(m, hoje))
  const comPrazo = [...quadro.semData, ...quadro.agendadas].filter((m) => prazoPerto(m, hoje))
  const grupos = gruposDaLista(quadro.semData)
  const grupoAtivo = grupo === SEM_GRUPO || grupos.includes(grupo) ? grupo : ''
  const doQuadro = quadro.semData.filter((m) => passaGrupo(m, grupoAtivo))

  // Lista da ordem: as abertas de hoje (sem as Diárias, que têm horário próprio)
  const paraOrdenar = abertas.filter((m) => !m.recorrencia_id)
  const ordenadas = useMemo(() => {
    if (!ordem) return paraOrdenar
    const pos = new Map(ordem.map((id, i) => [id, i]))
    return [...paraOrdenar].sort((a, b) => (pos.get(a.id) ?? 999) - (pos.get(b.id) ?? 999))
  }, [ordem, paraOrdenar])

  async function rodar(id, fn, ok) {
    setOcupado(id)
    try {
      const r = await fn()
      if (typeof r === 'string') throw new Error(r)
      if (ok) avisar(ok)
      setDecididas((s) => new Set(s).add(id))
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setOcupado(null)
    }
  }

  function trazerParaHoje(m) {
    if (!cabeNoDia(m.rank, m.emergencia, uso)) {
      return avisar(`Hoje já está cheio no rank ${m.rank} (${uso[m.rank]}/${LIMITES[m.rank]}). Escolha outra ou marque outro dia.`, 'erro')
    }
    const depois = uso.min + minutosDaMissao(m)
    rodar(
      m.id,
      async () => {
        await quadro.acoes.agendar(m.id, { data: hoje, hora: m.hora_planejada ?? null, lembrar_em: m.lembrar_em ?? null })
        await aoMudarHoje?.()
      },
      depois > disponivel ? `Trazida para hoje. ${textoDaCarga(depois, disponivel)}.` : 'Trazida para hoje.')
  }

  function mover(i, delta) {
    const ids = ordenadas.map((m) => m.id)
    const j = i + delta
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    setOrdem(ids)
  }

  async function salvarOrdem() {
    if (!ordem) return true
    try {
      // As de fora da lista (Diárias) continuam no fim, na ordem atual
      const resto = abertas.filter((m) => m.recorrencia_id).map((m) => m.id)
      await acoes.reordenar([...ordenadas.map((m) => m.id), ...resto])
      return true
    } catch (e) {
      avisar(e.message, 'erro')
      return false
    }
  }

  async function concluir(comecar) {
    setSalvando(true)
    if (!(await salvarOrdem())) return setSalvando(false)
    const resumo = { missoes: abertas.length, minutos: uso.min, disponivel }
    const r = await planejamento.concluir(hoje, resumo)
    setSalvando(false)
    avisar(r.xp ? `Dia planejado. +${r.xp} XP` : r.confirmado ? 'Planejamento salvo.' : 'Planejamento salvo (sem internet; o XP entra quando a conexão voltar).', 'sucesso')
    aoFechar()
    if (comecar && ordenadas[0]) aoComecar(ordenadas[0])
  }

  const chave = PASSOS[passo][0]
  let corpo = null
  if (chave === 'antes') {
    corpo = deAntes.length === 0 ? (
      <p className="vazio">Nada ficou de dias anteriores. Bom começo!</p>
    ) : (
      <>
        <p className="texto-suave">Estas passaram de outro dia para hoje. Decida cada uma: fica hoje, vai para amanhã ou volta para o Quadro.</p>
        <ul className="lista">
          {deAntes.map((m) => (
            <Linha key={m.id} missao={m} apagada={decididas.has(m.id)}>
              <button type="button" className="botao botao-contorno botao-pequeno" disabled={ocupado === m.id} onClick={() => setDecididas((s) => new Set(s).add(m.id))}>
                Fica hoje
              </button>
              <button type="button" className="botao botao-contorno botao-pequeno" disabled={ocupado === m.id} onClick={() => rodar(m.id, () => acoes.adiarParaAmanha(m.id), 'Vai para amanhã.')}>
                Amanhã
              </button>
              <button
                type="button"
                className="botao botao-contorno botao-pequeno"
                disabled={ocupado === m.id}
                onClick={() => rodar(m.id, () => acoes.salvar(m.id, { data_planejada: null, hora_planejada: null, lembrar_em: null }), 'Voltou para o Quadro.')}
              >
                Quadro
              </button>
            </Linha>
          ))}
        </ul>
      </>
    )
  } else if (chave === 'prazos') {
    corpo = comPrazo.length === 0 ? (
      <p className="vazio">Nenhuma missão fora de hoje com prazo até amanhã.</p>
    ) : (
      <>
        <p className="texto-suave">Estas têm prazo vencido, hoje ou amanhã, mas não estão no dia de hoje.</p>
        <ul className="lista">
          {comPrazo.map((m) => (
            <Linha key={m.id} missao={m} apagada={decididas.has(m.id)}>
              <span className="texto-fraco planejar-onde">{m.data_planejada ? nomeDoDiaFrase(m.data_planejada) : 'Quadro'}</span>
              <button type="button" className="botao botao-ouro botao-pequeno" disabled={ocupado === m.id || decididas.has(m.id)} onClick={() => trazerParaHoje(m)}>
                Trazer para hoje
              </button>
            </Linha>
          ))}
        </ul>
      </>
    )
  } else if (chave === 'escolher') {
    corpo = (
      <>
        <div className="planejar-cabecalho">
          <p className="texto-suave">Puxe do Quadro o que cabe hoje. A barra de horas mostra quanto do dia já está ocupado.</p>
          <FiltroGrupo grupos={grupos} valor={grupoAtivo} aoMudar={setGrupo} />
        </div>
        {quadro.carregando && quadro.semData.length === 0 ? (
          <p className="texto-fraco">Carregando o Quadro…</p>
        ) : doQuadro.length === 0 ? (
          <p className="vazio">{grupoAtivo ? 'Nada deste grupo no Quadro.' : 'O Quadro está vazio.'}</p>
        ) : (
          <ul className="lista">
            {doQuadro.map((m) => (
              <Linha key={m.id} missao={m} apagada={decididas.has(m.id)}>
                <button
                  type="button"
                  className="botao botao-ouro botao-pequeno"
                  disabled={ocupado === m.id || decididas.has(m.id)}
                  title={cabeNoDia(m.rank, m.emergencia, uso) ? 'Trazer para hoje' : `Hoje está cheio no rank ${m.rank}`}
                  onClick={() => trazerParaHoje(m)}
                >
                  Hoje
                </button>
              </Linha>
            ))}
          </ul>
        )}
      </>
    )
  } else if (chave === 'ordem') {
    corpo = ordenadas.length === 0 ? (
      <p className="vazio">Nenhuma missão aberta para hoje.</p>
    ) : (
      <>
        <div className="planejar-cabecalho">
          <p className="texto-suave">Por onde começar? Use as setas ou peça uma sugestão (emergências, prazos, Matriz e rank).</p>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setOrdem(ordemDoDia(paraOrdenar).map((m) => m.id))}>
            Sugerir ordem
          </button>
        </div>
        <ol className="lista planejar-ordem">
          {ordenadas.map((m, i) => (
            <Linha key={m.id} missao={m}>
              <span className="planejar-numero" aria-hidden="true">{i + 1}</span>
              <button type="button" className="botao-icone" aria-label={`Subir ${m.titulo}`} disabled={i === 0} onClick={() => mover(i, -1)}>
                ▲
              </button>
              <button type="button" className="botao-icone" aria-label={`Descer ${m.titulo}`} disabled={i === ordenadas.length - 1} onClick={() => mover(i, 1)}>
                ▼
              </button>
            </Linha>
          ))}
        </ol>
      </>
    )
  } else {
    const primeira = ordenadas[0]
    corpo = (
      <div className="planejar-pronto">
        <p>
          <strong>{abertas.length}</strong> {abertas.length === 1 ? 'missão aberta' : 'missões abertas'} hoje · {textoDaCarga(uso.min, disponivel)}.
        </p>
        {uso.min > disponivel && <p className="msg msg-aviso">O dia passou das horas disponíveis. Dá para seguir, mas talvez algo precise ir para amanhã.</p>}
        {primeira && (
          <p className="texto-suave">
            Primeira missão: <strong>{primeira.titulo}</strong>
          </p>
        )}
        <div className="planejar-botoes-final">
          {primeira && (
            <button type="button" className="botao botao-ouro" disabled={salvando} onClick={() => concluir(true)}>
              {planejamento.feitoHoje ? 'Salvar e começar' : 'Concluir (+5 XP) e começar'}
            </button>
          )}
          <button type="button" className="botao botao-contorno" disabled={salvando} onClick={() => concluir(false)}>
            {planejamento.feitoHoje ? 'Salvar' : 'Concluir planejamento (+5 XP)'}
          </button>
        </div>
      </div>
    )
  }

  return createPortal(
    <div className="tela-revisao" role="dialog" aria-modal="true" aria-labelledby="titulo-planejar">
      <div className="revisao-caixa moldura">
        <header className="revisao-topo">
          <div>
            <span className="rotulo">PLANEJAR O DIA · {dataPorExtenso(hoje).toUpperCase()}</span>
            <h2 id="titulo-planejar" className="revisao-titulo">
              {passo + 1}. {PASSOS[passo][1]}
            </h2>
          </div>
          <button type="button" className="botao-icone" onClick={aoFechar} aria-label="Fechar o planejamento" title="Fechar (Esc)">
            ✕
          </button>
        </header>
        <nav className="revisao-passos" aria-label="Passos do planejamento">
          {PASSOS.map(([k, nome], i) => (
            <button key={k} type="button" className={`revisao-ponto ${i === passo ? 'revisao-ponto-atual' : ''} ${i < passo ? 'revisao-ponto-feito' : ''}`} aria-current={i === passo ? 'step' : undefined} title={nome} aria-label={`${i + 1}. ${nome}`} onClick={() => setPasso(i)} />
          ))}
        </nav>
        <div className="planejar-limites">
          <Limites uso={uso} rotulo="Limites e horas de hoje" dia={hoje} />
        </div>
        <div className="revisao-corpo">{corpo}</div>
        <footer className="revisao-rodape">
          <button type="button" className="botao botao-contorno" disabled={passo === 0} onClick={() => setPasso((p) => p - 1)}>
            Voltar
          </button>
          <span className="texto-fraco">
            {passo + 1} de {PASSOS.length}
          </span>
          {passo < PASSOS.length - 1 ? (
            <button type="button" className="botao botao-ouro" onClick={() => setPasso((p) => p + 1)}>
              Próximo
            </button>
          ) : (
            <span />
          )}
        </footer>
      </div>
    </div>,
    document.body
  )
}
