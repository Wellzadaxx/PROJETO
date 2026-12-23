import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { agruparReferencias, corDoRamo, dominio, filtrarReferencias, lerLink, normalizarLink, ordenarRamos } from '../lib/contratos.js'
import { comprimirImagem, enviarImagem, linkDaImagem } from '../lib/imagensMural.js'
import { supabase } from '../lib/supabase.js'

// Tira do armazenamento imagens que não ficaram em nenhuma referência
const removerImagens = (caminhos) => caminhos.length && navigator.onLine && supabase.storage.from('mural').remove(caminhos).catch(() => {})
import { SelectPixel } from './SelectPixel.jsx'

// O que o celular mandou pelo "Compartilhar" fica guardado aqui até a aba Referências abrir
export const CHAVE_COMPARTILHADO = 'dm-compartilhado'
const MAX_IMAGENS = 12

// Imagem guardada no armazenamento (pasta privada): pega um link assinado
export function ImagemGuardada({ caminho, alt = '', className }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    let vivo = true
    linkDaImagem(caminho).then((u) => vivo && setSrc(u))
    return () => {
      vivo = false
    }
  }, [caminho])
  return src ? <img src={src} alt={alt} className={className} loading="lazy" /> : <span className={`${className ?? ''} imagem-carregando`} aria-hidden="true" />
}

// Capa da referência: imagem do site (og:image) ou o primeiro print enviado
function Capa({ refe }) {
  const [falhou, setFalhou] = useState(false)
  if (refe.imagens?.length) return <ImagemGuardada caminho={refe.imagens[0]} alt="" className="referencia-capa" />
  if (refe.imagem_url && !falhou) return <img src={refe.imagem_url} alt="" className="referencia-capa" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} />
  return (
    <span className="referencia-capa referencia-capa-vazia" aria-hidden="true">
      {(refe.site || dominio(refe.url) || '?').slice(0, 1).toUpperCase()}
    </span>
  )
}

export function CartaoReferencia({ refe, ramo, empresa, aoEditar }) {
  return (
    <li className="referencia-cartao" style={{ '--cor-ramo': ramo ? corDoRamo(ramo.cor) : 'var(--borda-forte)' }}>
      <button type="button" className="referencia-abrir" onClick={() => aoEditar(refe)} aria-label={`Editar referência ${refe.titulo || refe.site || refe.url}`}>
        <Capa refe={refe} />
      </button>
      <div className="referencia-corpo">
        <span className="referencia-titulo">{refe.titulo || refe.site || dominio(refe.url) || 'Imagens'}</span>
        <span className="texto-fraco referencia-meta">
          {[refe.site || dominio(refe.url), empresa?.nome].filter(Boolean).join(' · ')}
          {refe.imagens?.length ? ` · ${refe.imagens.length} ${refe.imagens.length === 1 ? 'imagem' : 'imagens'}` : ''}
        </span>
        {refe.notas && <span className="referencia-notas">{refe.notas}</span>}
        <span className="referencia-acoes">
          {refe.url && (
            <a className="botao botao-contorno botao-pequeno" href={refe.url} target="_blank" rel="noreferrer">
              Abrir site
            </a>
          )}
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => aoEditar(refe)}>
            Editar
          </button>
        </span>
      </div>
    </li>
  )
}

// ---------- Aba Referências ----------
export default function Referencias({ referencias, ramos, empresas, aoNova, aoEditar }) {
  const [busca, setBusca] = useState('')
  const buscaAdiada = useDeferredValue(busca)
  const [ramo, setRamo] = useState('')
  const visiveis = useMemo(() => filtrarReferencias(referencias, { busca: buscaAdiada, ramo }), [referencias, buscaAdiada, ramo])
  const grupos = useMemo(() => agruparReferencias(visiveis, ramos), [visiveis, ramos])
  const empresaDe = (id) => empresas.find((e) => e.id === id)
  const contar = (id) => referencias.filter((r) => (id === 'sem' ? !r.ramo_id : r.ramo_id === id)).length

  return (
    <div className="referencias">
      <div className="contratos-barra">
        <input type="search" className="campo-busca contratos-busca" placeholder="Buscar referência…" aria-label="Buscar referência" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <div className="contratos-botoes">
          <button type="button" className="botao botao-ouro" onClick={() => aoNova({ ramo_id: ramo && ramo !== 'sem' ? ramo : null })}>
            + Nova referência
          </button>
        </div>
      </div>
      <div className="filtro-linha" role="group" aria-label="Filtrar por ramo">
        <button type="button" className={`filtro ${ramo === '' ? 'filtro-ativo' : ''}`} aria-pressed={ramo === ''} onClick={() => setRamo('')}>
          Todas · {referencias.length}
        </button>
        {ordenarRamos(ramos).map((r) => (
          <button key={r.id} type="button" className={`filtro ${ramo === r.id ? 'filtro-ativo' : ''}`} aria-pressed={ramo === r.id} onClick={() => setRamo(ramo === r.id ? '' : r.id)}>
            {r.nome} · {contar(r.id)}
          </button>
        ))}
        {contar('sem') > 0 && (
          <button type="button" className={`filtro ${ramo === 'sem' ? 'filtro-ativo' : ''}`} aria-pressed={ramo === 'sem'} onClick={() => setRamo(ramo === 'sem' ? '' : 'sem')}>
            Sem ramo · {contar('sem')}
          </button>
        )}
      </div>

      {!referencias.length ? (
        <section className="painel contratos-vazio">
          <h2 className="painel-titulo">GUARDE SITES QUE TE INSPIRAM</h2>
          <p>Cole o link de um site bonito do ramo e o app busca o título e a imagem sozinho. Também dá para subir prints. No celular, use o Compartilhar do navegador e escolha o Diário de Missões.</p>
          <button type="button" className="botao botao-ouro" onClick={() => aoNova({})}>
            + Nova referência
          </button>
        </section>
      ) : grupos.length ? (
        grupos.map(({ ramo: r, itens }) => (
          <section key={r?.id ?? 'sem'} className="referencias-grupo" aria-label={r?.nome ?? 'Sem ramo'}>
            <h2 className="painel-titulo contratos-ramo-titulo" style={{ '--cor-ramo': r ? corDoRamo(r.cor) : 'var(--borda-forte)' }}>
              <span className="ramo-marca" aria-hidden="true" />
              {r?.nome ?? 'Sem ramo'} <span className="texto-fraco">· {itens.length}</span>
            </h2>
            <ul className="referencias-grade">
              {itens.map((x) => (
                <CartaoReferencia key={x.id} refe={x} ramo={r} empresa={empresaDe(x.empresa_id)} aoEditar={aoEditar} />
              ))}
            </ul>
          </section>
        ))
      ) : (
        <p className="texto-suave">Nenhuma referência encontrada com esse filtro.</p>
      )}
    </div>
  )
}

// ---------- Nova / editar referência ----------
export function DialogoReferencia({ inicial, ramos, empresas, acoes, tentar, avisar, aoFechar }) {
  const dialogo = useRef(null)
  const editando = !!inicial.id
  const [f, setF] = useState(() => ({
    url: inicial.url ?? '',
    titulo: inicial.titulo ?? '',
    descricao: inicial.descricao ?? '',
    imagem_url: inicial.imagem_url ?? '',
    site: inicial.site ?? '',
    notas: inicial.notas ?? '',
    ramo_id: inicial.ramo_id ?? (inicial.empresa_id ? empresas.find((e) => e.id === inicial.empresa_id)?.ramo_id ?? '' : ''),
    empresa_id: inicial.empresa_id ?? '',
    imagens: inicial.imagens ?? []
  }))
  const [lendo, setLendo] = useState(false)
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(0)
  const [salvando, setSalvando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const lido = useRef(editando ? normalizarLink(inicial.url) : null)
  const enviadas = useRef([]) // imagens enviadas nesta janela (saem se ela fechar sem salvar)
  const salvou = useRef(false)
  const fechar = () => {
    if (!salvou.current) removerImagens(enviadas.current)
    aoFechar()
  }
  const mudar = (campo) => (e) => setF((x) => ({ ...x, [campo]: e?.target ? e.target.value : e }))
  const empresasOrdenadas = useMemo(() => [...empresas].filter((e) => !e.arquivada || e.id === f.empresa_id).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [empresas, f.empresa_id])

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  // Link novo (colado ou vindo do Compartilhar): busca os dados sozinho
  async function buscarDados(url = f.url) {
    const alvo = normalizarLink(url)
    if (!alvo || alvo === lido.current) return
    lido.current = alvo
    setLendo(true)
    setAviso('')
    try {
      const d = await lerLink(alvo)
      setF((x) => ({ ...x, url: d.url || x.url, titulo: x.titulo || d.titulo || '', descricao: d.descricao || x.descricao, imagem_url: d.imagem || x.imagem_url, site: d.site || x.site }))
      if (d.aviso) setAviso(d.aviso)
    } catch (e) {
      setAviso(e.message)
    } finally {
      setLendo(false)
    }
  }
  useEffect(() => {
    if (!editando && inicial.url) buscarDados(inicial.url)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function adicionarImagens(arquivos) {
    const lista = [...arquivos].slice(0, MAX_IMAGENS - f.imagens.length)
    if (!lista.length) return avisar(`No máximo ${MAX_IMAGENS} imagens por referência.`, 'erro')
    for (const arq of lista) {
      setEnviando((n) => n + 1)
      try {
        const { blob } = await comprimirImagem(arq)
        const caminho = await enviarImagem('referencias', blob)
        enviadas.current.push(caminho)
        setF((x) => ({ ...x, imagens: [...x.imagens, caminho] }))
      } catch (e) {
        avisar(e.message, 'erro')
      } finally {
        setEnviando((n) => n - 1)
      }
    }
  }

  async function salvar(e) {
    e.preventDefault()
    setSalvando(true)
    const ok = await tentar(() => acoes.salvarReferencia({ ...(editando ? { id: inicial.id } : {}), ...f }), editando ? 'Referência salva.' : 'Referência guardada.')
    setSalvando(false)
    if (!ok) return
    salvou.current = true
    // imagens tiradas (já salvas antes ou enviadas agora) saem do armazenamento
    removerImagens([...(inicial.imagens ?? []), ...enviadas.current].filter((c) => !f.imagens.includes(c)))
    aoFechar()
  }

  const temConteudo = !!normalizarLink(f.url) || f.imagens.length > 0
  return (
    <dialog ref={dialogo} className="dialogo moldura dialogo-referencia" onClose={fechar} aria-labelledby="referencia-titulo">
      <form onSubmit={salvar} className="dialogo-form">
        <h2 id="referencia-titulo" className="dialogo-titulo">
          {editando ? 'Referência' : 'Nova referência'}
        </h2>
        <label className="campo">
          <span className="rotulo">LINK DO SITE</span>
          <span className="campo-com-botao">
            <input
              value={f.url}
              onChange={mudar('url')}
              onBlur={() => buscarDados()}
              onPaste={(e) => {
                const colado = e.clipboardData.getData('text')
                if (normalizarLink(colado)) setTimeout(() => buscarDados(colado), 0)
              }}
              inputMode="url"
              placeholder="https://…"
              maxLength={2000}
              autoFocus={!editando && !inicial.url}
            />
            <button type="button" className="botao botao-contorno" disabled={lendo || !normalizarLink(f.url)} onClick={() => ((lido.current = null), buscarDados())}>
              {lendo ? 'Lendo…' : 'Buscar dados'}
            </button>
          </span>
        </label>
        {aviso && <p className="msg msg-aviso">{aviso}</p>}
        {(f.imagem_url || f.descricao) && (
          <div className="referencia-previa">
            {f.imagem_url && <img src={f.imagem_url} alt="" referrerPolicy="no-referrer" onError={() => setF((x) => ({ ...x, imagem_url: '' }))} />}
            {f.descricao && <p className="texto-suave">{f.descricao}</p>}
          </div>
        )}
        <label className="campo">
          <span className="rotulo">TÍTULO</span>
          <input value={f.titulo} onChange={mudar('titulo')} maxLength={300} placeholder="Ex.: Cardápio com fotos grandes" />
        </label>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">RAMO</span>
            <SelectPixel value={f.ramo_id ?? ''} onChange={mudar('ramo_id')} aria-label="Ramo da referência">
              <option value="">Sem ramo</option>
              {ordenarRamos(ramos).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
          <label className="campo">
            <span className="rotulo">PARA A EMPRESA</span>
            <SelectPixel
              value={f.empresa_id ?? ''}
              onChange={(v) => setF((x) => ({ ...x, empresa_id: v, ramo_id: x.ramo_id || empresas.find((e) => e.id === v)?.ramo_id || '' }))}
              aria-label="Empresa da referência"
            >
              <option value="">Nenhuma (geral do ramo)</option>
              {empresasOrdenadas.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
        </div>
        <label className="campo">
          <span className="rotulo">NOTAS</span>
          <textarea rows={2} value={f.notas} onChange={mudar('notas')} maxLength={3000} placeholder="O que chamou atenção: cores, cardápio, botão de WhatsApp…" />
        </label>

        <div className="campo">
          <span className="rotulo">PRINTS E IMAGENS</span>
          {f.imagens.length > 0 && (
            <ul className="referencia-imagens">
              {f.imagens.map((c) => (
                <li key={c}>
                  <ImagemGuardada caminho={c} className="referencia-miniatura" />
                  <button type="button" className="botao-link texto-fraco" aria-label="Tirar esta imagem" onClick={() => setF((x) => ({ ...x, imagens: x.imagens.filter((y) => y !== c) }))}>
                    tirar
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className="botao botao-contorno botao-pequeno botao-arquivo">
            {enviando ? `Enviando ${enviando}…` : '+ Adicionar imagens'}
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              aria-label="Adicionar imagens"
              disabled={enviando > 0 || f.imagens.length >= MAX_IMAGENS}
              onChange={(e) => {
                adicionarImagens(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        </div>

        {confirmar && (
          <p className="msg msg-aviso" role="alert">
            Apagar esta referência{f.imagens.length ? ' e as imagens dela' : ''}?
          </p>
        )}
        <div className="dialogo-botoes">
          <button type="submit" className="botao botao-ouro" disabled={salvando || enviando > 0 || !temConteudo}>
            Salvar
          </button>
          <button type="button" className="botao botao-contorno" onClick={fechar}>
            Cancelar
          </button>
          <span className="espaco" />
          {editando &&
            (confirmar ? (
              <button
                type="button"
                className="botao botao-perigo"
                onClick={async () => {
                  if (await tentar(() => acoes.apagarReferencia({ ...inicial, imagens: [...new Set([...f.imagens, ...(inicial.imagens ?? []), ...enviadas.current])] }), 'Referência apagada.')) {
                    salvou.current = true
                    aoFechar()
                  }
                }}
              >
                Sim, apagar
              </button>
            ) : (
              <button type="button" className="botao botao-contorno" onClick={() => setConfirmar(true)}>
                Apagar
              </button>
            ))}
        </div>
      </form>
    </dialog>
  )
}
