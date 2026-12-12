import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useMissoes } from '../lib/useMissoes.js'
import { amanhaISO, formatarDuracao, hojeISO, hojePorExtenso } from '../lib/tempo.js'
import { LIMITES, QUADRANTES, cabeNoDia, ordemSugerida, quadrante, usoDoDia } from '../lib/prioridade.js'
import { Chama, Espada, Mais } from './Icones.jsx'
import Rank from './Rank.jsx'
import EmAndamento from './EmAndamento.jsx'
import ListaOrdenavel from './ListaOrdenavel.jsx'
import NovaMissao from './NovaMissao.jsx'
import EditarMissao from './EditarMissao.jsx'
import Matriz from './Matriz.jsx'
import Acampamento from './Acampamento.jsx'
import MissaoItem from './MissaoItem.jsx'
import { CONTEXTOS } from '../lib/contextos.js'

const EM_BREVE = ['Todas as missões', 'Personagem']
const TITULOS = { hoje: 'Hoje', matriz: 'Matriz', acampamento: 'Acampamento' }

export default function Hoje({ usuario }) {
  const { missoes, emAndamento, emergencias, proximas, concluidas, sessaoAberta, carregando, erro, carregar, acoes } = useMissoes()
  const [aba, setAba] = useState('hoje') // 'hoje' | 'matriz' | 'acampamento'
  const [filtro, setFiltro] = useState('') // contexto ('' = todos)
  const [versaoRotina, setVersaoRotina] = useState(0)
  const [editando, setEditando] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [mostrarConcluidas, setMostrarConcluidas] = useState(false)
  const [novaNoCelular, setNovaNoCelular] = useState(false)
  const timerAviso = useRef(null)

  function avisar(texto, tipo = 'sistema', acao = null) {
    clearTimeout(timerAviso.current)
    setAviso({ texto, tipo, acao })
    timerAviso.current = setTimeout(() => setAviso(null), acao ? 10000 : 4500)
  }
  useEffect(() => () => clearTimeout(timerAviso.current), [])

  // Executa uma ação e mostra o erro, se houver. Devolve false quando falha.
  async function tentar(fn, mensagemOk) {
    try {
      await fn()
      if (mensagemOk) avisar(mensagemOk)
      return true
    } catch (e) {
      avisar(`Algo deu errado: ${e.message}`, 'erro')
      return false
    }
  }

  const uso = usoDoDia(missoes)
  const abertas = [emAndamento, ...emergencias, ...proximas].filter(Boolean)
  const total = abertas.length + concluidas.length
  const tempoHoje = concluidas.reduce((s, m) => s + m.tempo_gasto_seg, 0)
  const progresso = total ? Math.round((concluidas.length / total) * 100) : 0
  const filtrar = (lista) => (filtro ? lista.filter((m) => m.contexto === filtro) : lista)
  const emergenciasVisiveis = filtrar(emergencias)
  const proximasVisiveis = filtrar(proximas)
  const contagemQuadrantes = Object.fromEntries(Object.keys(QUADRANTES).map((q) => [q, 0]))
  for (const m of abertas) contagemQuadrantes[quadrante(m)] += 1

  // Adiciona respeitando o limite 1-3-5. `limpar` esvazia o formulário.
  async function adicionar(dados, limpar) {
    if (!cabeNoDia(dados.rank, dados.emergencia, uso)) {
      avisar(
        `Limite de rank ${dados.rank} atingido hoje (${uso[dados.rank]}/${LIMITES[dados.rank]}). Marque como Emergência ou planeje para amanhã.`,
        'erro',
        {
          rotulo: 'Planejar para amanhã',
          fn: async () => {
            const ok = await tentar(() => acoes.adicionar({ ...dados, data_planejada: amanhaISO() }), 'Missão planejada para amanhã.')
            if (ok) limpar?.()
          }
        }
      )
      return false
    }
    const ok = await tentar(() => acoes.adicionar(dados), dados.emergencia ? 'Missão de Emergência registrada.' : 'Nova missão registrada.')
    if (ok && dados.emergencia && dados.rank === 'A') {
      const pequena = proximas.find((m) => m.rank === 'C' && m.status === 'pendente')
      if (pequena) {
        avisar(`Emergência grande no dia. Quer adiar "${pequena.titulo}" para amanhã?`, 'sistema', {
          rotulo: 'Adiar para amanhã',
          fn: () => tentar(() => acoes.adiarParaAmanha(pequena.id), 'Missão adiada para amanhã.')
        })
      }
    }
    return ok
  }

  // Salva uma edição sem deixar estourar o limite do dia.
  // Devolve true ou o texto do erro (mostrado dentro da janela de edição).
  async function salvar(id, campos) {
    const original = missoes.find((m) => m.id === id)
    const entraHoje = campos.data_planejada <= hojeISO()
    const mudouAlgo =
      !original ||
      original.rank !== campos.rank ||
      (original.emergencia && !campos.emergencia) ||
      original.data_planejada > hojeISO()
    if (entraHoje && !campos.emergencia && mudouAlgo) {
      const usoSemEla = usoDoDia(missoes, id)
      if (!cabeNoDia(campos.rank, false, usoSemEla)) {
        return `Não cabe hoje: limite de rank ${campos.rank} (${usoSemEla[campos.rank]}/${LIMITES[campos.rank]}). Escolha outro dia, outro rank ou marque como Emergência.`
      }
    }
    try {
      await acoes.salvar(id, campos)
      avisar('Missão atualizada.')
      return true
    } catch (e) {
      return `Algo deu errado: ${e.message}`
    }
  }

  const handlers = {
    aoIniciar: (m) =>
      tentar(() => acoes.iniciar(m.id), emAndamento && emAndamento.id !== m.id ? `"${emAndamento.titulo}" foi pausada.` : null),
    aoConcluir: (m) => tentar(() => acoes.concluir(m.id), `Missão concluída: ${m.titulo}.`),
    aoEditar: (m) => setEditando(m)
  }

  return (
    <div className="app">
      <header className="topo">
        <div className="topo-marca">
          <Espada tamanho={28} />
          <span className="titulo-medieval topo-titulo">Diário de Missões</span>
        </div>
        <div className="topo-direita">
          <span className="topo-email" title={usuario.email}>{usuario.email}</span>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => supabase.auth.signOut()}>
            Sair
          </button>
        </div>
      </header>

      <div className="layout">
        <nav className="navegacao" aria-label="Navegação">
          <button type="button" className={`nav-item ${aba === 'hoje' ? 'nav-ativo' : ''}`} aria-current={aba === 'hoje' ? 'page' : undefined} onClick={() => setAba('hoje')}>
            {aba === 'hoje' ? '▸ ' : ''}Hoje
          </button>
          <button type="button" className={`nav-item ${aba === 'matriz' ? 'nav-ativo' : ''}`} aria-current={aba === 'matriz' ? 'page' : undefined} onClick={() => setAba('matriz')}>
            {aba === 'matriz' ? '▸ ' : ''}Matriz
          </button>
          <button type="button" className={`nav-item ${aba === 'acampamento' ? 'nav-ativo' : ''}`} aria-current={aba === 'acampamento' ? 'page' : undefined} onClick={() => setAba('acampamento')}>
            {aba === 'acampamento' ? '▸ ' : ''}Acampamento
          </button>
          {EM_BREVE.map((item) => (
            <span key={item} className="nav-item nav-desativado" title="Chega nas próximas fases">
              {item}
            </span>
          ))}
        </nav>

        <main className="principal">
          <div className="cabecalho-dia">
            <div>
              <h1 className="titulo-medieval titulo-dia">{TITULOS[aba]}</h1>
              <div className="texto-suave data-extenso">{aba === 'acampamento' ? 'Planeje o dia seguinte e suas rotinas' : hojePorExtenso()}</div>
            </div>
            {aba !== 'acampamento' && (
            <div className="limites" aria-label="Limite de missões por rank hoje">
              {Object.keys(LIMITES).map((r) => (
                <span
                  key={r}
                  className={`limite ${uso[r] > LIMITES[r] ? 'limite-estourado' : uso[r] === LIMITES[r] ? 'limite-cheio' : ''}`}
                  title={`Rank ${r}: ${uso[r]} de ${LIMITES[r]} hoje`}
                >
                  {r} · {uso[r]}/{LIMITES[r]}
                </span>
              ))}
            </div>
            )}
          </div>

          {erro && <p className="msg msg-erro" role="alert">Não consegui carregar as missões: {erro}</p>}

          {aba === 'acampamento' ? (
            <Acampamento
              pendentesHoje={[...emergencias, ...proximas]}
              usoHoje={uso}
              versao={versaoRotina}
              tentar={tentar}
              avisar={avisar}
              aoMudarHoje={carregar}
              aoEditar={handlers.aoEditar}
            />
          ) : aba === 'matriz' ? (
            <Matriz missoes={abertas} aoEditar={handlers.aoEditar} />
          ) : (
            <>
              <div className="filtro-contexto" role="group" aria-label="Filtrar por contexto">
                {['', ...CONTEXTOS].map((c) => (
                  <button key={c || 'todos'} type="button" className={`filtro ${filtro === c ? 'filtro-ativo' : ''}`} aria-pressed={filtro === c} onClick={() => setFiltro(c)}>
                    {c || 'Todos'}
                  </button>
                ))}
              </div>

              {emergenciasVisiveis.map((m) => (
                <section key={m.id} className="faixa-emergencia" aria-label="Missão de emergência">
                  <Chama tamanho={26} />
                  <div className="faixa-texto">
                    <span className="rotulo rotulo-brasa">MISSÃO DE EMERGÊNCIA · FORA DO LIMITE</span>
                    <div className="faixa-titulo">{m.titulo}</div>
                    <div className="faixa-meta">Rank {m.rank}{m.status === 'pausada' ? ' · pausada' : ''}</div>
                  </div>
                  <div className="faixa-botoes">
                    <button type="button" className="botao botao-brasa" onClick={() => handlers.aoIniciar(m)}>
                      {m.status === 'pausada' ? 'Retomar' : 'Iniciar'}
                    </button>
                    <button type="button" className="botao botao-contorno" onClick={() => handlers.aoEditar(m)}>
                      Editar
                    </button>
                  </div>
                </section>
              ))}

              <EmAndamento
                missao={emAndamento}
                sessao={sessaoAberta}
                aoPausar={(m) => tentar(() => acoes.pausar(m.id), 'Missão pausada.')}
                aoConcluir={handlers.aoConcluir}
              />

              <section aria-label="Próximas missões" className="lista-secao">
                <div className="lista-cabecalho">
                  <h2 className="rotulo">PRÓXIMAS · ARRASTE PELA ALÇA PARA REORDENAR</h2>
                  {proximas.length > 1 && !filtro && (
                    <button
                      type="button"
                      className="botao botao-contorno botao-pequeno"
                      onClick={() => tentar(() => acoes.reordenar(ordemSugerida(proximas).map((m) => m.id)), 'Ordem sugerida aplicada.')}
                    >
                      Sugerir ordem
                    </button>
                  )}
                </div>
                {carregando ? (
                  <p className="texto-suave">Carregando missões…</p>
                ) : proximasVisiveis.length === 0 ? (
                  <p className="vazio">{filtro ? `Nenhuma missão de ${filtro} na fila.` : 'Nenhuma missão na fila. Adicione a primeira abaixo.'}</p>
                ) : filtro ? (
                  <ul className="lista">
                    {proximasVisiveis.map((m) => (
                      <MissaoItem key={m.id} missao={m} {...handlers} />
                    ))}
                  </ul>
                ) : (
                  <ListaOrdenavel
                    missoes={proximas}
                    handlers={handlers}
                    aoReordenar={(ids) => tentar(() => acoes.reordenar(ids))}
                  />
                )}

                {concluidas.length > 0 && (
                  <div className="concluidas">
                    <button type="button" className="concluidas-botao" aria-expanded={mostrarConcluidas} onClick={() => setMostrarConcluidas(!mostrarConcluidas)}>
                      {concluidas.length} {concluidas.length === 1 ? 'concluída' : 'concluídas'} hoje {mostrarConcluidas ? '▴' : '▾'}
                    </button>
                    {mostrarConcluidas && (
                      <ul className="lista">
                        {concluidas.map((m) => (
                          <li key={m.id} className="missao missao-concluida">
                            <Rank rank={m.rank} />
                            <div className="missao-texto">
                              <div className="missao-titulo">{m.titulo}</div>
                              <div className="missao-meta">
                                {m.tempo_gasto_seg > 0 ? `${formatarDuracao(m.tempo_gasto_seg)} de missão` : 'concluída sem cronômetro'}
                              </div>
                            </div>
                            <button type="button" className="botao botao-contorno" onClick={() => tentar(() => acoes.reabrir(m.id), 'Missão reaberta.')}>
                              Desfazer
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          {aba !== 'acampamento' && <NovaMissao className="so-pc" aoAdicionar={adicionar} />}
        </main>

        <aside className="lateral">
          <section className="painel">
            <h2 className="painel-titulo">PROGRESSO DO DIA</h2>
            <div className="barra" role="progressbar" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100} aria-label="Missões concluídas hoje">
              <div className="barra-preenchida" style={{ width: `${progresso}%` }} />
            </div>
            <div className="painel-linha">
              <span>{concluidas.length} de {total} missões</span>
              <span>{formatarDuracao(tempoHoje)}</span>
            </div>
          </section>
          <section className="painel">
            <h2 className="painel-titulo">MATRIZ</h2>
            <div className="mini-matriz">
              {Object.keys(QUADRANTES).map((q) => (
                <button key={q} type="button" className={`mini-quadrante mini-${q}`} onClick={() => setAba('matriz')}>
                  {QUADRANTES[q].nome}
                  <span className="mini-numero">{contagemQuadrantes[q]}</span>
                </button>
              ))}
            </div>
          </section>
          <section className="painel painel-sistema">
            <h2 className="painel-titulo painel-titulo-azul">[SISTEMA]</h2>
            <p>XP, níveis e sequência chegam na Fase 4. O tempo de cada missão já está sendo registrado.</p>
          </section>
        </aside>
      </div>

      <nav className="barra-celular" aria-label="Navegação">
        <button type="button" className={`barra-celular-item ${aba === 'hoje' ? 'nav-ativo-celular' : ''}`} onClick={() => setAba('hoje')}>Hoje</button>
        <button type="button" className={`barra-celular-item ${aba === 'matriz' ? 'nav-ativo-celular' : ''}`} onClick={() => setAba('matriz')}>Matriz</button>
        <button type="button" className="botao-mais" aria-label="Nova missão" onClick={() => setNovaNoCelular(true)}>
          <Mais tamanho={24} />
        </button>
        <button type="button" className={`barra-celular-item ${aba === 'acampamento' ? 'nav-ativo-celular' : ''}`} onClick={() => setAba('acampamento')}>Acampar</button>
        <button type="button" className="barra-celular-item" onClick={() => supabase.auth.signOut()}>Sair</button>
      </nav>

      {novaNoCelular && (
        <div className="folha-celular" role="dialog" aria-modal="true" aria-label="Nova missão">
          <NovaMissao
            autoFocus
            aoAdicionar={async (dados, limpar) => {
              const ok = await adicionar(dados, () => {
                limpar?.()
                setNovaNoCelular(false)
              })
              if (ok) setNovaNoCelular(false)
              return ok
            }}
          />
          <button type="button" className="botao botao-contorno" onClick={() => setNovaNoCelular(false)}>Fechar</button>
        </div>
      )}

      {editando && (
        <EditarMissao
          missao={editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={async (id, campos) => {
            const r = await salvar(id, campos)
            if (r === true) setVersaoRotina((v) => v + 1)
            return r
          }}
          aoExcluir={async (id) => {
            const ok = await tentar(() => acoes.excluir(id), 'Missão excluída.')
            if (ok) setVersaoRotina((v) => v + 1)
            return ok
          }}
        />
      )}

      {aviso && (
        <div className={`aviso aviso-${aviso.tipo}`} role="status">
          <div>
            {aviso.tipo === 'sistema' && <span className="aviso-prefixo">[SISTEMA]</span>} {aviso.texto}
          </div>
          {aviso.acao && (
            <div className="aviso-acoes">
              <button
                type="button"
                className="botao botao-ouro botao-pequeno"
                onClick={() => {
                  const fn = aviso.acao.fn
                  setAviso(null)
                  fn()
                }}
              >
                {aviso.acao.rotulo}
              </button>
              <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setAviso(null)}>
                Agora não
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
