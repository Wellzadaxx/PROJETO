import { useState } from 'react'
import { DIAS_HISTORICO, HABITOS_AUTO, SUGESTOES_HABITO, TIPOS_HABITO, nivelDoDia, segundaDe } from '../lib/habitos.js'
import { dataCurta, hojeISO, somarDias } from '../lib/tempo.js'
import { SelectPixel } from './SelectPixel.jsx'
import { textoMeta } from './FaixaHabitos.jsx'

const VAZIO = { nome: '', icone: '', tipo: 'bom', meta: '', periodo: 'dia' }

// Calendário de quadradinhos das últimas 13 semanas (colunas = semanas, linhas = seg a dom)
function Calendario({ habito: h, situacao: s }) {
  const hoje = hojeISO()
  const ultimaSegunda = segundaDe(hoje)
  const semanas = Math.ceil(DIAS_HISTORICO / 7)
  const colunas = []
  for (let w = semanas - 1; w >= 0; w--) {
    const seg = somarDias(ultimaSegunda, -7 * w)
    colunas.push(
      <div key={seg} className="cal-coluna">
        {Array.from({ length: 7 }, (_, i) => {
          const d = somarDias(seg, i)
          if (d > hoje) return <span key={d} className="cal-dia cal-futuro" />
          const c = s.dias[d]
          const n = nivelDoDia(h, c)
          const titulo = `${dataCurta(d)}: ${c ? [c.mais ? `+${c.mais}` : '', c.menos ? `−${c.menos}` : ''].filter(Boolean).join(' ') : 'nada'}`
          return <span key={d} className={`cal-dia cal-n${n < 0 ? 'r' : n} ${d === hoje ? 'cal-hoje' : ''}`} title={titulo} />
        })}
      </div>
    )
  }
  return (
    <div className="calendario-habito" role="img" aria-label={`Calendário das últimas ${semanas} semanas de ${h.nome}`}>
      {colunas}
    </div>
  )
}

function FormHabito({ inicial, aoSalvar, aoCancelar, salvando }) {
  const [d, setD] = useState(inicial)
  const mudar = (k, v) => setD((x) => ({ ...x, [k]: v }))
  return (
    <form
      className="form-habito"
      onSubmit={(e) => {
        e.preventDefault()
        if (d.nome.trim()) aoSalvar(d)
      }}
    >
      <div className="linha-campos">
        <label className="campo campo-icone">
          <span className="rotulo">ÍCONE</span>
          <input type="text" maxLength={4} value={d.icone} placeholder="💧" onChange={(e) => mudar('icone', e.target.value)} />
        </label>
        <label className="campo">
          <span className="rotulo">NOME</span>
          <input type="text" maxLength={60} required value={d.nome} placeholder="Ex.: Beber água" onChange={(e) => mudar('nome', e.target.value)} />
        </label>
      </div>
      <div className="linha-campos">
        <label className="campo">
          <span className="rotulo">TIPO</span>
          <SelectPixel value={d.tipo} aria-label="Tipo do hábito" onChange={(v) => mudar('tipo', v)}>
            {TIPOS_HABITO.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.nome}
              </option>
            ))}
          </SelectPixel>
        </label>
        {d.tipo !== 'ruim' && (
          <>
            <label className="campo">
              <span className="rotulo">META</span>
              <input type="number" min="1" max="50" inputMode="numeric" value={d.meta ?? ''} placeholder="1" onChange={(e) => mudar('meta', e.target.value)} />
            </label>
            <label className="campo">
              <span className="rotulo">POR</span>
              <SelectPixel value={d.periodo} aria-label="Período da meta" onChange={(v) => mudar('periodo', v)}>
                <option value="dia">Dia</option>
                <option value="semana">Semana</option>
              </SelectPixel>
            </label>
          </>
        )}
      </div>
      <p className="texto-fraco painel-nota">
        {d.tipo === 'ruim'
          ? 'Hábito ruim: marque − quando acontecer. Não tira XP; a sequência conta os dias sem ele.'
          : `Cada + dá 2 XP até bater a meta (${d.meta || 1} por ${d.periodo === 'semana' ? 'semana' : 'dia'}).`}
      </p>
      <div className="dialogo-botoes">
        <span className="espaco" />
        <button type="button" className="botao botao-contorno" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="submit" className="botao botao-ouro" disabled={salvando || !d.nome.trim()}>
          {salvando ? 'Salvando…' : 'Salvar hábito'}
        </button>
      </div>
    </form>
  )
}

// Seção de hábitos no Acampamento: criar, editar, arquivar e ver o calendário
export default function PainelHabitos({ habitos, avisar }) {
  const [editando, setEditando] = useState(null) // null | 'novo' | hábito
  const [salvando, setSalvando] = useState(false)
  const [confirmar, setConfirmar] = useState(null)
  const [verArquivados, setVerArquivados] = useState(false)
  const arquivados = habitos.habitos.filter((h) => h.arquivado)
  const nomesUsados = new Set(habitos.habitos.map((h) => h.nome.toLowerCase()))

  async function salvar(dados) {
    setSalvando(true)
    try {
      await habitos.salvar(dados, editando === 'novo' || editando?.sugestao ? null : editando.id)
      avisar(editando === 'novo' || editando?.sugestao ? 'Hábito criado.' : 'Hábito atualizado.', 'sucesso')
      setEditando(null)
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  async function rodar(fn, ok) {
    try {
      await fn()
      avisar(ok)
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  return (
    <section className="painel-secao" aria-labelledby="titulo-habitos">
      <div className="secao-titulo-linha">
        <h2 id="titulo-habitos" className="secao-titulo">
          Hábitos <span className="contador">{habitos.ativos.length}</span>
        </h2>
        {!editando && (
          <button type="button" className="botao botao-ouro botao-pequeno" onClick={() => setEditando('novo')}>
            + Novo hábito
          </button>
        )}
      </div>
      <p className="texto-suave painel-nota">O que você quer fazer (ou evitar) com frequência, sem virar missão. Marque com + e − no Hoje ou no assistente.</p>

      {editando === 'novo' && (
        <>
          <div className="sugestoes-habito">
            {SUGESTOES_HABITO.filter((s) => !nomesUsados.has(s.nome.toLowerCase())).map((s) => (
              <button key={s.nome} type="button" className="filtro filtro-pequeno" onClick={() => setEditando({ ...s, meta: s.meta ?? '', sugestao: true })}>
                {s.icone} {s.nome}
              </button>
            ))}
          </div>
          <FormHabito key="novo" inicial={VAZIO} aoSalvar={salvar} aoCancelar={() => setEditando(null)} salvando={salvando} />
        </>
      )}
      {editando?.sugestao && <FormHabito key={editando.nome} inicial={editando} aoSalvar={salvar} aoCancelar={() => setEditando(null)} salvando={salvando} />}

      {habitos.ativos.length === 0 && !editando ? (
        <p className="vazio">Nenhum hábito ainda. Comece com um simples, como beber água.</p>
      ) : (
        <ul className="lista lista-habitos">
          {habitos.ativos.map((h) => {
            const s = habitos.situacaoDe(h)
            if (editando?.id === h.id && !editando.sugestao)
              return (
                <li key={h.id} className="habito-item">
                  <FormHabito inicial={{ ...h, icone: h.icone ?? '', meta: h.meta ?? '' }} aoSalvar={salvar} aoCancelar={() => setEditando(null)} salvando={salvando} />
                </li>
              )
            return (
              <li key={h.id} className="habito-item">
                <div className="habito-cabeca">
                  <div>
                    <div className="missao-titulo">
                      {h.icone} {h.nome}
                    </div>
                    <div className="missao-meta">
                      <span className="etiqueta">{h.auto ? 'Automático' : TIPOS_HABITO.find((t) => t.valor === h.tipo)?.nome}</span>
                      <span className="etiqueta etiqueta-ouro">{textoMeta(h, s)}</span>
                      {s.sequencia > 0 && (
                        <span className="etiqueta">
                          🔥 {s.sequencia} {h.periodo === 'semana' && h.tipo !== 'ruim' ? (s.sequencia === 1 ? 'semana' : 'semanas') : s.sequencia === 1 ? 'dia' : 'dias'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="habito-acoes">
                    {!h.auto && (
                      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando(h)}>
                        Editar
                      </button>
                    )}
                    <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => rodar(() => habitos.arquivar(h), 'Hábito arquivado. O histórico fica guardado.')}>
                      Arquivar
                    </button>
                  </div>
                </div>
                {h.auto && <p className="texto-fraco painel-nota">{HABITOS_AUTO[h.auto]?.regra} Ligado pela aba Dieta.</p>}
                <Calendario habito={h} situacao={s} />
              </li>
            )
          })}
        </ul>
      )}

      {arquivados.length > 0 && (
        <div className="habitos-arquivados">
          <button type="button" className="botao-link" aria-expanded={verArquivados} onClick={() => setVerArquivados(!verArquivados)}>
            {arquivados.length} arquivado{arquivados.length > 1 ? 's' : ''} {verArquivados ? '▴' : '▾'}
          </button>
          {verArquivados && (
            <ul className="lista">
              {arquivados.map((h) => (
                <li key={h.id} className="habito-arquivado">
                  <span>
                    {h.icone} {h.nome}
                  </span>
                  <span className="habito-acoes">
                    <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => rodar(() => habitos.arquivar(h, false), 'Hábito de volta.')}>
                      Reativar
                    </button>
                    {confirmar === h.id ? (
                      <button type="button" className="botao botao-perigo botao-pequeno" onClick={() => rodar(() => habitos.apagar(h), 'Hábito apagado com o histórico.')}>
                        Confirmar: apagar tudo
                      </button>
                    ) : (
                      <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setConfirmar(h.id)}>
                        Apagar
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
