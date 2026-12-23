import { useEffect, useMemo, useRef, useState } from 'react'
import { STATUS_PROJETO, TIPOS_PROJETO, corDoRamo, dominio, formatarValor, lerValor, nomeStatus, nomeTipo, ordenarProjetos, ordenarRamos } from '../lib/contratos.js'
import { SelectPixel } from './SelectPixel.jsx'
import { nomeDoDia } from '../lib/tempo.js'

const CLASSE_STATUS = { rascunho: '', construcao: 'etapa-azul', enviado: 'etapa-ouro', aprovado: 'etapa-verde', no_ar: 'etapa-fechado' }

// Cartão do projeto (os valores ficam só dentro da ficha do projeto)
export function CartaoProjeto({ projeto, empresa, ramo, item, aoAbrir }) {
  const link = projeto.link_no_ar || projeto.link_demo
  return (
    <li className="projeto-cartao" style={{ '--cor-ramo': ramo ? corDoRamo(ramo.cor) : 'var(--borda-forte)' }}>
      <button type="button" className="projeto-abrir" onClick={() => aoAbrir(projeto)}>
        <span className="projeto-topo">
          <span className={`etiqueta ${projeto.tipo === 'cliente' ? 'etiqueta-ouro' : 'etiqueta-azul'}`}>{nomeTipo(projeto.tipo)}</span>
          <span className={`etiqueta etiqueta-etapa ${CLASSE_STATUS[projeto.status] ?? ''}`}>{nomeStatus(projeto.status)}</span>
          {item?.publicado && <span className="etiqueta etiqueta-verde">No portfólio</span>}
        </span>
        <span className="empresa-nome">{projeto.nome}</span>
        <span className="texto-fraco empresa-detalhe">{[empresa?.nome, ramo?.nome].filter(Boolean).join(' · ') || 'Sem empresa'}</span>
        {link && <span className="texto-fraco empresa-detalhe">{dominio(link)}</span>}
      </button>
    </li>
  )
}

// ---------- Aba Projetos ----------
export default function Projetos({ projetos, portfolio = [], empresas, ramos, aoNovo, aoAbrir }) {
  const [tipo, setTipo] = useState('')
  const lista = useMemo(() => ordenarProjetos(projetos.filter((p) => !tipo || p.tipo === tipo)), [projetos, tipo])
  const contar = (t) => projetos.filter((p) => p.tipo === t).length
  return (
    <div className="referencias">
      <div className="contratos-barra">
        <div className="filtro-linha" role="group" aria-label="Filtrar por tipo">
          <button type="button" className={`filtro ${tipo === '' ? 'filtro-ativo' : ''}`} aria-pressed={tipo === ''} onClick={() => setTipo('')}>
            Todos · {projetos.length}
          </button>
          {TIPOS_PROJETO.map((t) => (
            <button key={t.valor} type="button" className={`filtro ${tipo === t.valor ? 'filtro-ativo' : ''}`} aria-pressed={tipo === t.valor} onClick={() => setTipo(tipo === t.valor ? '' : t.valor)}>
              {t.nome} · {contar(t.valor)}
            </button>
          ))}
        </div>
        <span className="espaco" />
        <div className="contratos-botoes">
          <button type="button" className="botao botao-ouro" onClick={() => aoNovo({ tipo: 'conceito' })}>
            + Projeto conceito
          </button>
          <button type="button" className="botao botao-contorno" onClick={() => aoNovo({ tipo: 'cliente' })}>
            + Projeto de cliente
          </button>
        </div>
      </div>
      {!projetos.length ? (
        <section className="painel contratos-vazio">
          <h2 className="painel-titulo">SEUS SITES FICAM AQUI</h2>
          <p>Conceito é o site de exemplo que você faz para abordar uma empresa. Cliente é o site que você fechou. Quando a empresa fecha, o conceito vira cliente sem perder nada.</p>
        </section>
      ) : lista.length ? (
        <ul className="referencias-grade">
          {lista.map((p) => (
            <CartaoProjeto key={p.id} projeto={p} item={portfolio.find((x) => x.projeto_id === p.id)} empresa={empresas.find((e) => e.id === p.empresa_id)} ramo={ramos.find((r) => r.id === p.ramo_id)} aoAbrir={aoAbrir} />
          ))}
        </ul>
      ) : (
        <p className="texto-suave">Nenhum projeto desse tipo ainda.</p>
      )}
    </div>
  )
}

// ---------- Ficha do projeto ----------
const valorParaCampo = (n) => (n == null ? '' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))

export function DialogoProjeto({ inicial, item, empresas, ramos, acoes, tentar, aoAbrirMural, aoPublicar, aoFechar }) {
  const dialogo = useRef(null)
  const editando = !!inicial.id
  const empresaInicial = empresas.find((e) => e.id === inicial.empresa_id)
  const [f, setF] = useState(() => ({
    nome: inicial.nome ?? (empresaInicial ? `Site ${empresaInicial.nome}` : ''),
    tipo: inicial.tipo ?? 'conceito',
    status: inicial.status ?? 'rascunho',
    empresa_id: inicial.empresa_id ?? '',
    ramo_id: inicial.ramo_id ?? empresaInicial?.ramo_id ?? '',
    link_demo: inicial.link_demo ?? '',
    link_no_ar: inicial.link_no_ar ?? '',
    repositorio: inicial.repositorio ?? '',
    valor_proposto: valorParaCampo(inicial.valor_proposto),
    valor_fechado: valorParaCampo(inicial.valor_fechado),
    data_entrega: inicial.data_entrega ?? '',
    autorizado: !!inicial.autorizado,
    depoimento: inicial.depoimento ?? '',
    depoimento_autor: inicial.depoimento_autor ?? '',
    notas: inicial.notas ?? '',
    mural_id: inicial.mural_id ?? null
  }))
  const [salvando, setSalvando] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const mudar = (campo) => (e) => setF((x) => ({ ...x, [campo]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e }))
  const cliente = f.tipo === 'cliente'
  const proposto = lerValor(f.valor_proposto)
  const fechado = lerValor(f.valor_fechado)
  const valoresOk = !Number.isNaN(proposto) && !Number.isNaN(fechado)
  const empresasOrdenadas = useMemo(() => [...empresas].filter((e) => !e.arquivada || e.id === f.empresa_id).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [empresas, f.empresa_id])

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  const dados = () => ({ ...(editando ? { id: inicial.id } : {}), ...f, mural_id: muralId, valor_proposto: proposto, valor_fechado: cliente ? fechado : null })

  async function salvar(e) {
    e.preventDefault()
    if (!valoresOk) return
    setSalvando(true)
    const ok = await tentar(() => acoes.salvarProjeto(dados()), editando ? 'Projeto salvo.' : `Projeto "${f.nome.trim()}" criado.`)
    setSalvando(false)
    if (ok) aoFechar()
  }

  const muralId = f.mural_id || inicial.mural_id // o mural pode ter sido criado em outra janela ou chegado depois
  // Salva o projeto (tipo e autorização valem para o que vai a público) e abre a publicação
  async function publicar() {
    if (!f.nome.trim() || !valoresOk) return
    setSalvando(true)
    const salvo = await tentar(() => acoes.salvarProjeto(dados()))
    setSalvando(false)
    if (salvo) aoPublicar(salvo.id)
  }

  async function mural() {
    if (muralId) {
      aoAbrirMural(muralId)
      return
    }
    if (!f.nome.trim() || !valoresOk) return
    setSalvando(true)
    // salva o projeto antes (pode ser novo) e só então cria o mural ligado a ele
    const salvo = await tentar(() => acoes.salvarProjeto(dados()))
    const id = salvo && (await tentar(() => acoes.criarMuralDoProjeto(salvo), 'Mural do projeto criado.'))
    setSalvando(false)
    if (typeof id === 'string') aoAbrirMural(id)
  }

  return (
    <dialog ref={dialogo} className="dialogo moldura dialogo-empresa" onClose={aoFechar} aria-labelledby="projeto-titulo">
      <form onSubmit={salvar} className="dialogo-form">
        <h2 id="projeto-titulo" className="dialogo-titulo dialogo-titulo-empresa">
          {editando ? inicial.nome : cliente ? 'Novo projeto de cliente' : 'Novo projeto conceito'}
        </h2>
        <div className="campo">
          <span className="rotulo">TIPO</span>
          <div className="filtro-linha" role="radiogroup" aria-label="Tipo do projeto">
            {TIPOS_PROJETO.map((t) => (
              <button key={t.valor} type="button" role="radio" aria-checked={f.tipo === t.valor} className={`filtro ${f.tipo === t.valor ? 'filtro-ativo' : ''}`} onClick={() => setF((x) => ({ ...x, tipo: t.valor }))} title={t.dica}>
                {t.nome}
              </button>
            ))}
          </div>
          <span className="texto-fraco">{TIPOS_PROJETO.find((t) => t.valor === f.tipo)?.dica}</span>
        </div>
        <label className="campo">
          <span className="rotulo">NOME DO PROJETO *</span>
          <input value={f.nome} onChange={mudar('nome')} maxLength={150} required autoFocus={!editando} placeholder="Ex.: Site Doce Sabor" />
        </label>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">EMPRESA</span>
            <SelectPixel value={f.empresa_id ?? ''} onChange={(v) => setF((x) => ({ ...x, empresa_id: v, ramo_id: x.ramo_id || empresas.find((e) => e.id === v)?.ramo_id || '' }))} aria-label="Empresa do projeto">
              <option value="">Nenhuma (modelo do ramo)</option>
              {empresasOrdenadas.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
          <label className="campo">
            <span className="rotulo">RAMO</span>
            <SelectPixel value={f.ramo_id ?? ''} onChange={mudar('ramo_id')} aria-label="Ramo do projeto">
              <option value="">Sem ramo</option>
              {ordenarRamos(ramos).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
        </div>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">STATUS</span>
            <SelectPixel value={f.status} onChange={mudar('status')} aria-label="Status do projeto">
              {STATUS_PROJETO.map((s) => (
                <option key={s.valor} value={s.valor}>
                  {s.nome}
                </option>
              ))}
            </SelectPixel>
          </label>
          <label className="campo">
            <span className="rotulo">DATA DE ENTREGA</span>
            <input type="date" value={f.data_entrega ?? ''} onChange={mudar('data_entrega')} />
          </label>
        </div>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">LINK DA DEMO</span>
            <input value={f.link_demo} onChange={mudar('link_demo')} inputMode="url" maxLength={2000} placeholder="wellzadaxx.github.io/sites/demos/…" />
            <a className="texto-fraco link-modelos" href="https://wellzadaxx.github.io/sites/" target="_blank" rel="noreferrer">
              Ver modelos e demos
            </a>
          </label>
          <label className="campo">
            <span className="rotulo">REPOSITÓRIO</span>
            <input value={f.repositorio} onChange={mudar('repositorio')} inputMode="url" maxLength={2000} placeholder="github.com/…" />
          </label>
        </div>
        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">VALOR PROPOSTO (R$)</span>
            <input value={f.valor_proposto} onChange={mudar('valor_proposto')} inputMode="decimal" placeholder="Ex.: 800,00" aria-invalid={Number.isNaN(proposto)} />
          </label>
          {cliente && (
            <label className="campo">
              <span className="rotulo">VALOR FECHADO (R$)</span>
              <input value={f.valor_fechado} onChange={mudar('valor_fechado')} inputMode="decimal" placeholder="Ex.: 750,00" aria-invalid={Number.isNaN(fechado)} />
            </label>
          )}
        </div>
        {!valoresOk && (
          <p className="msg msg-erro" role="alert">
            Escreva o valor só com números, como 800 ou 1.500,00.
          </p>
        )}

        {cliente && (
          <fieldset className="campo projeto-cliente">
            <legend className="rotulo">SITE DO CLIENTE</legend>
            <label className="campo">
              <span className="rotulo">LINK DO SITE NO AR</span>
              <input value={f.link_no_ar} onChange={mudar('link_no_ar')} inputMode="url" maxLength={2000} placeholder="Domínio do cliente" />
            </label>
            <label className="toggle toggle-ouro campo-check">
              <input type="checkbox" className="check-pixel" checked={f.autorizado} onChange={mudar('autorizado')} />
              <span>O cliente autorizou mostrar o nome, o logo e o depoimento no portfólio</span>
            </label>
            <label className="campo">
              <span className="rotulo">DEPOIMENTO</span>
              <textarea rows={2} value={f.depoimento} onChange={mudar('depoimento')} maxLength={2000} placeholder="O que o cliente disse sobre o site" />
            </label>
            <label className="campo">
              <span className="rotulo">QUEM DISSE</span>
              <input value={f.depoimento_autor} onChange={mudar('depoimento_autor')} maxLength={150} placeholder="Ex.: Maria, dona da Doce Sabor" />
            </label>
          </fieldset>
        )}
        <label className="campo">
          <span className="rotulo">NOTAS</span>
          <textarea rows={2} value={f.notas} onChange={mudar('notas')} maxLength={5000} />
        </label>

        {confirmar && (
          <p className="msg msg-aviso" role="alert">
            Apagar o projeto "{inicial.nome}"? O mural dele (se tiver) continua no Mural.
          </p>
        )}
        <div className="dialogo-botoes">
          <button type="submit" className="botao botao-ouro" disabled={salvando || !f.nome.trim() || !valoresOk}>
            Salvar
          </button>
          <button type="button" className="botao botao-contorno" disabled={salvando || !f.nome.trim() || !valoresOk} onClick={publicar}>
            {item ? (item.publicado ? 'Portfólio: publicado' : 'Portfólio: fora do ar') : 'Publicar no portfólio'}
          </button>
          <button type="button" className="botao botao-contorno" disabled={salvando || !f.nome.trim() || !valoresOk} onClick={mural}>
            {muralId ? 'Abrir mural do projeto' : 'Criar mural do projeto'}
          </button>
          <button type="button" className="botao botao-contorno" onClick={aoFechar}>
            Cancelar
          </button>
          <span className="espaco" />
          {editando &&
            (confirmar ? (
              <button
                type="button"
                className="botao botao-perigo"
                onClick={async () => {
                  if (await tentar(() => acoes.apagarProjeto(inicial.id), 'Projeto apagado.')) aoFechar()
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
        {editando && inicial.data_entrega && <p className="texto-fraco">Entrega: {nomeDoDia(inicial.data_entrega)}</p>}
      </form>
    </dialog>
  )
}

// ---------- A empresa fechou: o conceito vira projeto de cliente? ----------
export function DialogoFechou({ empresa, conceito, acoes, tentar, aoNovoCliente, aoFechar }) {
  const dialogo = useRef(null)
  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])
  return (
    <dialog ref={dialogo} className="dialogo moldura" onClose={aoFechar} aria-labelledby="fechou-titulo">
      <div className="dialogo-form">
        <h2 id="fechou-titulo" className="dialogo-titulo">
          Contrato fechado!
        </h2>
        {conceito ? (
          <p>
            {empresa.nome} fechou. Transformar o projeto conceito "{conceito.nome}" em projeto de cliente? Os links, o mural e as notas continuam.
          </p>
        ) : (
          <p>{empresa.nome} fechou. Quer criar o projeto de cliente agora, para anotar o valor, a entrega e o link do site?</p>
        )}
        <div className="dialogo-botoes">
          {conceito ? (
            <button
              type="button"
              className="botao botao-ouro"
              onClick={async () => {
                if (await tentar(() => acoes.virarCliente(conceito), `"${conceito.nome}" agora é projeto de cliente.`)) aoFechar()
              }}
            >
              Sim, virar cliente
            </button>
          ) : (
            <button type="button" className="botao botao-ouro" onClick={() => aoNovoCliente()}>
              Criar projeto de cliente
            </button>
          )}
          <button type="button" className="botao botao-contorno" onClick={aoFechar}>
            Agora não
          </button>
        </div>
      </div>
    </dialog>
  )
}
