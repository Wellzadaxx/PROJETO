import { useEffect, useMemo, useRef, useState } from 'react'
import { DIAS_SEMANA, descreverDias } from '../lib/contextos.js'
import { MUSCULOS, filtrarExercicios, formatarNumero, useExercicios } from '../lib/academia.js'
import { useRotina, useSessaoTreino, useUltimosTreinos, volumeDe } from '../lib/treino.js'
import { formatarDuracao } from '../lib/tempo.js'

const LETRAS = 'ABCDEFGHIJ'
const DESCANSOS = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300]
const doisDigitos = (n) => String(n).padStart(2, '0')
const relogio = (seg) => `${Math.floor(seg / 60)}:${doisDigitos(Math.max(0, seg) % 60)}`

function useAgora(ativo = true, passoMs = 1000) {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (!ativo) return
    const t = setInterval(() => setAgora(Date.now()), passoMs)
    return () => clearInterval(t)
  }, [ativo, passoMs])
  return agora
}

function bipe() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 880
    g.gain.value = 0.15
    o.connect(g)
    g.connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.25)
  } catch {
    // sem áudio
  }
}

// ---------- Escolher exercício da biblioteca ----------
function EscolherExercicio({ aoEscolher, aoFechar, jaNoDia }) {
  const { exercicios } = useExercicios()
  const [texto, setTexto] = useState('')
  const [musculo, setMusculo] = useState(null)
  const lista = useMemo(() => filtrarExercicios(exercicios, { texto, musculo }).slice(0, 60), [exercicios, texto, musculo])
  return (
    <div className="escolher-exercicio" role="dialog" aria-label="Escolher exercício">
      <div className="escolher-topo">
        <strong>Adicionar exercício</strong>
        <button type="button" className="botao-icone" aria-label="Fechar" onClick={aoFechar}>
          ✕
        </button>
      </div>
      <input type="search" className="campo-busca" placeholder="Buscar exercício" aria-label="Buscar exercício para a rotina" value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
      <div className="filtro-linha" role="group" aria-label="Músculo">
        {MUSCULOS.map((m) => (
          <button key={m} type="button" className={`filtro filtro-pequeno ${musculo === m ? 'filtro-ativo' : ''}`} aria-pressed={musculo === m} onClick={() => setMusculo(musculo === m ? null : m)}>
            {m}
          </button>
        ))}
      </div>
      <ul className="lista escolher-lista">
        {lista.map((e) => (
          <li key={e.id}>
            <button type="button" className="escolher-opcao" onClick={() => aoEscolher(e)}>
              <span>
                {e.nome}
                {jaNoDia.includes(e.id) && <span className="texto-fraco"> · já está neste dia</span>}
              </span>
              <span className="texto-fraco">
                {e.musculo} · {e.equipamento}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Editor da rotina ----------
function EditorDia({ dia, i, total, acoes, avisar, tentar }) {
  const [nome, setNome] = useState(dia.nome)
  const [escolhendo, setEscolhendo] = useState(false)
  const alternarDia = (v) => {
    const dias = dia.dias_semana.includes(v) ? dia.dias_semana.filter((d) => d !== v) : [...dia.dias_semana, v].sort()
    tentar(() => acoes.atualizarDia(dia.id, { dias_semana: dias }))
  }
  return (
    <section className="painel editor-dia" aria-label={`Dia ${dia.nome}`}>
      <div className="editor-dia-topo">
        <label className="campo editor-dia-nome">
          <span className="rotulo">NOME DO DIA</span>
          <input type="text" maxLength={40} value={nome} onChange={(e) => setNome(e.target.value)} onBlur={() => nome.trim() && nome.trim() !== dia.nome && tentar(() => acoes.atualizarDia(dia.id, { nome: nome.trim() }))} />
        </label>
        <div className="editor-dia-botoes">
          <button type="button" className="botao-icone" aria-label="Subir dia" disabled={i === 0} onClick={() => tentar(() => acoes.moverDia(dia.id, -1))}>
            ↑
          </button>
          <button type="button" className="botao-icone" aria-label="Descer dia" disabled={i === total - 1} onClick={() => tentar(() => acoes.moverDia(dia.id, 1))}>
            ↓
          </button>
          <button
            type="button"
            className="botao-icone"
            aria-label={`Apagar ${dia.nome}`}
            onClick={() => {
              if (window.confirm(`Apagar o dia "${dia.nome}" e os exercícios dele? Os treinos já feitos continuam no histórico.`)) tentar(() => acoes.apagarDia(dia.id))
            }}
          >
            ✕
          </button>
        </div>
      </div>
      <div className="dias-semana" role="group" aria-label="Dias da semana">
        <span className="rotulo">DIAS:</span>
        {DIAS_SEMANA.map((d) => (
          <button key={d.valor} type="button" className={`dia-semana ${dia.dias_semana.includes(d.valor) ? 'dia-semana-ativo' : ''}`} aria-pressed={dia.dias_semana.includes(d.valor)} aria-label={d.nome} title={d.nome} onClick={() => alternarDia(d.valor)}>
            {d.nome.slice(0, 3)}
          </button>
        ))}
      </div>
      {dia.exercicios.length === 0 && <p className="texto-fraco">Nenhum exercício ainda.</p>}
      <ol className="editor-exercicios">
        {dia.exercicios.map((e, k) => (
          <li key={e.id} className="editor-exercicio">
            <div className="editor-exercicio-topo">
              <strong>{e.exercicio?.nome}</strong>
              <span className="editor-dia-botoes">
                <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Subir ${e.exercicio?.nome}`} disabled={k === 0} onClick={() => tentar(() => acoes.moverExercicio(dia.id, e.id, -1))}>
                  ↑
                </button>
                <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Descer ${e.exercicio?.nome}`} disabled={k === dia.exercicios.length - 1} onClick={() => tentar(() => acoes.moverExercicio(dia.id, e.id, 1))}>
                  ↓
                </button>
                <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Tirar ${e.exercicio?.nome}`} onClick={() => tentar(() => acoes.removerExercicio(e.id))}>
                  ✕
                </button>
              </span>
            </div>
            <div className="editor-exercicio-campos">
              <label>
                <span className="rotulo">SÉRIES</span>
                <select value={e.series} onChange={(ev) => tentar(() => acoes.atualizarExercicio(e.id, { series: Number(ev.target.value) }))}>
                  {Array.from({ length: 10 }, (_, n) => n + 1).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                <span className="rotulo">REPS</span>
                <span className="faixa-reps">
                  <select aria-label="Mínimo de repetições" value={e.reps_min} onChange={(ev) => tentar(() => acoes.atualizarExercicio(e.id, { reps_min: Number(ev.target.value), reps_max: Math.max(e.reps_max, Number(ev.target.value)) }))}>
                    {Array.from({ length: 30 }, (_, n) => n + 1).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                  –
                  <select aria-label="Máximo de repetições" value={e.reps_max} onChange={(ev) => tentar(() => acoes.atualizarExercicio(e.id, { reps_max: Number(ev.target.value), reps_min: Math.min(e.reps_min, Number(ev.target.value)) }))}>
                    {Array.from({ length: 30 }, (_, n) => n + 1).map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </span>
              </label>
              <label>
                <span className="rotulo">RIR</span>
                <select value={e.rir_alvo ?? ''} onChange={(ev) => tentar(() => acoes.atualizarExercicio(e.id, { rir_alvo: ev.target.value === '' ? null : Number(ev.target.value) }))}>
                  <option value="">–</option>
                  {[0, 1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="rotulo">DESCANSO</span>
                <select value={e.descanso_s} onChange={(ev) => tentar(() => acoes.atualizarExercicio(e.id, { descanso_s: Number(ev.target.value) }))}>
                  {[...new Set([...DESCANSOS, e.descanso_s])].sort((a, b) => a - b).map((n) => (
                    <option key={n} value={n}>
                      {relogio(n)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </li>
        ))}
      </ol>
      {escolhendo ? (
        <EscolherExercicio
          jaNoDia={dia.exercicios.map((e) => e.exercicio_id)}
          aoFechar={() => setEscolhendo(false)}
          aoEscolher={(ex) =>
            tentar(async () => {
              await acoes.adicionarExercicio(dia.id, ex)
              avisar(`${ex.nome} adicionado.`)
            })
          }
        />
      ) : (
        <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEscolhendo(true)}>
          + Exercício
        </button>
      )}
    </section>
  )
}

function EditorRotina({ rotina, acoes, avisar, aoFechar }) {
  const [nome, setNome] = useState(rotina.nome)
  const [ocupado, setOcupado] = useState(false)
  const tentar = async (fn) => {
    setOcupado(true)
    try {
      await fn()
    } catch (e) {
      avisar(navigator.onLine ? e.message : 'Editar a rotina precisa de internet.', 'erro')
    } finally {
      setOcupado(false)
    }
  }
  return (
    <div className={`editor-rotina ${ocupado ? 'ocupado' : ''}`}>
      <div className="editor-rotina-topo">
        <label className="campo">
          <span className="rotulo">NOME DA ROTINA</span>
          <input type="text" maxLength={60} value={nome} onChange={(e) => setNome(e.target.value)} onBlur={() => tentar(() => acoes.renomearRotina(nome))} />
        </label>
        <button type="button" className="botao botao-ouro" onClick={aoFechar}>
          Concluir edição
        </button>
      </div>
      <p className="texto-fraco painel-nota">Cada dia que tiver dias da semana marcados vira a missão "Treino: nome do dia" no Hoje, nesses dias.</p>
      {rotina.dias.map((d, i) => (
        <EditorDia key={d.id} dia={d} i={i} total={rotina.dias.length} acoes={acoes} avisar={avisar} tentar={tentar} />
      ))}
      <button type="button" className="botao botao-contorno" onClick={() => tentar(() => acoes.criarDia(`Treino ${LETRAS[rotina.dias.length] ?? rotina.dias.length + 1}`))}>
        + Dia de treino
      </button>
    </div>
  )
}

// ---------- Tela do treino em andamento ----------
function BarraDescanso({ descanso, aoAjustar }) {
  const agora = useAgora(Boolean(descanso), 250)
  const avisado = useRef(null)
  const resta = descanso ? Math.ceil((descanso.fim - agora) / 1000) : 0
  useEffect(() => {
    if (!descanso || resta > 0 || avisado.current === descanso.fim) return
    avisado.current = descanso.fim
    navigator.vibrate?.([200, 100, 200])
    bipe()
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('Descanso acabou', { body: `Próxima série de ${descanso.exercicio}`, tag: 'descanso' })
      } catch {
        // alguns navegadores só notificam pelo service worker
      }
    }
  }, [descanso, resta])
  if (!descanso) return null
  const acabou = resta <= 0
  return (
    <div className={`barra-descanso ${acabou ? 'barra-descanso-fim' : ''}`} role="timer" aria-live="polite">
      <div className="barra-descanso-progresso" style={{ width: `${acabou ? 100 : Math.min(100, ((descanso.total - resta) / descanso.total) * 100)}%` }} />
      <span className="barra-descanso-texto">{acabou ? 'Descanso acabou: próxima série!' : `Descanso ${relogio(resta)}`}</span>
      {!acabou && (
        <>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoAjustar(-15)}>
            −15s
          </button>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoAjustar(15)}>
            +15s
          </button>
        </>
      )}
      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoAjustar(null)}>
        {acabou ? 'Fechar' : 'Pular'}
      </button>
    </div>
  )
}

const textoUltima = (h) => {
  const s = h?.ultima?.series
  if (!s?.length) return null
  const pesos = [...new Set(s.map((x) => Number(x.peso)))]
  if (pesos.length === 1) return `${formatarNumero(pesos[0], 2)} kg × ${s.map((x) => x.reps).join(', ')}`
  return s.map((x) => `${formatarNumero(Number(x.peso), 2)}×${x.reps}`).join(', ')
}

function SessaoTreino({ treino, avisar, aoTerminar }) {
  const { sessao } = treino
  const agora = useAgora(true, 1000)
  const [aberto, setAberto] = useState(() => Math.max(0, sessao.exercicios.findIndex((e) => e.linhas.some((l) => !l.feita))))
  const [ocupado, setOcupado] = useState(false)
  const decorrido = Math.round((agora - new Date(sessao.iniciado_em).getTime()) / 1000)
  const feitas = sessao.exercicios.reduce((t, e) => t + e.linhas.filter((l) => l.feita).length, 0)
  const totalSeries = sessao.exercicios.reduce((t, e) => t + e.linhas.length, 0)

  const marcar = async (i, j) => {
    try {
      const r = await treino.marcar(i, j)
      if (r.recorde === 'peso') avisar(`🏆 Recorde de carga em ${r.nome}: ${formatarNumero(r.peso, 2)} kg!`, 'sucesso')
      else if (r.recorde === 'e1rm') avisar(`🏆 Recorde em ${r.nome}: melhor série até hoje (${formatarNumero(r.peso, 2)} kg × ${r.reps}).`, 'sucesso')
      // Terminou as séries deste exercício: abre o próximo
      if (r.completo && i + 1 < sessao.exercicios.length) setAberto(i + 1)
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  const finalizar = async () => {
    const pendentes = totalSeries - feitas
    if (pendentes > 0 && !window.confirm(`Ainda tem ${pendentes} ${pendentes === 1 ? 'série' : 'séries'} sem marcar. Finalizar assim mesmo?`)) return
    setOcupado(true)
    try {
      const resumo = await treino.finalizar()
      aoTerminar(resumo)
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="sessao-treino">
      <div className="sessao-topo">
        <div>
          <h2 className="sessao-nome">{sessao.nome}</h2>
          <span className="texto-fraco">
            {relogio(decorrido)} · {feitas}/{totalSeries} séries
          </span>
        </div>
        <div className="sessao-botoes">
          <button
            type="button"
            className="botao botao-contorno botao-pequeno"
            onClick={async () => {
              if (!window.confirm('Descartar este treino? As séries marcadas serão apagadas e nada conta como feito.')) return
              await treino.descartar()
              aoTerminar(null)
            }}
          >
            Descartar
          </button>
          <button type="button" className="botao botao-ouro" disabled={ocupado} onClick={finalizar}>
            {ocupado ? 'Salvando…' : 'Finalizar treino'}
          </button>
        </div>
      </div>
      <ol className="sessao-exercicios">
        {sessao.exercicios.map((e, i) => {
          const h = sessao.historico?.[e.exercicio_id]
          const ultima = textoUltima(h)
          const completo = e.linhas.every((l) => l.feita)
          return (
            <li key={e.exercicio_id + i} className={`sessao-exercicio ${aberto === i ? 'sessao-exercicio-aberto' : ''} ${completo ? 'sessao-exercicio-completo' : ''}`}>
              <button type="button" className="sessao-exercicio-cabeca" aria-expanded={aberto === i} onClick={() => setAberto(aberto === i ? -1 : i)}>
                <span className="sessao-exercicio-nome">
                  {completo ? '✓ ' : ''}
                  {e.nome}
                </span>
                <span className="texto-fraco">
                  {e.linhas.filter((l) => l.feita).length}/{e.linhas.length}
                </span>
              </button>
              {aberto === i && (
                <div className="sessao-exercicio-corpo">
                  <p className="sessao-meta">
                    Meta: {e.series} × {e.reps_min === e.reps_max ? e.reps_min : `${e.reps_min}–${e.reps_max}`}
                    {e.rir_alvo != null ? ` · RIR ${e.rir_alvo}` : ''} · descanso {relogio(e.descanso_s)}
                  </p>
                  <p className="sessao-ultima">{ultima ? <>Última vez: {ultima}</> : 'Primeira vez neste exercício: escolha um peso confortável.'}</p>
                  {h?.max_peso != null && (
                    <p className="texto-fraco sessao-recorde">
                      Recorde: {formatarNumero(h.max_peso, 2)} kg · melhor 1RM estimado {formatarNumero(h.max_e1rm, 1)} kg
                    </p>
                  )}
                  <table className="tabela-series">
                    <thead>
                      <tr>
                        <th>SÉRIE</th>
                        <th>KG</th>
                        <th>REPS</th>
                        <th>RIR</th>
                        <th aria-label="Feita" />
                      </tr>
                    </thead>
                    <tbody>
                      {e.linhas.map((l, j) => (
                        <tr key={l.id} className={l.feita ? 'serie-feita' : ''}>
                          <td>
                            {l.serie}
                            {l.recorde && (
                              <span className="serie-recorde" title="Recorde">
                                {' '}
                                🏆
                              </span>
                            )}
                          </td>
                          <td>
                            <input type="text" inputMode="decimal" aria-label={`Peso da série ${l.serie} de ${e.nome}`} value={l.peso} disabled={l.feita} placeholder="0" onChange={(ev) => treino.mudarLinha(i, j, { peso: ev.target.value.replace(/[^\d.,]/g, '') })} />
                          </td>
                          <td>
                            <input type="text" inputMode="numeric" aria-label={`Repetições da série ${l.serie} de ${e.nome}`} value={l.reps} disabled={l.feita} placeholder={String(e.reps_max)} onChange={(ev) => treino.mudarLinha(i, j, { reps: ev.target.value.replace(/\D/g, '') })} />
                          </td>
                          <td>
                            <select aria-label={`RIR da série ${l.serie} de ${e.nome}`} value={l.rir} disabled={l.feita} onChange={(ev) => treino.mudarLinha(i, j, { rir: ev.target.value })}>
                              <option value="">–</option>
                              {[0, 1, 2, 3, 4, 5].map((n) => (
                                <option key={n}>{n}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`botao-serie ${l.feita ? 'botao-serie-feita' : ''}`}
                              aria-label={l.feita ? `Desmarcar série ${l.serie} de ${e.nome}` : `Marcar série ${l.serie} de ${e.nome} como feita`}
                              aria-pressed={l.feita}
                              onClick={() => (l.feita ? treino.desmarcar(i, j).catch((er) => avisar(er.message, 'erro')) : marcar(i, j))}
                            >
                              ✓
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="sessao-series-botoes">
                    <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => treino.adicionarSerie(i)}>
                      + Série
                    </button>
                    <button type="button" className="botao botao-contorno botao-pequeno" disabled={e.linhas.length <= 1 || e.linhas.at(-1).feita} onClick={() => treino.removerSerie(i)}>
                      − Série
                    </button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      <BarraDescanso descanso={sessao.descanso} aoAjustar={treino.ajustarDescanso} />
    </div>
  )
}

// ---------- Aba Treino ----------
export default function Treino({ avisar, aoTreinoConcluido }) {
  const { rotina, carregando, erro, acoes } = useRotina()
  const treino = useSessaoTreino()
  const { treinos, carregar: carregarUltimos } = useUltimosTreinos()
  const [editando, setEditando] = useState(false)
  const [nomeNova, setNomeNova] = useState('Minha rotina')
  const [resumo, setResumo] = useState(null)
  const [iniciando, setIniciando] = useState(false)
  const hojeDow = new Date().getDay()

  const comecar = async (dia) => {
    if (!dia.exercicios.length) {
      avisar('Este dia ainda não tem exercícios. Edite a rotina primeiro.', 'erro')
      return
    }
    setIniciando(true)
    try {
      setResumo(null)
      await treino.iniciar(dia)
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {})
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setIniciando(false)
    }
  }

  // Vindo do botão "Treinar" de uma missão do Hoje: começa o treino daquele dia
  useEffect(() => {
    const diaId = sessionStorage.getItem('dm-treino-iniciar')
    if (!diaId || !rotina || treino.sessao) return
    sessionStorage.removeItem('dm-treino-iniciar')
    const dia = rotina.dias.find((d) => d.id === diaId)
    if (dia) comecar(dia)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rotina])

  if (treino.sessao)
    return (
      <SessaoTreino
        treino={treino}
        avisar={avisar}
        aoTerminar={(r) => {
          setResumo(r)
          if (r) {
            avisar(r.xp != null ? `Treino concluído! +${r.xp} XP em Vigor.` : 'Treino concluído! Vai sincronizar quando a internet voltar.', 'sucesso')
            aoTreinoConcluido?.()
            carregarUltimos()
          }
        }}
      />
    )

  if (carregando && !rotina) return <p className="texto-fraco">Carregando a rotina…</p>
  if (erro && !rotina)
    return (
      <p className="msg msg-erro" role="alert">
        Não consegui carregar a rotina: {erro}
      </p>
    )

  if (!rotina)
    return (
      <section className="painel treino-vazio">
        <h2 className="painel-titulo">MONTE SUA ROTINA</h2>
        <p className="texto-suave">Crie a rotina, adicione os dias (ex.: Superior A, Inferior A), escolha os exercícios da biblioteca e marque em quais dias da semana cada um acontece.</p>
        <form
          className="linha-campos"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              await acoes.criarRotina(nomeNova)
              setEditando(true)
            } catch (er) {
              avisar(navigator.onLine ? er.message : 'Criar a rotina precisa de internet.', 'erro')
            }
          }}
        >
          <label className="campo">
            <span className="rotulo">NOME DA ROTINA</span>
            <input type="text" maxLength={60} value={nomeNova} onChange={(e) => setNomeNova(e.target.value)} />
          </label>
          <button type="submit" className="botao botao-ouro">
            Criar rotina
          </button>
        </form>
      </section>
    )

  if (editando) return <EditorRotina rotina={rotina} acoes={acoes} avisar={avisar} aoFechar={() => setEditando(false)} />

  const deHoje = rotina.dias.filter((d) => d.dias_semana.includes(hojeDow))
  return (
    <div className="treino-visao">
      {resumo && (
        <section className="painel treino-resumo" aria-label="Resumo do treino">
          <h2 className="painel-titulo">TREINO CONCLUÍDO</h2>
          <p>
            <strong>{resumo.nome}</strong> · {formatarDuracao(resumo.duracao_s)} · {resumo.series} séries · {formatarNumero(resumo.volume)} kg levantados
            {resumo.xp != null ? ` · +${resumo.xp} XP` : ''}
          </p>
          {resumo.recordes.length > 0 && <p className="texto-ouro">🏆 Recordes: {resumo.recordes.join(' · ')}</p>}
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setResumo(null)}>
            Fechar
          </button>
        </section>
      )}
      <div className="treino-cabecalho">
        <h2 className="treino-rotina-nome">{rotina.nome}</h2>
        <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando(true)}>
          Editar rotina
        </button>
      </div>
      {rotina.dias.length === 0 && (
        <p className="texto-suave">
          A rotina ainda não tem dias.{' '}
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando(true)}>
            Adicionar dias
          </button>
        </p>
      )}
      <ul className="lista dias-treino">
        {rotina.dias.map((d) => (
          <li key={d.id} className={`painel dia-treino ${deHoje.includes(d) ? 'dia-treino-hoje' : ''}`}>
            <div className="dia-treino-topo">
              <div>
                <strong className="dia-treino-nome">{d.nome}</strong>
                {deHoje.includes(d) && <span className="etiqueta etiqueta-ouro">HOJE</span>}
                <div className="texto-fraco">{d.dias_semana.length ? descreverDias(d.dias_semana) : 'sem dia fixo'}</div>
              </div>
              <button type="button" className={`botao ${deHoje.includes(d) ? 'botao-ouro' : 'botao-contorno'}`} disabled={iniciando} onClick={() => comecar(d)}>
                Começar
              </button>
            </div>
            {d.exercicios.length > 0 ? (
              <ol className="dia-treino-exercicios">
                {d.exercicios.map((e) => (
                  <li key={e.id}>
                    {e.exercicio?.nome} <span className="texto-fraco">· {e.series} × {e.reps_min === e.reps_max ? e.reps_min : `${e.reps_min}–${e.reps_max}`}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="texto-fraco">Sem exercícios.</p>
            )}
          </li>
        ))}
      </ul>
      {treinos.length > 0 && (
        <section className="painel ultimos-treinos" aria-labelledby="titulo-ultimos-treinos">
          <h2 id="titulo-ultimos-treinos" className="painel-titulo">
            ÚLTIMOS TREINOS
          </h2>
          <ul className="lista">
            {treinos.map((t) => (
              <li key={t.id} className="ultimo-treino">
                <span>
                  <strong>{t.nome}</strong> <span className="texto-fraco">· {new Date(t.iniciado_em).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</span>
                </span>
                <span className="texto-fraco">
                  {t.series.filter((s) => !s.aquecimento).length} séries · {formatarNumero(volumeDe(t.series))} kg · {formatarDuracao(Math.round((new Date(t.concluido_em) - new Date(t.iniciado_em)) / 1000))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
