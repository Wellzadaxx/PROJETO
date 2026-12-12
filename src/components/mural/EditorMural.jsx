import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useMural } from '../../lib/useMural.js'
import { CONTEXTOS } from '../../lib/contextos.js'
import { CAMPO_TEXTO, CORES_FORMA, CORES_NOTA, FORMAS, GRADE, MINIMO, NOVO, TAMANHOS_TEXTO, ZOOM_MAX, ZOOM_MIN, formaPorValor } from './constantes.js'
import ElementoMural from './ElementoMural.jsx'
import { IconeForma, IconeImagem, IconeNota, IconeSelecionar, IconeTexto, MiniForma } from './IconesMural.jsx'
import { SEM_INTERNET_IMAGEM, comprimirImagem, enviarImagem, limparImagensOrfas } from '../../lib/imagensMural.js'

const limitar = (v, a, b) => Math.min(b, Math.max(a, v))
const ehCampo = (el) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
const distancia = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const meio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const DUPLO_TOQUE_MS = 350

const STATUS = {
  salvo: 'Salvo',
  salvando: 'Salvando…',
  offline: 'Sem internet · guardado no aparelho',
  erro: 'Não salvo'
}

export const EVENTO_CRIAR = 'mural:criar'

// Editor de um mural: tela infinita com zoom, notas e textos.
export default function EditorMural({ muralId, aoVoltar, avisar }) {
  const m = useMural(muralId)
  const { mural, itens, itensRef, mudar, iniciarGesto, moverGesto, terminarGesto, desfazer, refazer, salvarVista } = m

  const [vista, setVista] = useState(() => mural?.vista ?? { x: 0, y: 0, zoom: 1 })
  const vistaRef = useRef(vista)
  vistaRef.current = vista
  const vistaPronta = useRef(!!mural)
  useEffect(() => {
    if (mural && !vistaPronta.current) {
      vistaPronta.current = true
      setVista(mural.vista ?? { x: 0, y: 0, zoom: 1 })
    }
  }, [mural])

  const [ferramenta, setFerramenta] = useState('selecionar')
  const [formaAtual, setFormaAtual] = useState('retangulo')
  const [enviandoImagens, setEnviandoImagens] = useState(0)
  const arquivoRef = useRef(null)
  const pontoDoArquivo = useRef(null)
  const [selecao, setSelecaoEstado] = useState([])
  const selecaoRef = useRef(selecao)
  const setSelecao = useCallback((s) => {
    selecaoRef.current = s
    setSelecaoEstado(s)
  }, [])
  const [editando, setEditandoEstado] = useState(null)
  const editandoRef = useRef(null)
  const setEditando = useCallback((id) => {
    editandoRef.current = id
    setEditandoEstado(id)
  }, [])
  const [caixa, setCaixa] = useState(null)
  const [espaco, setEspaco] = useState(false)
  const [puxandoTela, setPuxandoTela] = useState(false)
  const [renomeando, setRenomeando] = useState(false)
  const [barraPos, setBarraPos] = useState(null)
  const [alturaEditor, setAlturaEditor] = useState(560)

  const editorRef = useRef(null)
  const telaRef = useRef(null)
  const barraRef = useRef(null)
  const gestoRef = useRef(null)
  const ponteiros = useRef(new Map())
  const ultimoToque = useRef({ alvo: null, t: 0, x: 0, y: 0 })
  const mouseMundo = useRef(null)

  // ---------- vista (posição e zoom) ----------
  const mudarVista = useCallback(
    (v) => {
      vistaPronta.current = true
      vistaRef.current = v
      setVista(v)
      salvarVista(v)
    },
    [salvarVista]
  )

  const paraMundo = useCallback((cx, cy) => {
    const r = telaRef.current.getBoundingClientRect()
    const v = vistaRef.current
    return { x: (cx - r.left - v.x) / v.zoom, y: (cy - r.top - v.y) / v.zoom }
  }, [])

  const zoomEm = useCallback(
    (cx, cy, zoomNovo) => {
      const r = telaRef.current.getBoundingClientRect()
      const v = vistaRef.current
      const z = limitar(zoomNovo, ZOOM_MIN, ZOOM_MAX)
      const wx = (cx - r.left - v.x) / v.zoom
      const wy = (cy - r.top - v.y) / v.zoom
      mudarVista({ x: cx - r.left - wx * z, y: cy - r.top - wy * z, zoom: z })
    },
    [mudarVista]
  )

  const zoomNoCentro = useCallback(
    (fator) => {
      const r = telaRef.current.getBoundingClientRect()
      zoomEm(r.left + r.width / 2, r.top + r.height / 2, vistaRef.current.zoom * fator)
    },
    [zoomEm]
  )

  const centroDaTela = useCallback(() => {
    const r = telaRef.current.getBoundingClientRect()
    return paraMundo(r.left + r.width / 2, r.top + r.height / 2)
  }, [paraMundo])

  // Tamanho real (o texto solto cresce com o conteúdo)
  const retangulo = useCallback(
    (id) => {
      const i = itensRef.current[id]
      if (!i) return null
      const el = telaRef.current?.querySelector(`[data-item="${id}"]`)
      return { x: i.x, y: i.y, largura: el ? el.offsetWidth : i.largura, altura: el ? el.offsetHeight : i.altura }
    },
    [itensRef]
  )

  const verTudo = useCallback(() => {
    const r = telaRef.current.getBoundingClientRect()
    const ids = Object.keys(itensRef.current)
    if (ids.length === 0) return mudarVista({ x: r.width / 2, y: r.height / 2, zoom: 1 })
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const id of ids) {
      const q = retangulo(id)
      x0 = Math.min(x0, q.x)
      y0 = Math.min(y0, q.y)
      x1 = Math.max(x1, q.x + q.largura)
      y1 = Math.max(y1, q.y + q.altura)
    }
    const z = limitar(Math.min((r.width - 96) / (x1 - x0), (r.height - 96) / (y1 - y0)), ZOOM_MIN, 1.5)
    mudarVista({ x: r.width / 2 - ((x0 + x1) / 2) * z, y: r.height / 2 - ((y0 + y1) / 2) * z, zoom: z })
  }, [itensRef, retangulo, mudarVista])

  // ---------- criar, apagar, duplicar ----------
  const maiorZ = () => Object.values(itensRef.current).reduce((mx, i) => Math.max(mx, i.z), 0)

  const criarItem = useCallback(
    (tipo, wx, wy, dadosExtra = {}, tamanho = null) => {
      const base = NOVO[tipo]
      const dim = tamanho ?? (tipo === 'forma' ? formaPorValor(dadosExtra.forma ?? 'retangulo') : base)
      const id = crypto.randomUUID()
      const item = {
        id,
        mural_id: muralId,
        tipo,
        x: Math.round(wx - dim.largura / 2),
        y: Math.round(wy - dim.altura / 2),
        largura: dim.largura,
        altura: dim.altura,
        z: maiorZ() + 1,
        dados: { ...base.dados, ...dadosExtra }
      }
      mudar((mapa) => ({ ...mapa, [id]: item }))
      setSelecao([id])
      return id
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [muralId, mudar, setSelecao]
  )

  const apagarSelecao = useCallback(() => {
    const ids = selecaoRef.current
    if (ids.length === 0) return
    mudar((mapa) => {
      const novo = { ...mapa }
      for (const id of ids) delete novo[id]
      return novo
    })
    setSelecao([])
    setEditando(null)
  }, [mudar, setSelecao, setEditando])

  const duplicarSelecao = useCallback(() => {
    const ids = selecaoRef.current
    if (ids.length === 0) return
    let z = maiorZ()
    const novos = []
    mudar((mapa) => {
      const novo = { ...mapa }
      for (const id of ids) {
        const i = mapa[id]
        if (!i) continue
        const nid = crypto.randomUUID()
        novo[nid] = { ...i, id: nid, x: i.x + GRADE, y: i.y + GRADE, z: ++z, dados: { ...i.dados } }
        novos.push(nid)
      }
      return novo
    })
    setSelecao(novos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mudar, setSelecao])

  const alterarSelecao = useCallback(
    (fn) => {
      const ids = selecaoRef.current
      if (ids.length === 0) return
      mudar((mapa) => {
        const novo = { ...mapa }
        for (const id of ids) if (novo[id]) novo[id] = fn(novo[id])
        return novo
      })
    },
    [mudar]
  )

  const camada = useCallback(
    (paraFrente) => {
      const todos = Object.values(itensRef.current).map((i) => i.z)
      const alvo = paraFrente ? Math.max(0, ...todos) : Math.min(0, ...todos)
      let passo = 0
      alterarSelecao((i) => ({ ...i, z: paraFrente ? alvo + ++passo : alvo - ++passo }))
    },
    [alterarSelecao, itensRef]
  )

  const aoConfirmarTexto = useCallback(
    (id, texto, alturaMedida) => {
      const atual = itensRef.current[id]
      if (editandoRef.current === id) setEditando(null)
      if (!atual) return
      // Texto solto que ficou vazio some (como no Miro)
      if (atual.tipo === 'texto' && !texto.trim()) {
        mudar((mapa) => {
          const novo = { ...mapa }
          delete novo[id]
          return novo
        })
        setSelecao(selecaoRef.current.filter((s) => s !== id))
        return
      }
      const campo = CAMPO_TEXTO[atual.tipo] ?? 'texto'
      const altura = atual.tipo === 'texto' ? Math.max(MINIMO.texto.altura, Math.round(alturaMedida)) : atual.altura
      if (texto === (atual.dados[campo] ?? '') && altura === atual.altura) return
      mudar((mapa) => (mapa[id] ? { ...mapa, [id]: { ...mapa[id], altura, dados: { ...mapa[id].dados, [campo]: texto } } } : mapa))
    },
    [itensRef, mudar, setEditando, setSelecao]
  )

  // ---------- imagens ----------
  const adicionarImagens = useCallback(
    async (arquivos, ponto) => {
      const imagens = [...arquivos].filter((a) => a.type.startsWith('image/'))
      if (imagens.length === 0) return
      if (!navigator.onLine) {
        avisar(SEM_INTERNET_IMAGEM, 'erro')
        return
      }
      const p = ponto ?? centroDaTela()
      setEnviandoImagens((n) => n + imagens.length)
      let deslocamento = 0
      for (const arquivo of imagens) {
        try {
          const { blob, largura, altura } = await comprimirImagem(arquivo)
          const caminho = await enviarImagem(muralId, blob)
          const proporcao = altura / largura
          // Começa com no máximo 480 de largura e nunca maior que 70% da área visível (celular)
          const visivel = (telaRef.current.clientWidth * 0.7) / vistaRef.current.zoom
          const larguraNaTela = Math.round(Math.max(MINIMO.imagem.largura, Math.min(480, largura, visivel)))
          criarItem('imagem', p.x + deslocamento, p.y + deslocamento, { caminho, proporcao, legenda: '' }, { largura: larguraNaTela, altura: Math.round(larguraNaTela * proporcao) })
          deslocamento += GRADE
        } catch (e) {
          avisar(e.message, 'erro')
        } finally {
          setEnviandoImagens((n) => n - 1)
        }
      }
    },
    [muralId, avisar, criarItem, centroDaTela]
  )

  function escolherArquivos(ponto = null) {
    pontoDoArquivo.current = ponto
    arquivoRef.current?.click()
  }

  // Limpa imagens que ficaram sem uso (apagadas, desfeitas) depois que o mural carrega
  useEffect(() => {
    if (m.carregando) return
    const t = setTimeout(() => {
      const emUso = new Set(Object.values(itensRef.current).filter((i) => i.tipo === 'imagem' && i.dados.caminho).map((i) => i.dados.caminho))
      limparImagensOrfas(muralId, emUso).catch(() => {})
    }, 4000)
    return () => clearTimeout(t)
  }, [m.carregando, muralId, itensRef])

  // ---------- mouse e toque ----------
  function aoPressionar(e) {
    if (e.target.closest('[data-controle]')) return
    if (ehCampo(e.target)) return
    // Sem isso o navegador tira o foco do texto que acabou de abrir para edição
    e.preventDefault()
    const tela = telaRef.current
    // Mouse (ou o primeiro dedo) sempre começa do zero: um ponteiro "preso" de antes
    // faria o arraste virar pinça de zoom
    if (e.pointerType === 'mouse' || e.isPrimary) {
      if (gestoRef.current && (gestoRef.current.tipo === 'mover' || gestoRef.current.tipo === 'redim')) terminarGesto()
      ponteiros.current.clear()
      gestoRef.current = null
    }
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    try {
      tela.setPointerCapture(e.pointerId)
    } catch {
      // ponteiro já solto
    }

    // Dois dedos: zoom de pinça
    if (ponteiros.current.size === 2) {
      const g = gestoRef.current
      if (g && (g.tipo === 'mover' || g.tipo === 'redim')) terminarGesto()
      const [a, b] = [...ponteiros.current.values()]
      const c = meio(a, b)
      gestoRef.current = { tipo: 'pinca', dist0: distancia(a, b), zoom0: vistaRef.current.zoom, mundo0: paraMundo(c.x, c.y) }
      setCaixa(null)
      return
    }
    if (ponteiros.current.size > 2) return
    if (editandoRef.current && !e.target.closest(`[data-item="${editandoRef.current}"]`)) {
      document.activeElement?.blur?.()
    }

    const v = vistaRef.current
    if (e.button === 1 || (espaco && e.button === 0)) {
      e.preventDefault()
      gestoRef.current = { tipo: 'pan', x0: e.clientX, y0: e.clientY, v0: v, moveu: false }
      return
    }
    if (e.button !== 0) return

    const alca = e.target.closest('[data-alca]')
    if (alca) {
      const id = alca.dataset.item
      const q = retangulo(id)
      iniciarGesto()
      const it = itensRef.current[id]
      gestoRef.current = { tipo: 'redim', id, canto: alca.dataset.alca, ini: q, iniFoto: { y: it.y, altura: it.altura }, x0: e.clientX, y0: e.clientY }
      return
    }

    const el = e.target.closest('[data-item]')
    if (el) {
      const id = el.dataset.item
      if (editandoRef.current === id) return
      let sel = selecaoRef.current
      if (e.shiftKey) {
        sel = sel.includes(id) ? sel.filter((s) => s !== id) : [...sel, id]
        setSelecao(sel)
        if (!sel.includes(id)) return
      } else if (!sel.includes(id)) {
        sel = [id]
        setSelecao(sel)
      }
      const mapa = itensRef.current
      iniciarGesto()
      gestoRef.current = {
        tipo: 'mover',
        ids: sel.filter((s) => mapa[s]),
        ini: Object.fromEntries(sel.filter((s) => mapa[s]).map((s) => [s, { x: mapa[s].x, y: mapa[s].y }])),
        x0: e.clientX,
        y0: e.clientY,
        moveu: false,
        alvo: id,
        shift: e.shiftKey
      }
      return
    }

    // Fundo da tela
    if (ferramenta === 'nota' || ferramenta === 'texto' || ferramenta === 'forma') {
      const p = paraMundo(e.clientX, e.clientY)
      const id = criarItem(ferramenta, p.x, p.y, ferramenta === 'forma' ? { forma: formaAtual } : {})
      setEditando(id)
      setFerramenta('selecionar')
      gestoRef.current = null
      return
    }
    if (e.shiftKey && e.pointerType !== 'touch') {
      gestoRef.current = { tipo: 'caixa', x0: e.clientX, y0: e.clientY, base: selecaoRef.current }
      setCaixa({ x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY })
      return
    }
    gestoRef.current = { tipo: 'pan', x0: e.clientX, y0: e.clientY, v0: v, moveu: false, fundo: true }
  }

  function aoMover(e) {
    if (telaRef.current) mouseMundo.current = paraMundo(e.clientX, e.clientY)
    if (!ponteiros.current.has(e.pointerId)) return
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gestoRef.current
    if (!g) return
    const v = vistaRef.current
    if (g.tipo === 'pinca') {
      const [a, b] = [...ponteiros.current.values()]
      if (!b) return
      const c = meio(a, b)
      const r = telaRef.current.getBoundingClientRect()
      const z = limitar((g.zoom0 * distancia(a, b)) / g.dist0, ZOOM_MIN, ZOOM_MAX)
      mudarVista({ x: c.x - r.left - g.mundo0.x * z, y: c.y - r.top - g.mundo0.y * z, zoom: z })
      return
    }
    const dxTela = e.clientX - g.x0
    const dyTela = e.clientY - g.y0
    if (g.tipo === 'pan') {
      if (!g.moveu && Math.hypot(dxTela, dyTela) < 4) return
      g.moveu = true
      setPuxandoTela(true)
      mudarVista({ ...g.v0, x: g.v0.x + dxTela, y: g.v0.y + dyTela })
    } else if (g.tipo === 'mover') {
      if (!g.moveu && Math.hypot(dxTela, dyTela) < 4) return
      g.moveu = true
      const dx = dxTela / v.zoom
      const dy = dyTela / v.zoom
      moverGesto((mapa) => {
        const novo = { ...mapa }
        for (const id of g.ids) if (novo[id]) novo[id] = { ...novo[id], x: Math.round(g.ini[id].x + dx), y: Math.round(g.ini[id].y + dy) }
        return novo
      })
    } else if (g.tipo === 'redim') {
      const dx = dxTela / v.zoom
      const dy = dyTela / v.zoom
      const tipo = itensRef.current[g.id]?.tipo
      const i0 = tipo === 'imagem' ? { ...g.ini, altura: g.iniFoto.altura } : g.ini
      const min = MINIMO[tipo] ?? MINIMO.nota
      let { x, y, largura, altura } = i0
      if (g.canto.includes('e')) largura = Math.max(min.largura, i0.largura + dx)
      if (g.canto.includes('w')) {
        largura = Math.max(min.largura, i0.largura - dx)
        x = i0.x + i0.largura - largura
      }
      if (g.canto.includes('s')) altura = Math.max(min.altura, i0.altura + dy)
      if (g.canto.includes('n')) {
        altura = Math.max(min.altura, i0.altura - dy)
        y = i0.y + i0.altura - altura
      }
      if (tipo === 'texto') {
        altura = i0.altura
        y = i0.y
      }
      if (tipo === 'imagem') {
        // mantém a proporção da foto: manda a largura
        const proporcao = itensRef.current[g.id].dados.proporcao || i0.altura / i0.largura
        altura = Math.round(largura * proporcao)
        y = g.canto.includes('n') ? g.iniFoto.y + g.iniFoto.altura - altura : g.iniFoto.y
      }
      moverGesto((mapa) =>
        mapa[g.id] ? { ...mapa, [g.id]: { ...mapa[g.id], x: Math.round(x), y: Math.round(y), largura: Math.round(largura), altura: Math.round(altura) } } : mapa
      )
    } else if (g.tipo === 'caixa') {
      setCaixa({ x0: g.x0, y0: g.y0, x1: e.clientX, y1: e.clientY })
    }
  }

  function aoSoltar(e, cancelado = false) {
    if (!ponteiros.current.has(e.pointerId)) return
    ponteiros.current.delete(e.pointerId)
    const g = gestoRef.current
    // Sobrou um dedo depois da pinça: continua arrastando a tela
    if (g?.tipo === 'pinca') {
      if (ponteiros.current.size === 1) {
        const [p] = [...ponteiros.current.values()]
        gestoRef.current = { tipo: 'pan', x0: p.x, y0: p.y, v0: vistaRef.current, moveu: true }
      } else gestoRef.current = null
      return
    }
    if (ponteiros.current.size > 0) return
    gestoRef.current = null
    setPuxandoTela(false)
    if (!g) return
    const agora = Date.now()
    const u = ultimoToque.current

    if (g.tipo === 'mover') {
      terminarGesto()
      if (!g.moveu && !cancelado) {
        if (u.alvo === g.alvo && agora - u.t < DUPLO_TOQUE_MS && !g.shift) {
          setSelecao([g.alvo])
          setEditando(g.alvo)
          ultimoToque.current = { alvo: null, t: 0 }
        } else {
          ultimoToque.current = { alvo: g.alvo, t: agora }
          if (!g.shift && g.ids.length > 1) setSelecao([g.alvo])
        }
      }
    } else if (g.tipo === 'redim') {
      terminarGesto()
    } else if (g.tipo === 'caixa') {
      setCaixa(null)
      const a = paraMundo(Math.min(g.x0, e.clientX), Math.min(g.y0, e.clientY))
      const b = paraMundo(Math.max(g.x0, e.clientX), Math.max(g.y0, e.clientY))
      const dentro = Object.keys(itensRef.current).filter((id) => {
        const q = retangulo(id)
        return q.x < b.x && q.x + q.largura > a.x && q.y < b.y && q.y + q.altura > a.y
      })
      setSelecao([...new Set([...g.base, ...dentro])])
    } else if (g.tipo === 'pan' && g.fundo && !g.moveu && !cancelado) {
      setSelecao([])
      // Dois toques no fundo: nota nova ali
      if (u.alvo === 'fundo' && agora - u.t < DUPLO_TOQUE_MS && Math.hypot(e.clientX - u.x, e.clientY - u.y) < 24) {
        const p = paraMundo(e.clientX, e.clientY)
        const id = criarItem('nota', p.x, p.y)
        setEditando(id)
        ultimoToque.current = { alvo: null, t: 0 }
      } else {
        ultimoToque.current = { alvo: 'fundo', t: agora, x: e.clientX, y: e.clientY }
      }
    }
  }

  // Roda do mouse: anda pela tela; com Ctrl (ou pinça no touchpad), zoom no ponto do mouse
  useEffect(() => {
    const tela = telaRef.current
    if (!tela) return
    const aoRolar = (e) => {
      if (ehCampo(e.target) && !e.ctrlKey) return
      e.preventDefault()
      const escala = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
      if (e.ctrlKey || e.metaKey) {
        zoomEm(e.clientX, e.clientY, vistaRef.current.zoom * Math.exp(-e.deltaY * escala * 0.0025))
      } else {
        let dx = e.deltaX * escala
        let dy = e.deltaY * escala
        if (e.shiftKey && !dx) {
          dx = dy
          dy = 0
        }
        const v = vistaRef.current
        mudarVista({ ...v, x: v.x - dx, y: v.y - dy })
      }
    }
    tela.addEventListener('wheel', aoRolar, { passive: false })
    return () => tela.removeEventListener('wheel', aoRolar)
  }, [zoomEm, mudarVista])

  // ---------- teclado e colar ----------
  useEffect(() => {
    function aoTeclar(e) {
      if (ehCampo(document.activeElement) || ehCampo(e.target)) return
      if (document.querySelector('dialog[open]')) return
      const ctrl = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      if (e.key === ' ') {
        e.preventDefault()
        if (!e.repeat) setEspaco(true)
        return
      }
      if (ctrl && k === 'z') {
        e.preventDefault()
        if (e.shiftKey) refazer()
        else desfazer()
        return
      }
      if (ctrl && k === 'y') return e.preventDefault(), refazer()
      if (ctrl && k === 'd') return e.preventDefault(), duplicarSelecao()
      if (ctrl && k === 'a') return e.preventDefault(), setSelecao(Object.keys(itensRef.current))
      if (ctrl && k === '0') return e.preventDefault(), verTudo()
      if (ctrl && (k === '=' || k === '+')) return e.preventDefault(), zoomNoCentro(1.25)
      if (ctrl && k === '-') return e.preventDefault(), zoomNoCentro(0.8)
      if (ctrl || e.altKey) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selecaoRef.current.length) {
          e.preventDefault()
          apagarSelecao()
        }
      } else if (e.key === 'Escape') {
        setSelecao([])
        setFerramenta('selecionar')
      } else if (k === 'n') setFerramenta('nota')
      else if (k === 't') setFerramenta('texto')
      else if (k === 'r') setFerramenta('forma')
      else if (k === 'v') setFerramenta('selecionar')
      else if (e.key === 'Enter' && selecaoRef.current.length === 1) {
        e.preventDefault()
        setEditando(selecaoRef.current[0])
      } else if (e.key.startsWith('Arrow') && selecaoRef.current.length) {
        e.preventDefault()
        const passo = e.shiftKey ? 10 : 1
        const dx = e.key === 'ArrowLeft' ? -passo : e.key === 'ArrowRight' ? passo : 0
        const dy = e.key === 'ArrowUp' ? -passo : e.key === 'ArrowDown' ? passo : 0
        alterarSelecao((i) => ({ ...i, x: i.x + dx, y: i.y + dy }))
      }
    }
    function aoSoltarTecla(e) {
      if (e.key === ' ') setEspaco(false)
    }
    function aoColar(e) {
      if (ehCampo(e.target) || ehCampo(document.activeElement)) return
      const dados = e.clipboardData
      if (!dados) return
      const arquivos = [...dados.items].filter((i) => i.kind === 'file' && i.type.startsWith('image/')).map((i) => i.getAsFile()).filter(Boolean)
      const texto = dados.getData('text/plain')
      if (arquivos.length) {
        e.preventDefault()
        adicionarImagens(arquivos, mouseMundo.current ?? centroDaTela())
        return
      }
      if (!texto.trim()) return
      e.preventDefault()
      const p = mouseMundo.current ?? centroDaTela()
      criarItem('nota', p.x, p.y, { texto: texto.trim().slice(0, 2000) })
    }
    function aoCriarPorFora(e) {
      if (e.detail === 'foto') return escolherArquivos()
      const p = centroDaTela()
      const tipo = ['texto', 'forma'].includes(e.detail) ? e.detail : 'nota'
      const id = criarItem(tipo, p.x, p.y, tipo === 'forma' ? { forma: 'retangulo' } : {})
      setEditando(id)
    }
    window.addEventListener('keydown', aoTeclar)
    window.addEventListener('keyup', aoSoltarTecla)
    window.addEventListener('paste', aoColar)
    window.addEventListener(EVENTO_CRIAR, aoCriarPorFora)
    return () => {
      window.removeEventListener('keydown', aoTeclar)
      window.removeEventListener('keyup', aoSoltarTecla)
      window.removeEventListener('paste', aoColar)
      window.removeEventListener(EVENTO_CRIAR, aoCriarPorFora)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desfazer, refazer, duplicarSelecao, apagarSelecao, alterarSelecao, verTudo, zoomNoCentro, criarItem, centroDaTela, setSelecao, setEditando, itensRef, avisar, adicionarImagens])

  // ---------- altura do editor (ocupa o resto da tela) ----------
  useLayoutEffect(() => {
    function medir() {
      if (!editorRef.current) return
      const topo = editorRef.current.getBoundingClientRect().top + window.scrollY
      const celular = window.matchMedia('(max-width: 860px)').matches
      setAlturaEditor(Math.max(360, window.innerHeight - topo - (celular ? 96 : 24)))
    }
    medir()
    window.addEventListener('resize', medir)
    return () => window.removeEventListener('resize', medir)
  }, [])

  // ---------- barra rápida em cima da seleção ----------
  useLayoutEffect(() => {
    if (selecao.length === 0 || editando || puxandoTela || !telaRef.current) {
      setBarraPos(null)
      return
    }
    const r = telaRef.current.getBoundingClientRect()
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const id of selecao) {
      const el = telaRef.current.querySelector(`[data-item="${id}"]`)
      if (!el) continue
      const q = el.getBoundingClientRect()
      x0 = Math.min(x0, q.left)
      y0 = Math.min(y0, q.top)
      x1 = Math.max(x1, q.right)
      y1 = Math.max(y1, q.bottom)
    }
    if (x0 === Infinity) return setBarraPos(null)
    const centro = (x0 + x1) / 2 - r.left
    const acima = y0 - r.top - 56
    setBarraPos({ centro, topo: acima >= 8 ? acima : Math.min(y1 - r.top + 16, r.height - 56) })
  }, [selecao, itens, vista, editando, puxandoTela, alturaEditor])

  // Mantém a barra rápida inteira dentro da tela e longe da barra de ferramentas
  useLayoutEffect(() => {
    const barra = barraRef.current
    if (!barra || !barraPos || !telaRef.current) return
    const largura = barra.offsetWidth
    const telaLargura = telaRef.current.clientWidth
    const esquerdaMin = (telaRef.current.querySelector('.ferramentas-mural')?.offsetWidth ?? 0) + 20
    const centro = Math.min(Math.max(barraPos.centro, esquerdaMin + largura / 2), telaLargura - 8 - largura / 2)
    barra.style.left = `${Math.max(centro, largura / 2 + 4)}px`
  }, [barraPos, selecao])

  // ---------- desenho ----------
  const ordenados = useMemo(() => Object.values(itens).sort((a, b) => a.z - b.z), [itens])
  const selecionados = useMemo(() => selecao.map((id) => itens[id]).filter(Boolean), [selecao, itens])
  const todosNotas = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'nota')
  const todosTextos = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'texto')
  const todasFormas = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'forma')
  const todasImagens = selecionados.length > 0 && selecionados.every((i) => i.tipo === 'imagem')
  const unico = selecao.length === 1
  const conjuntoSelecao = useMemo(() => new Set(selecao), [selecao])
  const statusTexto = m.status.tipo === 'erro' ? `${STATUS.erro}: ${m.status.mensagem}` : STATUS[m.status.tipo]

  async function salvarNome(e) {
    e.preventDefault()
    const titulo = new FormData(e.target).get('titulo')?.toString().trim()
    setRenomeando(false)
    if (!titulo || titulo === mural?.titulo) return
    try {
      await m.alterarMural({ titulo })
    } catch (erro) {
      avisar(erro.message, 'erro')
    }
  }

  const cursor = espaco || puxandoTela ? (puxandoTela ? 'grabbing' : 'grab') : ferramenta !== 'selecionar' ? 'crosshair' : 'default'

  return (
    <div className="mural-editor" ref={editorRef} style={{ height: alturaEditor }}>
      <div className="mural-barra">
        <button type="button" className="mural-voltar" onClick={aoVoltar} aria-label="Voltar para a lista de murais">
          ‹ <span className="so-pc-inline">Murais</span>
        </button>
        {renomeando ? (
          <form onSubmit={salvarNome} className="mural-renomear">
            <input name="titulo" defaultValue={mural?.titulo ?? ''} maxLength={120} autoFocus onBlur={(e) => e.target.form.requestSubmit()} aria-label="Nome do mural" />
          </form>
        ) : (
          <button type="button" className="mural-nome" title="Renomear" onClick={() => setRenomeando(true)}>
            {mural?.titulo ?? 'Carregando…'}
          </button>
        )}
        {mural && (
          <select
            className="mural-contexto"
            aria-label="Contexto do mural"
            value={mural.contexto ?? ''}
            onChange={async (e) => {
              try {
                await m.alterarMural({ contexto: e.target.value || null })
              } catch (erro) {
                avisar(erro.message, 'erro')
              }
            }}
          >
            <option value="">SEM CONTEXTO</option>
            {CONTEXTOS.map((c) => (
              <option key={c} value={c}>
                {c.toUpperCase()}
              </option>
            ))}
          </select>
        )}
        <span className={`mural-salvo mural-salvo-${m.status.tipo}`} role="status" title={statusTexto}>
          {statusTexto}
        </span>
      </div>

      <div
        ref={telaRef}
        className={`tela-mural ${espaco ? 'tela-espaco' : ''}`}
        style={{
          cursor,
          backgroundSize: `${GRADE * vista.zoom}px ${GRADE * vista.zoom}px`,
          backgroundPosition: `${vista.x}px ${vista.y}px`,
          backgroundImage: vista.zoom < 0.35 ? 'none' : undefined
        }}
        onPointerDown={aoPressionar}
        onPointerMove={aoMover}
        onPointerUp={(e) => aoSoltar(e)}
        onPointerCancel={(e) => aoSoltar(e, true)}
        onLostPointerCapture={(e) => aoSoltar(e, true)}
        onContextMenu={(e) => e.target.closest('textarea') || e.preventDefault()}
        onDragOver={(e) => {
          if ([...e.dataTransfer.types].includes('Files')) {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'copy'
          }
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files?.length) return
          e.preventDefault()
          adicionarImagens(e.dataTransfer.files, paraMundo(e.clientX, e.clientY))
        }}
        aria-label="Mural"
      >
        <div className="mundo-mural" style={{ transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.zoom})`, '--inv': 1 / vista.zoom }}>
          {ordenados.map((item) => (
            <ElementoMural
              key={item.id}
              item={item}
              selecionado={conjuntoSelecao.has(item.id)}
              comAlcas={unico && conjuntoSelecao.has(item.id)}
              editando={editando === item.id}
              aoConfirmarTexto={aoConfirmarTexto}
            />
          ))}
        </div>

        {!m.carregando && ordenados.length === 0 && (
          <p className="mural-vazio">
            Mural vazio. Aperte <b>N</b> e clique para criar uma nota, toque duas vezes na tela ou cole uma imagem (<b>Ctrl+V</b>).
          </p>
        )}

        {caixa && (
          <div
            className="caixa-selecao"
            style={{
              left: Math.min(caixa.x0, caixa.x1) - telaRef.current.getBoundingClientRect().left,
              top: Math.min(caixa.y0, caixa.y1) - telaRef.current.getBoundingClientRect().top,
              width: Math.abs(caixa.x1 - caixa.x0),
              height: Math.abs(caixa.y1 - caixa.y0)
            }}
          />
        )}

        {barraPos && (
          <div ref={barraRef} className="barra-rapida" data-controle style={{ left: barraPos.centro, top: barraPos.topo }} role="toolbar" aria-label="Opções da seleção">
            {todosNotas &&
              CORES_NOTA.map((c) => (
                <button
                  key={c.valor}
                  type="button"
                  className={`cor ${selecionados.every((i) => i.dados.cor === c.valor) ? 'cor-atual' : ''}`}
                  style={{ background: c.fundo }}
                  title={c.nome}
                  aria-label={`Cor ${c.nome}`}
                  onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, cor: c.valor } }))}
                />
              ))}
            {todosTextos &&
              TAMANHOS_TEXTO.map((t) => (
                <button
                  key={t.valor}
                  type="button"
                  className={`tamanho ${selecionados.every((i) => (i.dados.tamanho ?? 'm') === t.valor) ? 'tamanho-atual' : ''}`}
                  title={t.rotulo}
                  aria-label={`Tamanho ${t.rotulo}`}
                  onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, tamanho: t.valor } }))}
                >
                  {t.nome}
                </button>
              ))}
            {todasFormas &&
              CORES_FORMA.map((c) => (
                <button
                  key={c.valor}
                  type="button"
                  className={`cor cor-borda ${selecionados.every((i) => (i.dados.cor ?? 'ouro') === c.valor) ? 'cor-atual' : ''}`}
                  style={{ '--cor-forma': c.cor }}
                  title={c.nome}
                  aria-label={`Cor ${c.nome}`}
                  onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, cor: c.valor } }))}
                />
              ))}
            {todasFormas && <span className="sep" />}
            {todasFormas &&
              FORMAS.map((f) => (
                <button
                  key={f.valor}
                  type="button"
                  className={`tamanho ${selecionados.every((i) => i.dados.forma === f.valor) ? 'tamanho-atual' : ''}`}
                  title={f.nome}
                  aria-label={`Forma ${f.nome}`}
                  onClick={() => alterarSelecao((i) => ({ ...i, dados: { ...i.dados, forma: f.valor } }))}
                >
                  <MiniForma forma={f.valor} />
                </button>
              ))}
            {todasFormas && (
              <button
                type="button"
                className={selecionados.every((i) => i.dados.preenchida) ? 'tamanho-atual' : ''}
                title="Fundo colorido"
                aria-pressed={selecionados.every((i) => i.dados.preenchida)}
                onClick={() => {
                  const todas = selecionados.every((i) => i.dados.preenchida)
                  alterarSelecao((i) => ({ ...i, dados: { ...i.dados, preenchida: !todas } }))
                }}
              >
                Fundo
              </button>
            )}
            {(todosNotas || todosTextos || todasFormas) && <span className="sep" />}
            {unico && (
              <button type="button" onClick={() => setEditando(selecao[0])} title={todasImagens ? 'Escrever legenda' : 'Editar texto (Enter)'}>
                {todasImagens ? 'Legenda' : 'Editar'}
              </button>
            )}
            <button type="button" onClick={() => camada(true)} title="Trazer para frente">
              Frente
            </button>
            <button type="button" onClick={() => camada(false)} title="Enviar para trás">
              Trás
            </button>
            <button type="button" onClick={duplicarSelecao} title="Duplicar (Ctrl+D)">
              Duplicar
            </button>
            <button type="button" onClick={apagarSelecao} title="Apagar (Delete)" aria-label="Apagar">
              ✕
            </button>
          </div>
        )}

        <div className="ferramentas-mural" data-controle role="toolbar" aria-label="Ferramentas">
          {[
            ['selecionar', 'Selecionar e mover (V)', IconeSelecionar, 'V'],
            ['nota', 'Nota (N)', IconeNota, 'N'],
            ['texto', 'Texto (T)', IconeTexto, 'T'],
            ['forma', 'Forma de fluxograma (R)', IconeForma, 'R']
          ].map(([valor, titulo, Icone, tecla]) => (
            <button
              key={valor}
              type="button"
              className={`ferramenta ${ferramenta === valor ? 'ferramenta-ativa' : ''}`}
              title={titulo}
              aria-label={titulo}
              aria-pressed={ferramenta === valor}
              onClick={() => setFerramenta(valor)}
            >
              <Icone />
              <span className="tecla">{tecla}</span>
            </button>
          ))}
          <button type="button" className="ferramenta" title="Imagem (ou cole com Ctrl+V)" aria-label="Enviar imagem" onClick={() => escolherArquivos()}>
            <IconeImagem />
          </button>
          <div className="ferramenta-sep" />
          <button type="button" className="ferramenta" title="Desfazer (Ctrl+Z)" aria-label="Desfazer" disabled={!m.podeDesfazer} onClick={desfazer}>
            ↶
          </button>
          <button type="button" className="ferramenta" title="Refazer (Ctrl+Y)" aria-label="Refazer" disabled={!m.podeRefazer} onClick={refazer}>
            ↷
          </button>
        </div>

        {ferramenta === 'forma' && (
          <div className="formas-mural" data-controle role="toolbar" aria-label="Tipo de forma">
            {FORMAS.map((f) => (
              <button
                key={f.valor}
                type="button"
                className={`ferramenta ${formaAtual === f.valor ? 'ferramenta-ativa' : ''}`}
                title={f.nome}
                aria-label={f.nome}
                aria-pressed={formaAtual === f.valor}
                onClick={() => setFormaAtual(f.valor)}
              >
                <MiniForma forma={f.valor} tamanho={22} />
              </button>
            ))}
          </div>
        )}

        {enviandoImagens > 0 && <div className="mural-enviando" role="status">Enviando {enviandoImagens === 1 ? 'imagem' : `${enviandoImagens} imagens`}…</div>}

        <input
          ref={arquivoRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          data-controle
          aria-label="Escolher imagem"
          onChange={(e) => {
            const arquivos = [...e.target.files]
            e.target.value = ''
            adicionarImagens(arquivos, pontoDoArquivo.current)
          }}
        />

        <div className="zoom-mural" data-controle>
          <button type="button" aria-label="Diminuir zoom" onClick={() => zoomNoCentro(0.8)}>
            −
          </button>
          <span aria-live="polite">{Math.round(vista.zoom * 100)}%</span>
          <button type="button" aria-label="Aumentar zoom" onClick={() => zoomNoCentro(1.25)}>
            +
          </button>
          <button type="button" className="ver-tudo" onClick={verTudo} title="Ver tudo (Ctrl+0)">
            Ver tudo
          </button>
        </div>
      </div>
    </div>
  )
}
