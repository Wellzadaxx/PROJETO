import { memo, useLayoutEffect, useRef } from 'react'

const CANTOS = ['nw', 'ne', 'sw', 'se']

// Um elemento do mural (nota ou texto). Os eventos de mouse/toque são tratados pela tela;
// aqui só desenhamos e cuidamos da edição do texto.
function ElementoMural({ item, selecionado, comAlcas, editando, aoConfirmarTexto }) {
  const { id, tipo, x, y, largura, altura, z, dados } = item
  const caixaTexto = useRef(null)
  const valor = useRef(dados.texto ?? '')
  const confirmado = useRef(false)
  const raiz = useRef(null)

  // Entrou em edição: foca e põe o cursor no fim
  useLayoutEffect(() => {
    if (!editando) return
    confirmado.current = false
    valor.current = dados.texto ?? ''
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
    if (tipo !== 'texto' || !caixaTexto.current) return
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
  if (tipo === 'nota') classes.push(`nota-${dados.cor ?? 'pergaminho'}`)
  if (tipo === 'texto') classes.push(`texto-${dados.tamanho ?? 'm'}`)
  if (selecionado) classes.push('el-selecionado')
  if (editando) classes.push('el-editando')

  return (
    <div
      ref={raiz}
      data-item={id}
      className={classes.join(' ')}
      style={{ left: x, top: y, width: largura, height: tipo === 'nota' ? altura : undefined, zIndex: z }}
    >
      {editando ? (
        <textarea
          ref={caixaTexto}
          className="el-edicao"
          defaultValue={dados.texto ?? ''}
          maxLength={2000}
          aria-label={tipo === 'nota' ? 'Texto da nota' : 'Texto'}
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
      ) : (
        <div className={`el-conteudo ${dados.texto ? '' : 'el-vazio'}`}>{dados.texto || (tipo === 'texto' ? 'Texto' : '')}</div>
      )}
      {comAlcas && !editando && CANTOS.map((c) => <span key={c} data-alca={c} data-item={id} className={`alca-mural alca-${c}`} />)}
    </div>
  )
}

export default memo(ElementoMural)
