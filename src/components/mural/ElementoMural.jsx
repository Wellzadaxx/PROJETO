import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { linkDaImagem } from '../../lib/imagensMural.js'
import { CAMPO_TEXTO, Z_MOLDURA, corDaForma } from './constantes.js'
import CartaoMissao from './CartaoMissao.jsx'
import { caminhoSuave } from './caneta.js'

const CANTOS = ['nw', 'ne', 'sw', 'se']
const LADOS = ['n', 'e', 's', 'w']

// Link (assinado) da imagem guardada na pasta privada
function useLinkImagem(caminho) {
  const [url, setUrl] = useState(null)
  const [falhou, setFalhou] = useState(false)
  useEffect(() => {
    let vivo = true
    setFalhou(false)
    if (!caminho) return
    linkDaImagem(caminho).then((u) => {
      if (!vivo) return
      if (u) setUrl(u)
      else setFalhou(true)
    })
    return () => {
      vivo = false
    }
  }, [caminho])
  return { url, falhou, setFalhou }
}

function Imagem({ dados }) {
  const { url, falhou, setFalhou } = useLinkImagem(dados.caminho)
  return (
    <div className="el-imagem-foto" style={{ aspectRatio: `1 / ${dados.proporcao || 0.66}` }}>
      {url && !falhou ? (
        <img src={url} alt={dados.legenda || 'Imagem do mural'} draggable={false} onError={() => setFalhou(true)} />
      ) : (
        <span className="el-imagem-aviso">{falhou ? 'Imagem indisponível sem internet' : 'Carregando imagem…'}</span>
      )}
    </div>
  )
}

// Um elemento do mural. Os eventos de mouse/toque são tratados pela tela;
// aqui só desenhamos e cuidamos da edição do texto.
function ElementoMural({ item, selecionado, comAlcas, comPontos, alvoLigacao, editando, aoConfirmarTexto, missao, missoesCarregando }) {
  const { id, tipo, x, y, largura, altura, z, dados } = item
  const campo = CAMPO_TEXTO[tipo] ?? 'texto'
  const texto = dados[campo] ?? ''
  const caixaTexto = useRef(null)
  const valor = useRef(texto)
  const confirmado = useRef(false)
  const raiz = useRef(null)

  // Entrou em edição: foca e põe o cursor no fim
  useLayoutEffect(() => {
    if (!editando) return
    confirmado.current = false
    valor.current = dados[campo] ?? ''
    const t = caixaTexto.current
    if (t) {
      t.focus({ preventScroll: true })
      t.setSelectionRange(t.value.length, t.value.length)
      ajustarAltura()
    }
    // Saiu da edição sem blur (ex.: clique no fundo): confirma assim mesmo
    return () => confirmar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editando])

  function ajustarAltura() {
    if (tipo === 'nota' || !caixaTexto.current) return
    caixaTexto.current.style.height = 'auto'
    caixaTexto.current.style.height = `${caixaTexto.current.scrollHeight}px`
  }

  function confirmar() {
    if (confirmado.current) return
    confirmado.current = true
    const alturaMedida = raiz.current ? raiz.current.offsetHeight : altura
    aoConfirmarTexto(id, valor.current, alturaMedida)
  }

  const classes = ['el-mural', `el-${tipo}`]
  const estilo = { left: x, top: y, width: largura, zIndex: z }
  if (tipo === 'nota') {
    classes.push(`nota-${dados.cor ?? 'pergaminho'}`)
    estilo.height = altura
  }
  if (tipo === 'texto') classes.push(`texto-${dados.tamanho ?? 'm'}`)
  if (tipo === 'nota' || tipo === 'forma') classes.push(`fonte-${dados.fonte ?? 'm'}`)
  if (tipo === 'forma') {
    classes.push(`forma-${dados.forma ?? 'retangulo'}`)
    if (dados.preenchida) classes.push('forma-preenchida')
    estilo.height = altura
    estilo['--cor-forma'] = corDaForma(dados.cor).cor
  }
  if (tipo === 'desenho') {
    estilo.height = altura
    estilo['--cor-forma'] = corDaForma(dados.cor).cor
  }
  if (tipo === 'moldura') {
    estilo.height = altura
    estilo.zIndex = z + Z_MOLDURA
    estilo['--cor-forma'] = corDaForma(dados.cor).cor
  }
  if (alvoLigacao) classes.push('el-alvo-ligacao')
  if (selecionado) classes.push('el-selecionado')
  if (editando) classes.push('el-editando')

  const edicao = (
    <textarea
      ref={caixaTexto}
      className="el-edicao"
      defaultValue={texto}
      maxLength={2000}
      placeholder={tipo === 'imagem' ? 'Legenda' : ''}
      aria-label={tipo === 'nota' ? 'Texto da nota' : tipo === 'imagem' ? 'Legenda da imagem' : tipo === 'forma' ? 'Texto da forma' : 'Texto'}
      rows={1}
      onInput={(e) => {
        valor.current = e.target.value
        ajustarAltura()
      }}
      onBlur={confirmar}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          e.target.blur()
        }
        e.stopPropagation()
      }}
    />
  )

  let conteudo
  if (tipo === 'imagem') {
    conteudo = (
      <>
        <Imagem dados={dados} />
        {editando ? edicao : texto ? <div className="el-legenda">{texto}</div> : null}
      </>
    )
  } else if (tipo === 'forma') {
    conteudo = (
      <>
        {dados.forma === 'losango' && (
          <svg className="forma-losango-fundo" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polygon
              points="50,1 99,50 50,99 1,50"
              vectorEffect="non-scaling-stroke"
              fill={dados.preenchida ? `color-mix(in srgb, ${corDaForma(dados.cor).cor} 22%, #1b1711)` : '#1b1711'}
              stroke={corDaForma(dados.cor).cor}
              strokeWidth={2}
            />
          </svg>
        )}
        <div className="forma-texto">{editando ? edicao : <div className="el-conteudo">{texto}</div>}</div>
      </>
    )
  } else if (tipo === 'desenho') {
    const d = caminhoSuave(dados.pontos ?? [])
    // Se o desenho foi redimensionado, compensa para o traço manter a espessura escolhida
    const escala = Math.sqrt((largura / (dados.larguraBase || largura)) * (altura / (dados.alturaBase || altura))) || 1
    conteudo = (
      <svg className="desenho-svg" viewBox={`0 0 ${dados.larguraBase || largura} ${dados.alturaBase || altura}`} preserveAspectRatio="none" aria-hidden="true">
        <path className="desenho-toque" d={d} fill="none" stroke="transparent" strokeWidth={14 / escala} />
        <path className="desenho-linha" d={d} fill="none" stroke={corDaForma(dados.cor).cor} strokeLinecap="round" strokeLinejoin="round" strokeWidth={(dados.espessura ?? 4) / escala} />
      </svg>
    )
  } else if (tipo === 'missao') {
    conteudo = <CartaoMissao missao={item.missao_id ? missao : null} modo={dados.modo ?? 'icone'} carregando={!!item.missao_id && missoesCarregando} />
  } else if (tipo === 'moldura') {
    conteudo = (
      <>
        <div className="moldura-titulo">{editando ? edicao : texto || 'Moldura'}</div>
        {LADOS.map((l) => (
          <span key={l} className={`moldura-borda moldura-borda-${l}`} />
        ))}
      </>
    )
  } else {
    conteudo = editando ? edicao : <div className={`el-conteudo ${texto ? '' : 'el-vazio'}`}>{texto || (tipo === 'texto' ? 'Texto' : '')}</div>
  }

  return (
    <div ref={raiz} data-item={id} data-tipo={tipo} className={classes.join(' ')} style={estilo}>
      {conteudo}
      {comAlcas && !editando && CANTOS.map((c) => <span key={c} data-alca={c} data-item={id} className={`alca-mural alca-${c}`} />)}
      {comPontos && !editando && LADOS.map((l) => <span key={l} data-ponto={l} data-item={id} className={`ponto-ligar ponto-${l}`} title="Puxe para ligar com uma seta" />)}
    </div>
  )
}

export default memo(ElementoMural)
