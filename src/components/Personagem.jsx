import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { TITULOS } from '../lib/rpg.js'
import { CONTEXTOS } from '../lib/contextos.js'
import { formatarDuracao } from '../lib/tempo.js'
import { Chama } from './Icones.jsx'
import PainelNotificacoes from './PainelNotificacoes.jsx'
import PainelFoco from './PainelFoco.jsx'
import PainelDiario from './PainelDiario.jsx'
import LinhaVersao from './LinhaVersao.jsx'
import PainelHoras from './PainelHoras.jsx'
import PainelTesouro from './PainelTesouro.jsx'
import PainelConquistas from './PainelConquistas.jsx'
import { useRecompensas } from '../lib/tesouro.js'
import PainelRevisao from './PainelRevisao.jsx'

export function nomeDoUsuario(usuario) {
  const nome = usuario?.user_metadata?.nome
  if (nome) return nome
  const base = (usuario?.email ?? 'Aventureiro').split('@')[0].replace(/[._-]+/g, ' ')
  return base.charAt(0).toUpperCase() + base.slice(1)
}

function Avatar() {
  return (
    <svg width="160" height="160" viewBox="0 0 16 16" shapeRendering="crispEdges" role="img" aria-label="Avatar em pixel art de um cavaleiro de elmo">
      <rect x="7" y="0" width="2" height="3" fill="#c8492f" />
      <rect x="9" y="1" width="2" height="2" fill="#c8492f" />
      <rect x="4" y="3" width="8" height="2" fill="#a9b3bd" />
      <rect x="3" y="5" width="10" height="7" fill="#8c96a0" />
      <rect x="4" y="5" width="2" height="5" fill="#c3ccd4" />
      <rect x="5" y="7" width="7" height="1" fill="#0f0e0c" />
      <rect x="7" y="9" width="1" height="1" fill="#0f0e0c" />
      <rect x="9" y="9" width="1" height="1" fill="#0f0e0c" />
      <rect x="2" y="12" width="12" height="2" fill="#c9a45c" />
      <rect x="1" y="14" width="14" height="2" fill="#5a4a2a" />
    </svg>
  )
}

function Barra({ atual, total, rotulo }) {
  const pct = total ? Math.min(100, Math.round((atual / total) * 100)) : 0
  return (
    <div className="barra" role="progressbar" aria-valuenow={atual} aria-valuemin={0} aria-valuemax={total} aria-label={rotulo}>
      <div className="barra-preenchida" style={{ width: `${pct}%` }} />
    </div>
  )
}

const DIAS_CURTOS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export default function Personagem({ usuario, personagem, avisar, foco, diario, aoEditarDiario, revisoes, aoAbrirRevisao, aoAbrirHistorico, aoAbrirEstatisticas, planejamento, ouro = null, conquistas = null }) {
  const recompensas = useRecompensas()
  const [editandoNome, setEditandoNome] = useState(false)
  const [nome, setNome] = useState(nomeDoUsuario(usuario))
  const { nivel, rank, titulo, xpTotal, xpNoNivel, xpParaProximo, proximoTitulo, atributos, sequencia, horasMes } = personagem
  const maxHoras = Math.max(1, ...CONTEXTOS.map((c) => horasMes[c] ?? 0))

  async function salvarNome(e) {
    e.preventDefault()
    const novo = nome.trim()
    if (!novo) return
    const { error } = await supabase.auth.updateUser({ data: { nome: novo } })
    if (error) avisar(`Não consegui salvar o nome: ${error.message}`, 'erro')
    else {
      avisar('Nome do personagem atualizado.')
      setEditandoNome(false)
    }
  }

  return (
    <div className="personagem">
      <section className="ficha moldura" aria-label="Ficha do personagem">
        <Avatar />
        {editandoNome ? (
          <form className="ficha-nome-form" onSubmit={salvarNome}>
            <label className="campo">
              <span className="rotulo">NOME DO PERSONAGEM</span>
              <input type="text" maxLength={40} autoFocus value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
            <div className="ficha-nome-botoes">
              <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditandoNome(false)}>Cancelar</button>
              <button type="submit" className="botao botao-ouro botao-pequeno">Salvar</button>
            </div>
          </form>
        ) : (
          <button type="button" className="ficha-nome" onClick={() => setEditandoNome(true)} title="Mudar o nome">
            {nomeDoUsuario(usuario)}
          </button>
        )}
        <div className="ficha-titulo">Título: {titulo}</div>
        <div className="ficha-numeros">
          <div className="ficha-numero"><span>NÍVEL</span><strong>{nivel}</strong></div>
          <div className="ficha-numero"><span>RANK</span><strong>{rank}</strong></div>
          <div className="ficha-numero"><span>XP TOTAL</span><strong>{xpTotal.toLocaleString('pt-BR')}</strong></div>
        </div>
        <div className="ficha-xp">
          <div className="painel-linha"><span>Para o nível {nivel + 1}</span><span>{xpNoNivel} / {xpParaProximo} XP</span></div>
          <Barra atual={xpNoNivel} total={xpParaProximo} rotulo={`XP para o nível ${nivel + 1}`} />
        </div>
        <div className="msg msg-sistema">
          <span className="aviso-prefixo">[SISTEMA]</span>{' '}
          {proximoTitulo ? `Próximo título, ${proximoTitulo.nome}, no nível ${proximoTitulo.nivel}.` : 'Você alcançou o último título.'}
        </div>
        <button type="button" className="botao botao-contorno so-celular" onClick={() => supabase.auth.signOut()}>Sair da conta</button>
      </section>

      <div className="ficha-paineis">
        <section className="painel">
          <h2 className="painel-titulo">ATRIBUTOS</h2>
          <div className="atributos">
            {atributos.map((a) => (
              <div key={a.nome}>
                <div className="painel-linha atributo-linha">
                  <span>{a.nome} <span className="texto-fraco">· {a.contexto}</span></span>
                  <span className="atributo-nivel">Nv {a.nivel}</span>
                </div>
                <Barra atual={a.xpNoNivel} total={a.xpParaProximo} rotulo={`${a.nome}: ${a.xpNoNivel} de ${a.xpParaProximo} XP`} />
              </div>
            ))}
          </div>
          <p className="texto-fraco painel-nota">O XP de cada missão vai também para o atributo do contexto dela.</p>
        </section>

        <section className="painel">
          <h2 className="painel-titulo">SEQUÊNCIA</h2>
          <div className="sequencia-numero">
            <Chama tamanho={36} />
            <strong>{sequencia.atual}</strong>
            <span className="texto-suave">{sequencia.atual === 1 ? 'dia seguido' : 'dias seguidos'} · recorde {sequencia.recorde}</span>
          </div>
          <div className="calendario" aria-label="Últimos 14 dias">
            {sequencia.calendario.slice(0, 7).map((d) => (
              <span key={`c-${d.data}`} className="calendario-cabecalho" aria-hidden="true">
                {DIAS_CURTOS[new Date(`${d.data}T12:00:00Z`).getUTCDay()]}
              </span>
            ))}
            {sequencia.calendario.map((d) => (
              <span
                key={d.data}
                className={`calendario-dia dia-${d.tipo} ${d.hoje ? 'dia-hoje' : ''}`}
                title={`${d.data.split('-').reverse().join('/')}: ${d.tipo === 'feito' ? 'missão feita' : d.tipo === 'escudo' ? 'escudo usado' : 'sem missão'}`}
              />
            ))}
          </div>
          <div className="legenda">
            <span><span className="quadradinho dia-feito" /> missão feita</span>
            <span><span className="quadradinho dia-escudo" /> escudo usado</span>
          </div>
          <p className="painel-nota">
            Escudo desta semana:{' '}
            <span className={sequencia.escudoDaSemanaUsado ? 'texto-brasa' : 'texto-azul'}>
              {sequencia.escudoDaSemanaUsado ? 'já usado' : 'disponível'}
            </span>
            {!sequencia.feitoHoje && sequencia.atual > 0 && ' · conclua 1 missão hoje para manter a chama'}
          </p>
        </section>

        <section className="painel">
          <h2 className="painel-titulo">HORAS NO MÊS</h2>
          {CONTEXTOS.map((c) => {
            const seg = horasMes[c] ?? 0
            return (
              <div key={c} className="horas-linha">
                <span>{c}</span>
                <div className="horas-trilho"><div className="horas-barra" style={{ width: `${Math.round((seg / maxHoras) * 100)}%` }} /></div>
                <span className="horas-valor">{!seg ? '-' : seg < 60 ? '< 1 min' : formatarDuracao(seg)}</span>
              </div>
            )
          })}
          <p className="texto-fraco painel-nota">Tempo medido pelo cronômetro nas missões concluídas.</p>
        </section>

        {aoAbrirHistorico && (
          <section className="painel-secao historico-atalho" aria-label="Histórico">
            <div>
              <h2 className="secao-titulo secao-titulo-menor">Histórico e estatísticas</h2>
              <p className="texto-fraco painel-nota">Missões concluídas, tempo por grupo, horários que mais rendem e hábitos.</p>
            </div>
            <div className="historico-atalho-botoes">
              <button type="button" className="botao botao-contorno" onClick={aoAbrirHistorico}>
                Ver histórico
              </button>
              {aoAbrirEstatisticas && (
                <button type="button" className="botao botao-contorno" onClick={aoAbrirEstatisticas}>
                  Estatísticas
                </button>
              )}
            </div>
          </section>
        )}
        {diario && <PainelDiario diario={diario} avisar={avisar} aoEditar={aoEditarDiario} />}
        {revisoes && <PainelRevisao revisoes={revisoes} avisar={avisar} aoAbrir={aoAbrirRevisao} />}
        {foco && <PainelFoco focoSemana={personagem.focoSemana} foco={foco} avisar={avisar} />}
        {ouro && <PainelTesouro ouro={ouro} recompensas={recompensas} avisar={avisar} />}
        {conquistas && <PainelConquistas conquistas={conquistas} />}
        <PainelHoras avisar={avisar} planejamento={planejamento} />

        <section className="painel">
          <h2 className="painel-titulo">TÍTULOS</h2>
          <ul className="titulos">
            {TITULOS.map((t) => (
              <li key={t.nome} className={nivel >= t.nivel ? 'titulo-ganho' : 'titulo-bloqueado'}>
                <span>{t.nome}</span>
                <span className="titulo-req">Nv {t.nivel}{t.nome === titulo ? ' · atual' : ''}</span>
              </li>
            ))}
          </ul>
        </section>

        <PainelNotificacoes avisar={avisar} />
        <LinhaVersao />
      </div>
    </div>
  )
}
