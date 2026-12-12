import { useEffect, useState } from 'react'
import { MODELOS } from './modelos.js'
import { useMurais } from '../../lib/useMurais.js'
import { CONTEXTOS } from '../../lib/contextos.js'
import { SelectContexto } from '../SelectPixel.jsx'
import EditorMural from './EditorMural.jsx'
import { corDaForma, corDaNota } from './constantes.js'

const CHAVE_ABERTO = 'dm-mural-aberto'
export const EVENTO_NOVO_MURAL = 'mural:novo'

function quandoEditado(iso) {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  const hoje = new Date().toDateString() === new Date(iso).toDateString()
  if (hoje) return 'EDITADO HOJE'
  if (dias <= 1) return 'ONTEM'
  if (dias < 30) return `${dias} DIAS ATRÁS`
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

// Miniatura: os elementos do mural desenhados em escala
function Miniatura({ itens = [] }) {
  if (itens.length === 0) return <div className="mural-miniatura mural-miniatura-vazia">vazio</div>
  const porId = Object.fromEntries(itens.map((i) => [i.id, i]))
  const blocos = itens.filter((i) => i.tipo !== 'seta')
  const molduras = blocos.filter((i) => i.tipo === 'moldura')
  const outros = blocos.filter((i) => i.tipo !== 'moldura')
  // Seta na miniatura: linha entre os centros (ou até a ponta solta)
  const pontaDa = (lig, solto) => {
    const alvo = lig?.id && porId[lig.id]
    return alvo ? { x: alvo.x + alvo.largura / 2, y: alvo.y + alvo.altura / 2 } : solto
  }
  const linhas = itens
    .filter((i) => i.tipo === 'seta')
    .map((i) => [pontaDa(i.de, i.pontoDe), pontaDa(i.para, i.pontoPara)])
    .filter(([a, b]) => a && b)
  if (blocos.length === 0 && linhas.length === 0) return <div className="mural-miniatura mural-miniatura-vazia">vazio</div>
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [a, b] of linhas) {
    x0 = Math.min(x0, a.x, b.x)
    y0 = Math.min(y0, a.y, b.y)
    x1 = Math.max(x1, a.x, b.x)
    y1 = Math.max(y1, a.y, b.y)
  }
  for (const i of blocos) {
    x0 = Math.min(x0, i.x)
    y0 = Math.min(y0, i.y)
    x1 = Math.max(x1, i.x + i.largura)
    y1 = Math.max(y1, i.y + i.altura)
  }
  const margem = Math.max(x1 - x0, y1 - y0) * 0.08 + 20
  const traco = Math.max(2, Math.max(x1 - x0, y1 - y0) / 110)
  return (
    <div className="mural-miniatura">
      <svg viewBox={`${x0 - margem} ${y0 - margem} ${x1 - x0 + margem * 2} ${y1 - y0 + margem * 2}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        {molduras.map((i, n) => (
          <rect key={`m${n}`} x={i.x} y={i.y} width={i.largura} height={i.altura} fill="none" stroke={corDaForma(i.cor).cor} strokeWidth={traco} strokeDasharray={`${traco * 3} ${traco * 2}`} />
        ))}
        {linhas.map(([a, b], n) => (
          <line key={`l${n}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#c9a45c" strokeWidth={traco} />
        ))}
        {outros.map((i, n) =>
          i.tipo === 'nota' ? (
            <rect key={n} x={i.x} y={i.y} width={i.largura} height={i.altura} fill={corDaNota(i.cor).fundo} />
          ) : i.tipo === 'texto' ? (
            <rect key={n} x={i.x} y={i.y + i.altura * 0.35} width={i.largura} height={Math.max(4, i.altura * 0.3)} fill="#c9a45c" />
          ) : i.tipo === 'imagem' ? (
            <rect key={n} x={i.x} y={i.y} width={i.largura} height={i.altura} fill="#d6dbe2" />
          ) : i.tipo === 'forma' && i.forma === 'losango' ? (
            <polygon key={n} points={`${i.x + i.largura / 2},${i.y} ${i.x + i.largura},${i.y + i.altura / 2} ${i.x + i.largura / 2},${i.y + i.altura} ${i.x},${i.y + i.altura / 2}`} fill="none" stroke={corDaForma(i.cor).cor} strokeWidth={traco} />
          ) : (
            <rect key={n} x={i.x} y={i.y} width={i.largura} height={i.altura} rx={i.forma === 'pilula' || i.forma === 'circulo' ? Math.min(i.largura, i.altura) / 2 : 0} fill="none" stroke={i.tipo === 'forma' ? corDaForma(i.cor).cor : '#c9a45c'} strokeWidth={traco} />
          )
        )}
      </svg>
    </div>
  )
}

function FormNovoMural({ aoCriar, aoCancelar }) {
  const [titulo, setTitulo] = useState('')
  const [contexto, setContexto] = useState('')
  const [modelo, setModelo] = useState('')
  const [enviando, setEnviando] = useState(false)
  return (
    <form
      className="nova-missao moldura-fina form-mural"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!titulo.trim()) return
        setEnviando(true)
        const itens = MODELOS.find((m) => m.valor === modelo)?.itens?.() ?? []
        const ok = await aoCriar({ titulo: titulo.trim(), contexto, itens })
        setEnviando(false)
        if (ok) setTitulo('')
      }}
    >
      <label className="campo campo-largo">
        <span className="rotulo">NOVO MURAL</span>
        <input type="text" autoFocus maxLength={120} placeholder="Ex.: Sistema de pedidos, Estudos de Python" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </label>
      <label className="campo">
        <span className="rotulo">CONTEXTO</span>
        <SelectContexto value={contexto} onChange={setContexto} />
      </label>
      <label className="campo">
        <span className="rotulo">MODELO</span>
        <select value={modelo} onChange={(e) => setModelo(e.target.value)} title={MODELOS.find((m) => m.valor === modelo)?.descricao}>
          {MODELOS.map((m) => (
            <option key={m.valor} value={m.valor}>
              {m.nome}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="botao botao-ouro" disabled={enviando || !titulo.trim()}>
        {enviando ? 'Criando…' : 'Criar e abrir'}
      </button>
      <button type="button" className="botao botao-contorno" onClick={aoCancelar}>
        Cancelar
      </button>
    </form>
  )
}

// Aba Mural: lista de murais (agrupada por contexto) ou o mural aberto
export default function Murais({ tentar, avisar }) {
  const { murais, resumo, carregando, erro, carregar, acoes } = useMurais()
  const [aberto, setAberto] = useState(() => sessionStorage.getItem(CHAVE_ABERTO))
  const [criando, setCriando] = useState(false)
  const [renomeando, setRenomeando] = useState(null)
  const [apagando, setApagando] = useState(null)

  function abrir(id) {
    if (id) sessionStorage.setItem(CHAVE_ABERTO, id)
    else sessionStorage.removeItem(CHAVE_ABERTO)
    setAberto(id)
  }

  // O + do celular na lista abre o formulário de mural novo
  useEffect(() => {
    const aoNovo = () => setCriando(true)
    window.addEventListener(EVENTO_NOVO_MURAL, aoNovo)
    return () => window.removeEventListener(EVENTO_NOVO_MURAL, aoNovo)
  }, [])

  if (aberto) {
    return (
      <EditorMural
        key={aberto}
        muralId={aberto}
        avisar={avisar}
        aoVoltar={() => {
          abrir(null)
          carregar()
        }}
      />
    )
  }

  async function criar(dados) {
    try {
      const novo = await acoes.criar(dados)
      setCriando(false)
      abrir(novo.id)
      return true
    } catch (e) {
      avisar(e.message, 'erro')
      return false
    }
  }

  const grupos = [...CONTEXTOS.map((c) => [c, c.toUpperCase()]), ['', 'SEM CONTEXTO']]
    .map(([valor, nome]) => ({ nome, murais: murais.filter((m) => (m.contexto ?? '') === valor) }))
    .filter((g) => g.murais.length > 0)

  return (
    <div className="murais">
      <div className="cabecalho-dia">
        <div>
          <h1 className="titulo-medieval titulo-dia">Murais</h1>
          <div className="texto-suave data-extenso">Cada mural é um arquivo separado: fluxogramas, estudos, ideias.</div>
        </div>
        {!criando && (
          <button type="button" className="botao botao-ouro" onClick={() => setCriando(true)}>
            + Novo mural
          </button>
        )}
      </div>

      {criando && <FormNovoMural aoCriar={criar} aoCancelar={() => setCriando(false)} />}
      {erro && <p className="msg msg-erro" role="alert">Não consegui carregar os murais: {erro}</p>}

      {carregando ? (
        <p className="texto-suave">Carregando…</p>
      ) : murais.length === 0 ? (
        !criando && <p className="vazio">Nenhum mural ainda. Crie o primeiro: um fluxograma do trabalho ou um plano de estudo.</p>
      ) : (
        grupos.map((g) => (
          <section key={g.nome} className="murais-grupo" aria-label={`Murais: ${g.nome}`}>
            <h2 className="rotulo murais-grupo-titulo">{g.nome}</h2>
            <div className="murais-cartoes">
              {g.murais.map((m) => (
                <article key={m.id} className="mural-cartao">
                  <button type="button" className="mural-cartao-abrir" onClick={() => abrir(m.id)} aria-label={`Abrir ${m.titulo}`}>
                    <Miniatura itens={resumo[m.id]} />
                  </button>
                  <div className="mural-cartao-texto">
                    {renomeando === m.id ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault()
                          const titulo = new FormData(e.target).get('titulo').toString().trim()
                          setRenomeando(null)
                          if (titulo && titulo !== m.titulo) await tentar(() => acoes.renomear(m.id, { titulo }), 'Mural renomeado.')
                        }}
                      >
                        <input name="titulo" className="mural-cartao-input" defaultValue={m.titulo} maxLength={120} autoFocus aria-label="Novo nome" onBlur={(e) => e.target.form.requestSubmit()} />
                      </form>
                    ) : (
                      <button type="button" className="mural-cartao-nome" onClick={() => abrir(m.id)}>
                        {m.titulo}
                      </button>
                    )}
                    <span className="mural-cartao-info">
                      {(resumo[m.id]?.length ?? 0)} {resumo[m.id]?.length === 1 ? 'ELEMENTO' : 'ELEMENTOS'} · {quandoEditado(m.atualizado_em)}
                    </span>
                    <div className="mural-cartao-acoes">
                      <button type="button" onClick={() => setRenomeando(m.id)}>
                        Renomear
                      </button>
                      <button type="button" onClick={() => tentar(() => acoes.duplicar(m), 'Mural duplicado.')}>
                        Duplicar
                      </button>
                      <button
                        type="button"
                        className={apagando === m.id ? 'perigo' : ''}
                        onClick={() => {
                          if (apagando !== m.id) return setApagando(m.id)
                          setApagando(null)
                          tentar(() => acoes.apagar(m.id), `Mural "${m.titulo}" apagado.`)
                        }}
                      >
                        {apagando === m.id ? 'Confirmar' : 'Apagar'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
