import { useMemo, useState } from 'react'
import { CONTEXTOS } from '../lib/contextos.js'
import { SEM_GRUPO, gruposDaLista, passaGrupo, usePreferenciaLocal } from '../lib/grupos.js'
import {
  PERIODOS,
  horaDaConclusao,
  intervaloDoPeriodo,
  porDia,
  textoDoHistorico,
  totais,
  useHistorico,
  xpDaMissao
} from '../lib/historico.js'
import { copiarTexto } from '../lib/pedidoPor.js'
import { dataCurta, dataPorExtenso, formatarDuracao, hojeISO, somarDias } from '../lib/tempo.js'
import FiltroGrupo from './FiltroGrupo.jsx'
import { formatarMin } from '../lib/estimativa.js'
import Rank from './Rank.jsx'
import { SelectPixel } from './SelectPixel.jsx'

const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Histórico das missões concluídas, com filtro por data, grupo, contexto e busca
export default function Historico({ avisar }) {
  const hoje = hojeISO()
  const [periodo, setPeriodo] = usePreferenciaLocal('dm-historico-periodo', 'semana')
  const [deEscolhido, setDe] = useState(hoje)
  const [ateEscolhido, setAte] = useState(hoje)
  const { de, ate } = intervaloDoPeriodo(periodo, deEscolhido, ateEscolhido, hoje)
  const { missoes, carregando, erro } = useHistorico(de, ate)

  const [grupo, setGrupo] = useState('')
  const [contexto, setContexto] = useState('')
  const [busca, setBusca] = useState('')

  const grupos = gruposDaLista(missoes)
  const grupoAtivo = grupo === SEM_GRUPO || grupos.includes(grupo) ? grupo : ''
  const contextos = CONTEXTOS.filter((c) => missoes.some((m) => m.contexto === c))
  const contextoAtivo = contextos.includes(contexto) ? contexto : ''

  const visiveis = useMemo(() => {
    const termo = semAcento(busca.trim())
    return missoes.filter(
      (m) =>
        passaGrupo(m, grupoAtivo) &&
        (!contextoAtivo || m.contexto === contextoAtivo) &&
        (!termo || semAcento(`${m.titulo} ${m.notas ?? ''} ${m.pedido_por ?? ''} ${m.grupo ?? ''}`).includes(termo))
    )
  }, [missoes, grupoAtivo, contextoAtivo, busca])

  const t = totais(visiveis)
  const dias = porDia(visiveis)
  const filtrando = Boolean(grupoAtivo || contextoAtivo || busca.trim())

  const copiar = async () => {
    const ok = await copiarTexto(textoDoHistorico(visiveis, de, ate))
    avisar?.(ok ? 'Lista copiada. É só colar onde quiser.' : 'Não deu para copiar neste aparelho.', ok ? 'sucesso' : 'erro')
  }

  return (
    <div className="historico">
      <section className="painel-secao" aria-label="Missões concluídas">
        <p className="texto-fraco historico-intro">Tudo o que você concluiu. Escolha o período e filtre por grupo, contexto ou nome.</p>

        <div className="historico-filtros">
          <label className="campo">
            <span className="rotulo">PERÍODO</span>
            <SelectPixel value={periodo} aria-label="Período" onChange={setPeriodo}>
              {PERIODOS.map((p) => (
                <option key={p.valor} value={p.valor}>
                  {p.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
          {periodo === 'personalizado' && (
            <>
              <label className="campo">
                <span className="rotulo">DE</span>
                <input type="date" value={deEscolhido} max={hoje} onChange={(e) => setDe(e.target.value)} />
              </label>
              <label className="campo">
                <span className="rotulo">ATÉ</span>
                <input type="date" value={ateEscolhido} max={hoje} onChange={(e) => setAte(e.target.value)} />
              </label>
            </>
          )}
          <label className="campo historico-busca">
            <span className="rotulo">BUSCAR</span>
            <input type="search" value={busca} placeholder="Nome, nota ou quem pediu" onChange={(e) => setBusca(e.target.value)} />
          </label>
        </div>
        <div className="historico-filtros historico-filtros-2">
          <FiltroGrupo grupos={grupos} valor={grupoAtivo} aoMudar={setGrupo} />
          {contextos.length > 1 && (
            <label className="filtro-pedido">
              <span className="rotulo">CONTEXTO</span>
              <SelectPixel value={contextoAtivo} aria-label="Filtrar por contexto" onChange={setContexto}>
                <option value="">Todos</option>
                {contextos.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </SelectPixel>
            </label>
          )}
        </div>

        <div className="historico-resumo" aria-live="polite">
          <span>
            <strong>{t.quantidade}</strong> {t.quantidade === 1 ? 'missão' : 'missões'}
          </span>
          <span>
            <strong>+{t.xp}</strong> XP
          </span>
          {t.tempo >= 60 && (
            <span>
              <strong>{formatarDuracao(t.tempo)}</strong> de cronômetro
            </span>
          )}
          <span className="historico-periodo texto-fraco">{de === ate ? dataPorExtenso(de) : `${dataPorExtenso(de)} até ${dataPorExtenso(ate)}`}</span>
          {visiveis.length > 0 && (
            <button type="button" className="botao botao-contorno botao-pequeno historico-copiar" onClick={copiar} title="Copia a lista em texto, separada por dia e grupo">
              Copiar lista
            </button>
          )}
        </div>

        {erro && <p className="texto-fraco historico-erro">{erro}</p>}

        {carregando && missoes.length === 0 ? (
          <p className="texto-fraco">Carregando…</p>
        ) : visiveis.length === 0 ? (
          <p className="vazio">{filtrando ? 'Nenhuma missão concluída com esses filtros.' : 'Nenhuma missão concluída neste período.'}</p>
        ) : (
          dias.map(({ dia, missoes: lista }) => {
            const td = totais(lista)
            return (
              <div key={dia} className="historico-dia">
                <h3 className="rotulo historico-dia-titulo">
                  {(dia === hoje ? 'Hoje' : dia === somarDias(hoje, -1) ? 'Ontem' : dataCurta(dia)).toUpperCase()}
                  {' '}<span className="contador">{td.quantidade}</span>
                  <span className="historico-dia-xp">+{td.xp} XP</span>
                </h3>
                <ul className="lista">
                  {lista.map((m) => (
                    <ItemHistorico key={m.id} missao={m} />
                  ))}
                </ul>
              </div>
            )
          })
        )}
      </section>
    </div>
  )
}

function ItemHistorico({ missao: m }) {
  const [aberto, setAberto] = useState(false)
  const passos = [...(m.subtarefas ?? [])].sort((a, b) => a.ordem - b.ordem)
  const temDetalhes = Boolean(m.notas?.trim()) || passos.length > 0
  const xp = xpDaMissao(m)
  return (
    <li className="missao missao-concluida historico-item">
      <Rank rank={m.rank} />
      <div className="missao-texto">
        <div className="missao-titulo">{m.titulo}</div>
        <div className="missao-meta">
          <span className="etiqueta">✓ {horaDaConclusao(m)}</span>
          {m.recorrencia_id && <span className="etiqueta etiqueta-ouro">DIÁRIA</span>}
          {m.emergencia && <span className="etiqueta etiqueta-brasa">EMERGÊNCIA</span>}
          {m.contexto && <span className="contexto">{m.contexto}</span>}
          {m.grupo && <span className="etiqueta etiqueta-grupo">◆ {m.grupo}</span>}
          {m.pedido_por && <span className="etiqueta etiqueta-pedido">↳ {m.pedido_por}</span>}
          {m.tempo_gasto_seg >= 60 && (
            <span className="etiqueta" title={m.estimativa_min ? 'Tempo real de cronômetro × estimativa' : 'Tempo real de cronômetro'}>
              ⏱ {formatarDuracao(m.tempo_gasto_seg)}
              {m.estimativa_min > 0 && ` de ${formatarMin(m.estimativa_min)} estimado`}
            </span>
          )}
          {!(m.tempo_gasto_seg >= 60) && m.estimativa_min > 0 && <span className="etiqueta">⏱ {formatarMin(m.estimativa_min)} estimado</span>}
          {xp > 0 && <span className="etiqueta etiqueta-ouro">+{xp} XP</span>}
          {passos.length > 0 && (
            <span className="etiqueta">
              PASSOS {passos.filter((p) => p.feita).length}/{passos.length}
            </span>
          )}
        </div>
        {aberto && (
          <div className="historico-detalhes">
            {passos.length > 0 && (
              <ul className="historico-passos">
                {passos.map((p) => (
                  <li key={p.id} className={p.feita ? 'passo-feito' : ''}>
                    {p.feita ? '☑' : '☐'} {p.titulo}
                  </li>
                ))}
              </ul>
            )}
            {m.notas?.trim() && <p className="historico-notas">{m.notas}</p>}
          </div>
        )}
      </div>
      {temDetalhes && (
        <button type="button" className="botao botao-contorno botao-pequeno" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
          {aberto ? 'Fechar' : 'Detalhes'}
        </button>
      )}
    </li>
  )
}
