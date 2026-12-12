import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useMissoes } from '../lib/useMissoes.js'
import { formatarDuracao, hojePorExtenso } from '../lib/tempo.js'
import { Chama, Espada, Mais } from './Icones.jsx'
import Rank from './Rank.jsx'
import EmAndamento from './EmAndamento.jsx'
import MissaoItem from './MissaoItem.jsx'
import NovaMissao from './NovaMissao.jsx'
import EditarMissao from './EditarMissao.jsx'

const NAVEGACAO = ['Acampamento', 'Matriz', 'Todas as missões', 'Personagem']

export default function Hoje({ usuario }) {
  const { emAndamento, emergencias, proximas, concluidas, sessaoAberta, carregando, erro, acoes } = useMissoes()
  const [editando, setEditando] = useState(null)
  const [aviso, setAviso] = useState(null)
  const [mostrarConcluidas, setMostrarConcluidas] = useState(false)
  const [novaNoCelular, setNovaNoCelular] = useState(false)
  const timerAviso = useRef(null)

  function avisar(texto, tipo = 'sistema') {
    clearTimeout(timerAviso.current)
    setAviso({ texto, tipo })
    timerAviso.current = setTimeout(() => setAviso(null), 4500)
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

  const total = emergencias.length + proximas.length + concluidas.length + (emAndamento ? 1 : 0)
  const tempoHoje = concluidas.reduce((s, m) => s + m.tempo_gasto_seg, 0)
  const progresso = total ? Math.round((concluidas.length / total) * 100) : 0

  const handlers = {
    aoIniciar: (m) =>
      tentar(
        () => acoes.iniciar(m.id),
        emAndamento && emAndamento.id !== m.id ? `"${emAndamento.titulo}" foi pausada.` : null
      ),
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
          <a href="#" className="nav-item nav-ativo" aria-current="page">▸ Hoje</a>
          {NAVEGACAO.map((item) => (
            <span key={item} className="nav-item nav-desativado" title="Chega nas próximas fases">
              {item}
            </span>
          ))}
        </nav>

        <main className="principal">
          <div className="cabecalho-dia">
            <div>
              <h1 className="titulo-medieval titulo-dia">Hoje</h1>
              <div className="texto-suave data-extenso">{hojePorExtenso()}</div>
            </div>
          </div>

          {erro && <p className="msg msg-erro" role="alert">Não consegui carregar as missões: {erro}</p>}

          {emergencias.map((m) => (
            <section key={m.id} className="faixa-emergencia" aria-label="Missão de emergência">
              <Chama tamanho={26} />
              <div className="faixa-texto">
                <span className="rotulo rotulo-brasa">MISSÃO DE EMERGÊNCIA</span>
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
            <h2 className="rotulo">PRÓXIMAS</h2>
            {carregando ? (
              <p className="texto-suave">Carregando missões…</p>
            ) : proximas.length === 0 ? (
              <p className="vazio">Nenhuma missão na fila. Adicione a primeira abaixo.</p>
            ) : (
              <ul className="lista">
                {proximas.map((m) => (
                  <MissaoItem key={m.id} missao={m} {...handlers} />
                ))}
              </ul>
            )}

            {concluidas.length > 0 && (
              <div className="concluidas">
                <button
                  type="button"
                  className="concluidas-botao"
                  aria-expanded={mostrarConcluidas}
                  onClick={() => setMostrarConcluidas(!mostrarConcluidas)}
                >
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

          <NovaMissao
            className="so-pc"
            aoAdicionar={(dados) => tentar(() => acoes.adicionar(dados), 'Nova missão registrada.')}
          />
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
          <section className="painel painel-sistema" aria-live="polite">
            <h2 className="painel-titulo painel-titulo-azul">[SISTEMA]</h2>
            <p>XP, níveis e sequência chegam na Fase 4. Por enquanto, o tempo de cada missão já está sendo registrado.</p>
          </section>
        </aside>
      </div>

      <nav className="barra-celular" aria-label="Ações rápidas">
        <a href="#" className="barra-celular-item nav-ativo-celular">Hoje</a>
        <button type="button" className="botao-mais" aria-label="Nova missão" onClick={() => setNovaNoCelular(true)}>
          <Mais tamanho={24} />
        </button>
        <button type="button" className="barra-celular-item" onClick={() => supabase.auth.signOut()}>Sair</button>
      </nav>

      {novaNoCelular && (
        <div className="folha-celular" role="dialog" aria-modal="true" aria-label="Nova missão">
          <NovaMissao
            autoFocus
            aoAdicionar={async (dados) => {
              const ok = await tentar(() => acoes.adicionar(dados), 'Nova missão registrada.')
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
          aoSalvar={(id, campos) => tentar(() => acoes.salvar(id, campos), 'Missão atualizada.')}
          aoExcluir={(id) => tentar(() => acoes.excluir(id), 'Missão excluída.')}
        />
      )}

      {aviso && (
        <div className={`aviso aviso-${aviso.tipo}`} role="status">
          {aviso.tipo === 'sistema' && <span className="aviso-prefixo">[SISTEMA]</span>} {aviso.texto}
        </div>
      )}
    </div>
  )
}
