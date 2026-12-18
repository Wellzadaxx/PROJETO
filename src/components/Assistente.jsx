import { useEffect, useState } from 'react'
import Cronometro from './Cronometro.jsx'
import Rank, { RANKS } from './Rank.jsx'
import { Chama, Check, Mais, Pausa, SetaBaixo } from './Icones.jsx'
import { formatarDuracao } from '../lib/tempo.js'
import { ChipCarga } from './Limites.jsx'
import { hojeISO } from '../lib/tempo.js'
import FaixaHabitos from './FaixaHabitos.jsx'
import { formatarRestante } from '../lib/foco.js'

// Contagem do descanso do treino (atualiza só este pedaço da tela)
function ContagemDescanso({ fim }) {
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setAgora(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  const resta = Math.max(0, Math.round((fim - agora) / 1000))
  return (
    <span className="as-cronometro as-cronometro-foco" role="timer" aria-label="Descanso">
      {resta > 0 ? formatarRestante(resta) : 'VAI!'}
    </span>
  )
}

function xpDe(m) {
  return RANKS[m.rank].xp + (m.emergencia ? 10 : 0)
}

// Conteúdo do assistente flutuante: nível 1 (compacto) e nível 2 (expandido).
// O nível 3 é o botão que traz a janela principal do app para a frente.
export default function Assistente({
  cargaMin = null,
  emAndamento,
  sessaoAberta,
  emergencias,
  proximas,
  personagem,
  aviso,
  acoesAviso,
  aoIniciar,
  aoFocar,
  foco = null,
  aoPausar,
  aoConcluir,
  aoAdiar,
  aoRemover,
  aoMover,
  aoAdicionar,
  aoAnotar,
  diarioPendente = false,
  aoEscreverDiario,
  revisaoPendente = false,
  planejarPendente = false,
  agoraAgenda = null,
  habitos = null,
  aoMarcarHabito = null,
  aoPlanejar = null,
  aoRevisar,
  aoAbrirApp,
  aoFechar,
  rotuloFechar = 'Fechar assistente',
  simboloFechar = '✕',
  aoMudarNivel,
  aoArrastar,
  treinoAgora = null,
  aoTreinar = null,
  aoAbrirTreino = null
}) {
  const [nivel, setNivel] = useState('compacto')
  const [texto, setTexto] = useState('')
  const [removendo, setRemovendo] = useState(null)
  const proximaDaFila = emergencias[0] ?? proximas[0] ?? null
  const pausadaNaFila = proximaDaFila?.status === 'pausada'
  const treinoNaFila = !!(proximaDaFila?.rotina_dia_id && aoTreinar)
  const ehTreino = (m) => !!(m.rotina_dia_id && aoTreinar)
  // Treino em andamento (lido do aparelho): próximo exercício e descanso
  const t = treinoAgora
  const textoProximo = t?.proximo
    ? `${t.proximo.nome} · ${t.proximo.aquecimento ? 'aquecimento' : `série ${t.proximo.serie}/${t.proximo.series}`}${t.proximo.alvo ? ` · ${t.proximo.alvo}` : ''}`
    : 'Todas as séries feitas: finalize no app'
  const blocoTreino = t && (
    <>
      <div className="as-titulo" title={textoProximo}>
        {textoProximo}
      </div>
      <div className="as-linha">
        {t.descansoFim ? <ContagemDescanso fim={t.descansoFim} /> : <Cronometro className="as-cronometro" segundosAnteriores={0} inicio={t.iniciado_em} />}
        <div className="as-botoes">
          {aoAbrirTreino && (
            <button type="button" className="botao botao-ouro as-botao" onClick={aoAbrirTreino}>
              Abrir treino
            </button>
          )}
        </div>
      </div>
    </>
  )
  const rotuloTreino = t ? `${t.descansoFim ? 'DESCANSO' : 'TREINO'} · ${t.nome}${t.deload ? ' · DELOAD' : ''} · ${t.feitas}/${t.total}` : ''
  const inicio = emAndamento && sessaoAberta?.missao_id === emAndamento.id ? sessaoAberta.inicio : null
  const emFoco = foco?.fase === 'foco' && foco.sessao?.missao_id === emAndamento?.id
  const emPausa = !emAndamento && foco?.fase === 'pausa'
  // Tempo do topo: contagem regressiva no foco, cronômetro da missão fora dele
  const tempo = emFoco ? (
    <span className="as-cronometro as-cronometro-foco" role="timer">{formatarRestante(foco.sessao.restante)}</span>
  ) : (
    <Cronometro className="as-cronometro" segundosAnteriores={emAndamento?.tempo_gasto_seg ?? 0} inicio={inicio} />
  )
  const rotuloAndamento = emFoco ? `FOCO ${foco.numero}/${foco.ciclos}` : 'EM ANDAMENTO'
  const blocoPausa = emPausa && (
    <>
      <div className="as-titulo" title={foco.missaoDaPausa?.titulo}>
        {foco.missaoDaPausa ? `Próximo: ${foco.missaoDaPausa.titulo}` : 'Respire um pouco'}
      </div>
      <div className="as-linha">
        <span className="as-cronometro" role="timer">{foco.pausa.acabou ? 'ACABOU' : formatarRestante(foco.pausa.restante)}</span>
        <div className="as-botoes">
          <button type="button" className="botao botao-contorno as-botao" onClick={foco.fecharPausa}>
            Encerrar
          </button>
          {foco.missaoDaPausa && (
            <button type="button" className="botao botao-ouro as-botao" onClick={() => aoFocar(foco.missaoDaPausa)}>
              {foco.pausa.acabou ? 'Focar' : 'Pular'}
            </button>
          )}
        </div>
      </div>
    </>
  )
  const rotuloPausa = emPausa ? (foco.pausa.acabou ? 'PAUSA ACABOU' : foco.pausa.longa ? 'PAUSA LONGA' : 'PAUSA') : ''

  // No programa de PC (sem barra), arrastar por qualquer área que não seja botão/campo move a janela
  const propsArrastar = aoArrastar
    ? {
        onMouseDown: (e) => {
          if (e.button !== 0 || e.target.closest('button, input, select, a, label')) return
          aoArrastar()
        }
      }
    : {}

  function mudarNivel(novo) {
    setNivel(novo)
    aoMudarNivel?.(novo)
  }

  async function adicionarRapido(e) {
    e.preventDefault()
    const titulo = texto.trim()
    if (!titulo) return
    const ok = await aoAdicionar(
      { titulo, rank: 'C', contexto: '', emergencia: false, importante: true, urgente: false },
      () => setTexto('')
    )
    if (ok) setTexto('')
  }

  // Chama, nível e fechar ficam na mesma linha do rótulo (sem linha de título própria)
  const status = (
    <span className="as-status">
      <span className="as-chama" title="Sequência">
        <Chama tamanho={14} /> {personagem.sequencia.atual}
      </span>
      <span title={`${personagem.xpNoNivel}/${personagem.xpParaProximo} XP`}>Nv {personagem.nivel}</span>
      {aoFechar && nivel === 'compacto' && (
        <button type="button" className="as-fechar" aria-label={rotuloFechar} title={rotuloFechar} onClick={aoFechar}>
          {simboloFechar}
        </button>
      )}
    </span>
  )

  const avisoLinha = aviso && (
    <div className={`as-aviso as-aviso-${aviso.tipo}`} role="status">
      <span>{aviso.texto}</span>
      {aviso.acao && (
        <span className="as-aviso-acoes">
          <button type="button" className="botao botao-ouro botao-mini" onClick={acoesAviso.confirmar}>
            {aviso.acao.rotulo}
          </button>
          <button type="button" className="botao botao-contorno botao-mini" onClick={acoesAviso.dispensar}>
            Agora não
          </button>
        </span>
      )}
    </div>
  )

  // ---------- Nível 1: compacto ----------
  if (nivel === 'compacto') {
    return (
      <div className={`assistente assistente-compacto ${aoArrastar ? 'assistente-arrastavel' : ''}`} {...propsArrastar}>
        {t ? (
          <>
            <div className="as-rotulos">
              <span className="as-rotulo">{rotuloTreino}</span>
              {status}
            </div>
            {blocoTreino}
          </>
        ) : emAndamento ? (
          <>
            <div className="as-rotulos">
              <span className={emFoco ? 'as-rotulo' : 'as-rotulo-azul'}>
                {rotuloAndamento}
                {emergencias.length > 0 && <span className="as-chip-brasa">{emergencias.length} EMERG.</span>}
              </span>
              {status}
            </div>
            <div className="as-titulo" title={emAndamento.titulo}>{emAndamento.titulo}</div>
            <div className="as-linha">
              {tempo}
              <div className="as-botoes">
                <button type="button" className="botao-icone as-icone" aria-label="Expandir assistente" title="Expandir" onClick={() => mudarNivel('expandido')}>
                  <SetaBaixo tamanho={14} />
                </button>
                <button type="button" className="botao botao-ouro as-botao" onClick={() => aoConcluir(emAndamento)}>
                  Concluir
                </button>
              </div>
            </div>
          </>
        ) : emPausa ? (
          <>
            <div className="as-rotulos">
              <span className="as-rotulo-azul">{rotuloPausa}</span>
              {status}
            </div>
            {blocoPausa}
          </>
        ) : proximaDaFila ? (
          <>
            <div className="as-rotulos">
              <span className={proximaDaFila.emergencia ? 'as-rotulo-brasa' : pausadaNaFila ? 'as-rotulo-azul' : 'as-rotulo'}>
                {pausadaNaFila ? 'PAUSADA · CONTINUE DE ONDE PAROU' : proximaDaFila.emergencia ? 'PRÓXIMA · EMERGÊNCIA' : treinoNaFila ? 'TREINO DE HOJE' : 'PRÓXIMA'}{' '}
                {!pausadaNaFila && <span className="as-xp">+{xpDe(proximaDaFila)} XP</span>}
              </span>
              {status}
            </div>
            <div className="as-titulo" title={proximaDaFila.titulo}>{proximaDaFila.titulo}</div>
            <div className="as-linha">
              <span className="as-dica">
                {pausadaNaFila && proximaDaFila.tempo_gasto_seg > 0 ? `${formatarDuracao(proximaDaFila.tempo_gasto_seg)} feitos até agora` : 'Nenhuma missão em andamento'}
              </span>
              <div className="as-botoes">
                <button type="button" className="botao-icone as-icone" aria-label="Expandir assistente" title="Expandir" onClick={() => mudarNivel('expandido')}>
                  <SetaBaixo tamanho={14} />
                </button>
                {aoFocar && !treinoNaFila && (
                  <button type="button" className="botao botao-contorno as-botao" onClick={() => aoFocar(proximaDaFila)} title="Bloco de foco com pausa no final">
                    Focar
                  </button>
                )}
                {treinoNaFila ? (
                  <button type="button" className="botao botao-ouro as-botao" onClick={() => aoTreinar(proximaDaFila)}>
                    Treinar
                  </button>
                ) : (
                  <button type="button" className={`botao ${pausadaNaFila ? 'botao-azul' : 'botao-contorno'} as-botao`} onClick={() => aoIniciar(proximaDaFila)}>
                    {pausadaNaFila ? 'Retomar' : 'Iniciar'}
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="as-rotulos">
              <span className="as-rotulo">FILA VAZIA</span>
              {status}
            </div>
            <div className="as-titulo">Bom trabalho!</div>
            <div className="as-linha">
              <span className="as-dica">Adicione uma missão pelo assistente expandido.</span>
              <button type="button" className="botao-icone as-icone" aria-label="Expandir assistente" title="Expandir" onClick={() => mudarNivel('expandido')}>
                <SetaBaixo tamanho={14} />
              </button>
            </div>
          </>
        )}
        {avisoLinha}
      </div>
    )
  }

  // ---------- Nível 2: expandido ----------
  const fila = proximas.slice(0, 3)
  return (
    <div className={`assistente assistente-expandido ${aoArrastar ? 'assistente-arrastavel' : ''}`} {...propsArrastar}>
      <div className="as-rotulos">
        <span className="as-rotulo">ASSISTENTE</span>
        {status}
      </div>

      {t && (
        <section className="as-bloco as-bloco-foco" aria-label="Treino em andamento">
          <span className="as-rotulo">{rotuloTreino}</span>
          {blocoTreino}
        </section>
      )}

      {emAndamento ? (
        <section className={`as-bloco ${emFoco ? 'as-bloco-foco' : 'as-bloco-azul'}`} aria-label="Em andamento">
          <span className={emFoco ? 'as-rotulo' : 'as-rotulo-azul'}>{rotuloAndamento}</span>
          <div className="as-titulo">{emAndamento.titulo}</div>
          <div className="as-linha">
            {tempo}
            <div className="as-botoes">
              {!emFoco && aoFocar && (
                <button type="button" className="botao botao-contorno as-botao" onClick={() => aoFocar(emAndamento)} title="Transforma em um bloco de foco">
                  Focar
                </button>
              )}
              <button type="button" className="botao botao-azul as-botao" onClick={() => aoPausar(emAndamento)}>
                <Pausa tamanho={12} /> {emFoco ? 'Encerrar' : 'Pausar'}
              </button>
              <button type="button" className="botao botao-ouro as-botao" onClick={() => aoConcluir(emAndamento)}>
                Concluir
              </button>
            </div>
          </div>
        </section>
      ) : emPausa ? (
        <section className="as-bloco as-bloco-azul" aria-label="Pausa">
          <span className="as-rotulo-azul">{rotuloPausa}</span>
          {blocoPausa}
        </section>
      ) : t ? null : (
        <section className="as-bloco as-bloco-vazio" aria-label="Em andamento">
          <span className="as-rotulo-azul">NENHUMA MISSÃO EM ANDAMENTO</span>
        </section>
      )}

      {emergencias.map((m) => (
        <section key={m.id} className="as-bloco as-bloco-brasa" aria-label="Emergência">
          <div className="as-linha">
            <div className="as-texto">
              <span className="as-rotulo-brasa">EMERGÊNCIA</span>
              <div className="as-titulo">{m.titulo}</div>
            </div>
            <button type="button" className="botao botao-brasa as-botao" onClick={() => aoIniciar(m)}>
              {m.status === 'pausada' ? 'Retomar' : 'Iniciar'}
            </button>
          </div>
        </section>
      ))}

      <div className="as-rotulo">PRÓXIMAS</div>
      {fila.length === 0 ? (
        <p className="as-dica">Nenhuma missão na fila.</p>
      ) : (
        <ul className="as-lista">
          {fila.map((m, i) => (
            <li key={m.id} className="as-item">
              <span className="as-ordem">
                <button type="button" className="as-seta" aria-label={`Subir ${m.titulo}`} disabled={i === 0} onClick={() => aoMover(m, -1)}>▲</button>
                <button type="button" className="as-seta" aria-label={`Descer ${m.titulo}`} disabled={i === proximas.length - 1} onClick={() => aoMover(m, 1)}>▼</button>
              </span>
              <Rank rank={m.rank} tamanho="pequeno" />
              <span className="as-item-titulo" title={m.titulo}>
                {m.status === 'pausada' && <span className="as-pausada" title="Pausada">❚❚ </span>}
                {m.titulo}
              </span>
              <button
                type="button"
                className={`botao-icone as-icone-pequeno ${m.status === 'pausada' ? 'as-icone-retomar' : ''}`}
                aria-label={`${ehTreino(m) ? 'Treinar' : m.status === 'pausada' ? 'Retomar' : 'Iniciar'} ${m.titulo}`}
                title={ehTreino(m) ? 'Treinar' : m.status === 'pausada' ? 'Retomar' : 'Iniciar'}
                onClick={() => (ehTreino(m) ? aoTreinar(m) : aoIniciar(m))}
              >
                ▶
              </button>
              {aoFocar && !ehTreino(m) && (
                <button type="button" className="botao-icone as-icone-pequeno as-icone-foco" aria-label={`Focar em ${m.titulo}`} title="Focar" onClick={() => aoFocar(m)}>◎</button>
              )}
              <button type="button" className="botao-icone as-icone-pequeno" aria-label={`Concluir ${m.titulo}`} title="Concluir" onClick={() => aoConcluir(m)}>
                <Check tamanho={14} />
              </button>
              <button type="button" className="botao-icone as-icone-pequeno" aria-label={`Adiar ${m.titulo} para amanhã`} title="Adiar para amanhã" onClick={() => aoAdiar(m)}>↷</button>
              <button
                type="button"
                className={`botao-icone as-icone-pequeno ${removendo === m.id ? 'as-confirmar' : ''}`}
                aria-label={removendo === m.id ? `Confirmar remoção de ${m.titulo}` : `Remover ${m.titulo}`}
                title={removendo === m.id ? 'Clique de novo para remover' : 'Remover'}
                onClick={() => {
                  if (removendo !== m.id) return setRemovendo(m.id)
                  setRemovendo(null)
                  aoRemover(m)
                }}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {proximas.length > 3 && <p className="as-dica">+{proximas.length - 3} na fila do app</p>}

      <form className="as-rapida" onSubmit={adicionarRapido}>
        <label className="as-rapida-campo">
          <span className="visualmente-oculto">Missão rápida</span>
          <input type="text" placeholder="Missão rápida (rank C)…" maxLength={200} value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <button type="submit" className="botao botao-ouro as-icone" aria-label="Adicionar missão rápida" title="Missão rápida para hoje" disabled={!texto.trim()}>
          <Mais tamanho={14} />
        </button>
        {aoAnotar && (
          <button
            type="button"
            className="botao botao-contorno as-botao as-caixa"
            title="Anotar na Caixa de entrada para organizar depois (@nome, #grupo, !hoje, !amanhã)"
            disabled={!texto.trim()}
            onClick={async () => {
              if (await aoAnotar(texto)) setTexto('')
            }}
          >
            Caixa
          </button>
        )}
      </form>

      {agoraAgenda && (
        <p className={`as-agenda ${agoraAgenda.tipo === 'agora' ? 'as-agenda-agora' : ''}`}>
          {agoraAgenda.tipo === 'agora' ? (
            <>
              <span className="rotulo">AGORA</span> {agoraAgenda.titulo} <span className="texto-fraco">até {agoraAgenda.hora}</span>
            </>
          ) : (
            <>
              <span className="rotulo">ÀS {agoraAgenda.hora}</span> {agoraAgenda.titulo}
            </>
          )}
        </p>
      )}
      {planejarPendente && aoPlanejar && (
        <div className="as-diario">
          <span>Dia ainda não planejado.</span>
          <button type="button" className="botao botao-ouro as-botao" onClick={aoPlanejar}>
            Planejar
          </button>
        </div>
      )}
      {revisaoPendente && aoRevisar && (
        <div className="as-diario">
          <span>Revisão da semana pendente.</span>
          <button type="button" className="botao botao-ouro as-botao" onClick={aoRevisar}>
            Começar
          </button>
        </div>
      )}
      {diarioPendente && aoEscreverDiario && (
        <div className="as-diario">
          <span>Diário de hoje ainda não escrito.</span>
          <button type="button" className="botao botao-ouro as-botao" onClick={aoEscreverDiario}>
            Escrever
          </button>
        </div>
      )}

      <div className="as-xp-linha">
        <span>Nível {personagem.nivel} · Rank {personagem.rank}</span>
        <span>{personagem.xpNoNivel}/{personagem.xpParaProximo} XP · hoje +{personagem.xpHoje}</span>
      </div>
      {habitos && aoMarcarHabito && habitos.ativos.length > 0 && <FaixaHabitos habitos={habitos} aoMarcar={aoMarcarHabito} compacto />}
      {cargaMin !== null && (
        <div className="as-carga">
          <span className="texto-fraco">Carga de hoje</span>
          <ChipCarga minutos={cargaMin} dia={hojeISO()} />
        </div>
      )}

      {avisoLinha}

      <div className="as-rodape">
        <button type="button" className="botao botao-azul as-botao as-largo" onClick={aoAbrirApp}>
          Abrir app completo
        </button>
        <button type="button" className="botao-icone as-icone" aria-label="Recolher assistente" title="Recolher" onClick={() => mudarNivel('compacto')}>
          ▴
        </button>
        {aoFechar && (
          <button type="button" className="botao-icone as-icone" aria-label={rotuloFechar} title={rotuloFechar} onClick={aoFechar}>
            {simboloFechar}
          </button>
        )}
      </div>
    </div>
  )
}
