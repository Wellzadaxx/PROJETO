import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { buscarAlimentos, formatarNumero, normalizar, useBaseAlimentos } from '../lib/academia.js'
import { REFEICOES_SUGERIDAS, codigoValido, doOpenFoodFacts, nutrientesDe, textoMedida } from '../lib/dieta.js'
import { buscarProprios, itemDaBase, itemMeu, itemReceita } from '../lib/dietaDados.js'
import { buscarNoOpenFoodFacts, cameraDisponivel, iniciarLeitura } from '../lib/codigoBarras.js'
import { EditorReceita, RotuloForm } from './DietaCadastros.jsx'

const QTDS = [0.5, 1, 1.5, 2, 3, 4]

// Escolhe a quantidade (gramas ou medida) e mostra os nutrientes na hora
export function QuantidadeAlimento({ item, refeicao, aoAdicionar, aoCancelar, rotuloBotao }) {
  const medidas = item.medidas ?? []
  const inicialMedida = item.medidaPadrao ? -1 : medidas.length ? 0 : -1
  const [modo, setModo] = useState(inicialMedida >= 0 ? 'medida' : 'gramas')
  const [iMedida, setIMedida] = useState(Math.max(0, inicialMedida))
  const [qtd, setQtd] = useState(1)
  const [gramas, setGramas] = useState(String(item.gramasPadrao ?? 100))
  const g = modo === 'medida' && medidas[iMedida] ? Math.round(medidas[iMedida].gramas * qtd * 10) / 10 : Number(String(gramas).replace(',', '.'))
  const valido = Number.isFinite(g) && g > 0 && g <= 10000
  const n = valido ? nutrientesDe(item.por100, g) : null
  const medidaTexto = modo === 'medida' && medidas[iMedida] ? textoMedida(qtd, medidas[iMedida].medida) : modo === 'gramas' && item.medidaPadrao && Number(gramas) === item.gramasPadrao ? item.medidaPadrao : null
  return (
    <section className="painel quantidade-alimento" aria-label={`Quantidade de ${item.nome}`}>
      <div className="alimento-detalhe-topo">
        <div>
          <h2 className="alimento-detalhe-nome">{item.nome}</h2>
          {item.detalhe && <p className="texto-fraco">{item.detalhe}</p>}
        </div>
        <button type="button" className="botao-icone" aria-label="Voltar à busca" onClick={aoCancelar}>
          ✕
        </button>
      </div>
      {item.rotulo && <p className="aviso-rotulo">Dados do rótulo: confira com o pacote que você tem.</p>}
      {item.semKcal && <p className="aviso-rotulo">A tabela não traz a energia deste alimento: ele entra com 0 kcal.</p>}
      {medidas.length > 0 && (
        <div className="filtro-linha" role="group" aria-label="Como medir">
          <button type="button" className={`filtro filtro-pequeno ${modo === 'medida' ? 'filtro-ativo' : ''}`} aria-pressed={modo === 'medida'} onClick={() => setModo('medida')}>
            Medida caseira
          </button>
          <button type="button" className={`filtro filtro-pequeno ${modo === 'gramas' ? 'filtro-ativo' : ''}`} aria-pressed={modo === 'gramas'} onClick={() => setModo('gramas')}>
            Gramas
          </button>
        </div>
      )}
      {modo === 'medida' && medidas.length > 0 ? (
        <div className="perfil-grade">
          <label className="campo">
            <span className="rotulo">QUANTAS</span>
            <select value={qtd} onChange={(e) => setQtd(Number(e.target.value))}>
              {QTDS.map((q) => (
                <option key={q} value={q}>
                  {formatarNumero(q, 1)}
                </option>
              ))}
            </select>
          </label>
          <label className="campo campo-largo">
            <span className="rotulo">MEDIDA</span>
            <select value={iMedida} onChange={(e) => setIMedida(Number(e.target.value))}>
              {medidas.map((m, i) => (
                <option key={i} value={i}>
                  {m.medida} ({formatarNumero(m.gramas, 1)} g)
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <label className="campo alimento-gramas">
          <span className="rotulo">QUANTIDADE (G)</span>
          <input type="text" inputMode="decimal" aria-label="Quantidade em gramas" value={gramas} onChange={(e) => setGramas(e.target.value.replace(/[^\d.,]/g, ''))} autoFocus />
        </label>
      )}
      {n ? (
        <p className="quantidade-nutrientes" aria-live="polite">
          <strong>{formatarNumero(g, 1)} g</strong> · <span className="macro-kcal">{formatarNumero(n.kcal)} kcal</span> · P {formatarNumero(n.proteina_g, 1)} · C {formatarNumero(n.carboidrato_g, 1)} · G {formatarNumero(n.lipidios_g, 1)}
        </p>
      ) : (
        <p className="texto-fraco">Digite uma quantidade entre 1 e 10.000 g.</p>
      )}
      <div className="assistente-botoes">
        <button type="button" className="botao botao-ouro" disabled={!valido} onClick={() => aoAdicionar({ item, gramas: g, medida: medidaTexto })}>
          {rotuloBotao ?? `Adicionar ao ${refeicao}`}
        </button>
      </div>
    </section>
  )
}

// Câmera lendo o código de barras (com campo para digitar, se preferir)
function LeitorCodigo({ aoLer, aoCancelar }) {
  const video = useRef(null)
  const [erro, setErro] = useState(null)
  const [digitado, setDigitado] = useState('')
  const [lendo, setLendo] = useState(cameraDisponivel())
  useEffect(() => {
    if (!lendo) return
    let parar = null
    let ativo = true
    iniciarLeitura(video.current, (c) => ativo && aoLer(c))
      .then((p) => {
        if (ativo) parar = p
        else p()
      })
      .catch((e) => {
        if (!ativo) return
        setErro(e?.name === 'NotAllowedError' ? 'Sem permissão para usar a câmera. Libere nas configurações do navegador ou digite o código.' : 'Não consegui abrir a câmera. Digite o código.')
        setLendo(false)
      })
    return () => {
      ativo = false
      parar?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lendo])
  return (
    <section className="painel leitor-codigo" aria-label="Ler código de barras">
      <div className="alimento-detalhe-topo">
        <h2 className="painel-titulo">CÓDIGO DE BARRAS</h2>
        <button type="button" className="botao-icone" aria-label="Fechar leitor" onClick={aoCancelar}>
          ✕
        </button>
      </div>
      {lendo && (
        <div className="leitor-video">
          <video ref={video} muted playsInline aria-label="Imagem da câmera" />
          <span className="leitor-mira" aria-hidden="true" />
        </div>
      )}
      {lendo && <p className="texto-fraco">Aponte para o código de barras do pacote, com boa luz.</p>}
      {erro && <p className="msg msg-aviso">{erro}</p>}
      <form
        className="linha-campos"
        onSubmit={(e) => {
          e.preventDefault()
          const c = digitado.replace(/\D/g, '')
          if (c.length < 8) return
          aoLer(c)
        }}
      >
        <label className="campo">
          <span className="rotulo">OU DIGITE O CÓDIGO</span>
          <input type="text" inputMode="numeric" maxLength={14} value={digitado} onChange={(e) => setDigitado(e.target.value.replace(/\D/g, ''))} aria-label="Código de barras" />
        </label>
        <button type="submit" className="botao botao-contorno">
          Buscar
        </button>
      </form>
    </section>
  )
}

/**
 * Painel de adicionar à refeição: busca (base, meus alimentos, receitas), recentes, refeições salvas,
 * código de barras, alimento pelo rótulo e receita nova.
 */
export default function AdicionarAlimento({ refeicaoInicial, refeicoesDoDia, dia, recentes, frequencia, meus, receitas, salvas, avisar, aoFechar }) {
  const base = useBaseAlimentos()
  const [refeicao, setRefeicao] = useState(refeicaoInicial)
  const [texto, setTexto] = useState('')
  const [tela, setTela] = useState('busca') // busca | quantidade | codigo | rotulo | receita
  const [escolhido, setEscolhido] = useState(null)
  const [rotuloInicial, setRotuloInicial] = useState(null)
  const [buscandoCodigo, setBuscandoCodigo] = useState(false)
  const [adicionados, setAdicionados] = useState([])
  const busca = useDeferredValue(texto)

  const proprios = useMemo(() => [...receitas.lista.map(itemReceita), ...meus.lista.map(itemMeu)], [receitas.lista, meus.lista])
  const resultados = useMemo(() => {
    if (!busca.trim()) return []
    const peso = (tipo, id) => Math.min(4, frequencia[`${tipo}:${id}`] ?? 0)
    const deles = buscarProprios(proprios, busca).sort((a, b) => peso(b.tipo, b.id) - peso(a.tipo, a.id))
    const daBase = base.indice ? buscarAlimentos(base.indice.alimentos, busca, { limite: 40, bonus: (a) => (frequencia[`base:${a.id}`] ? 2 + peso('base', a.id) : 0) }).map((a) => itemDaBase(a, base.indice)) : []
    // Primeiro os seus que começam pela palavra buscada, depois os da base que você já usou, depois o resto
    const primeiro = normalizar(busca).split(' ')[0]
    const comeca = deles.filter((i) => normalizar(i.nome).startsWith(primeiro))
    const outros = deles.filter((i) => !comeca.includes(i))
    const usados = daBase.filter((i) => frequencia[`base:${i.id}`])
    return [...comeca, ...usados, ...outros, ...daBase.filter((i) => !usados.includes(i))]
  }, [busca, proprios, base.indice, frequencia])

  // Medidas completas para um recente (vindas da base, dos meus ou da receita)
  const completar = (r) => {
    let completo = null
    if (r.tipo === 'base' && base.indice) {
      const a = base.indice.alimentos.find((x) => x.id === r.id)
      if (a) completo = itemDaBase(a, base.indice)
    } else if (r.tipo === 'meu') {
      const a = meus.lista.find((x) => x.id === r.id)
      if (a) completo = itemMeu(a)
    } else if (r.tipo === 'receita') {
      const a = receitas.lista.find((x) => x.id === r.id)
      if (a) completo = itemReceita(a)
    }
    return { ...(completo ?? r), gramasPadrao: r.gramasPadrao, medidaPadrao: r.medidaPadrao }
  }

  const escolher = (item) => {
    setEscolhido(item)
    setTela('quantidade')
  }

  const adicionar = async ({ item, gramas, medida }) => {
    const nomeRef = refeicao.trim() || 'Refeição'
    try {
      await dia.acoes.adicionar(nomeRef, [{ item, gramas, medida }])
      setAdicionados((l) => [...l, item.nome])
      avisar(`${item.nome.split(',')[0]} entrou no ${nomeRef}.`, 'sucesso')
      setEscolhido(null)
      setTexto('')
      setTela('busca')
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  const lerCodigo = async (codigo) => {
    setTela('busca')
    setBuscandoCodigo(true)
    try {
      if (!codigoValido(codigo) && codigo.length !== 8) avisar('Esse código parece incompleto; vou procurar assim mesmo.')
      const daBase = base.indice?.alimentos.find((a) => a.codigo_barras === codigo)
      if (daBase) return escolher(itemDaBase(daBase, base.indice))
      const meu = meus.lista.find((a) => a.codigo_barras === codigo)
      if (meu) return escolher(itemMeu(meu))
      let produto = null
      try {
        produto = await buscarNoOpenFoodFacts(codigo)
      } catch {
        avisar('Sem internet para buscar o produto: preencha pelo rótulo.', 'erro')
      }
      if (produto) {
        setRotuloInicial({ ...doOpenFoodFacts(produto, codigo), _origem: 'off' })
        avisar('Produto encontrado no Open Food Facts. Confira os números com o rótulo antes de salvar.')
      } else {
        setRotuloInicial({ codigo_barras: codigo, _origem: 'rotulo' })
        if (navigator.onLine) avisar('Produto não encontrado. Preencha pelo rótulo e ele fica salvo para a próxima vez.')
      }
      setTela('rotulo')
    } finally {
      setBuscandoCodigo(false)
    }
  }

  const registrarSalva = async (s) => {
    const nomeRef = refeicao.trim() || s.nome
    try {
      await dia.acoes.registrarSalva(nomeRef, s)
      avisar(`${s.nome} registrada no ${nomeRef} (${s.itens.length} itens).`, 'sucesso')
      setAdicionados((l) => [...l, ...s.itens.map((i) => i.nome)])
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }

  const cabecalho = (
    <section className="painel adicionar-cabecalho" aria-label="Refeição">
      <div className="evolucao-topo">
        <h2 className="painel-titulo">ADICIONAR À REFEIÇÃO</h2>
        <button type="button" className="botao botao-ouro botao-pequeno" onClick={aoFechar}>
          {adicionados.length ? `Concluir (${adicionados.length})` : 'Fechar'}
        </button>
      </div>
      <label className="campo">
        <span className="rotulo">REFEIÇÃO</span>
        <input type="text" maxLength={40} value={refeicao} onChange={(e) => setRefeicao(e.target.value)} list="refeicoes-sugeridas" aria-label="Nome da refeição" />
        <datalist id="refeicoes-sugeridas">
          {[...new Set([...refeicoesDoDia, ...REFEICOES_SUGERIDAS])].map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </label>
      <div className="filtro-linha" role="group" aria-label="Refeições comuns">
        {[...new Set([...refeicoesDoDia, ...REFEICOES_SUGERIDAS])].slice(0, 8).map((r) => (
          <button key={r} type="button" className={`filtro filtro-pequeno ${normalizar(refeicao) === normalizar(r) ? 'filtro-ativo' : ''}`} onClick={() => setRefeicao(r)}>
            {r}
          </button>
        ))}
      </div>
    </section>
  )

  if (tela === 'quantidade' && escolhido) return <div className="dieta-adicionar">{cabecalho}<QuantidadeAlimento item={escolhido} refeicao={refeicao.trim() || 'Refeição'} aoAdicionar={adicionar} aoCancelar={() => setTela('busca')} /></div>
  if (tela === 'codigo') return <div className="dieta-adicionar">{cabecalho}<LeitorCodigo aoLer={lerCodigo} aoCancelar={() => setTela('busca')} /></div>
  if (tela === 'rotulo')
    return (
      <div className="dieta-adicionar">
        {cabecalho}
        <RotuloForm
          inicial={rotuloInicial ? Object.fromEntries(Object.entries(rotuloInicial).filter(([k]) => k !== '_origem')) : undefined}
          origem={rotuloInicial?._origem ?? 'rotulo'}
          avisar={avisar}
          aoCancelar={() => setTela('busca')}
          aoSalvar={async (linha) => {
            const salvo = await meus.salvar(linha)
            avisar(`${salvo.nome} salvo nos seus alimentos.`)
            escolher(itemMeu(salvo))
          }}
        />
      </div>
    )
  if (tela === 'receita')
    return (
      <div className="dieta-adicionar">
        {cabecalho}
        <EditorReceita
          meus={meus.lista}
          avisar={avisar}
          aoCancelar={() => setTela('busca')}
          aoSalvar={async (linha) => {
            const salva = await receitas.salvar(linha)
            avisar(`Receita ${salva.nome} salva.`)
            escolher(itemReceita(salva))
          }}
        />
      </div>
    )

  return (
    <div className="dieta-adicionar">
      {cabecalho}
      <section className="painel" aria-label="Buscar alimento">
        <input type="search" className="campo-busca" autoFocus placeholder="Buscar alimento, receita ou produto…" aria-label="Buscar alimento para registrar" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <div className="linha-botoes adicionar-atalhos">
          <button type="button" className="botao botao-contorno botao-pequeno" disabled={buscandoCodigo} onClick={() => setTela('codigo')}>
            {buscandoCodigo ? 'Buscando produto…' : 'Ler código de barras'}
          </button>
          <button
            type="button"
            className="botao botao-contorno botao-pequeno"
            onClick={() => {
              setRotuloInicial(texto.trim() ? { nome: texto.trim() } : null)
              setTela('rotulo')
            }}
          >
            Novo alimento pelo rótulo
          </button>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setTela('receita')}>
            Nova receita
          </button>
        </div>
        {texto.trim() ? (
          resultados.length ? (
            <ul className="lista resultados-alimentos" aria-label="Resultados">
              {resultados.map((r) => (
                <li key={`${r.tipo}:${r.id}`}>
                  <button type="button" className="resultado-alimento" onClick={() => escolher(r)}>
                    <span className="resultado-alimento-nome">
                      {r.nome}
                      {frequencia[`${r.tipo}:${r.id}`] ? <span className="etiqueta etiqueta-azul">USADO</span> : null}
                    </span>
                    <span className="texto-fraco">
                      {r.detalhe} · {r.por100.kcal == null ? 'sem kcal' : `${formatarNumero(r.por100.kcal)} kcal/100 g`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="texto-fraco">{base.carregando ? 'Carregando a base de alimentos…' : 'Nada encontrado. Tente outra palavra ou cadastre pelo rótulo.'}</p>
          )
        ) : (
          <>
            {salvas.lista.length > 0 && (
              <div className="adicionar-bloco">
                <h3 className="rotulo">REFEIÇÕES SALVAS</h3>
                <div className="linha-botoes">
                  {salvas.lista.map((s) => (
                    <button key={s.id} type="button" className="botao botao-contorno botao-pequeno" onClick={() => registrarSalva(s)} title={s.itens.map((i) => i.nome).join(', ')}>
                      + {s.nome} <span className="texto-fraco">· {formatarNumero(s.itens.reduce((t, i) => t + Number(i.kcal), 0))} kcal</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {recentes.length > 0 && (
              <div className="adicionar-bloco">
                <h3 className="rotulo">RECENTES</h3>
                <ul className="lista resultados-alimentos">
                  {recentes.map((r) => (
                    <li key={`${r.tipo}:${r.id}`}>
                      <button type="button" className="resultado-alimento" onClick={() => escolher(completar(r))}>
                        <span className="resultado-alimento-nome">{r.nome}</span>
                        <span className="texto-fraco">
                          última vez: {r.medidaPadrao ?? `${formatarNumero(r.gramasPadrao, 1)} g`} · {formatarNumero((r.por100.kcal * r.gramasPadrao) / 100)} kcal
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!salvas.lista.length && !recentes.length && <p className="texto-fraco">Digite para buscar na base (TACO, USDA e produtos com marca), nos seus alimentos e nas suas receitas.</p>}
          </>
        )}
      </section>
    </div>
  )
}
