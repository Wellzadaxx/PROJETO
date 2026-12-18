import { useDeferredValue, useMemo, useState } from 'react'
import { ATIVIDADES, OBJETIVOS, RITMOS, RITMO_PADRAO, calcularMetas, calcularReceita, conferirCalorias, rotuloPor100 } from '../lib/dieta.js'
import { buscarAlimentos, formatarNumero, useBaseAlimentos } from '../lib/academia.js'
import { buscarProprios, itemDaBase, itemMeu } from '../lib/dietaDados.js'

const numero = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'))
  return v === '' || v == null || !Number.isFinite(n) ? null : n
}
const limpar = (v) => v.replace(/[^\d.,]/g, '')

function CampoNumero({ rotulo, valor, aoMudar, sufixo, id, obrigatorio }) {
  return (
    <label className="campo campo-numero">
      <span className="rotulo">
        {rotulo}
        {obrigatorio ? ' *' : ''}
      </span>
      <span className="campo-numero-linha">
        <input id={id} type="text" inputMode="decimal" value={valor ?? ''} onChange={(e) => aoMudar(limpar(e.target.value))} aria-label={rotulo} />
        {sufixo && <span className="texto-fraco">{sufixo}</span>}
      </span>
    </label>
  )
}

// ---------- Perfil e metas ----------
export function PerfilMetas({ perfil, aoSalvar, aoCancelar }) {
  const [p, setP] = useState(() => ({
    sexo: perfil?.sexo ?? '',
    idade: perfil?.idade != null ? String(perfil.idade) : '',
    altura_cm: perfil?.altura_cm != null ? String(perfil.altura_cm) : '',
    peso_kg: perfil?.peso_kg != null ? String(perfil.peso_kg) : '',
    atividade: perfil?.atividade != null ? Number(perfil.atividade) : 1.55,
    objetivo: perfil?.objetivo ?? 'manter',
    ritmo_pct: perfil?.ritmo_pct != null ? Number(perfil.ritmo_pct) : 0,
    proteina_g_kg: perfil?.proteina_g_kg != null ? Number(perfil.proteina_g_kg) : 1.8,
    gordura_pct: perfil?.gordura_pct ?? 27,
    meta_kcal_manual: perfil?.meta_kcal_manual != null ? String(perfil.meta_kcal_manual) : '',
    ajuste_semanal: perfil?.ajuste_semanal ?? false,
    meta_kcal_ajustada: perfil?.meta_kcal_ajustada ?? null
  }))
  const [salvando, setSalvando] = useState(false)
  const mudar = (campo) => (v) => setP((x) => ({ ...x, [campo]: v }))
  const valores = { ...p, idade: numero(p.idade), altura_cm: numero(p.altura_cm), peso_kg: numero(p.peso_kg), meta_kcal_manual: numero(p.meta_kcal_manual) }
  const problemas = []
  if (!p.sexo) problemas.push('o sexo')
  if (!(valores.idade >= 14 && valores.idade <= 100)) problemas.push('a idade (14 a 100)')
  if (!(valores.altura_cm >= 120 && valores.altura_cm <= 230)) problemas.push('a altura em cm')
  if (!(valores.peso_kg >= 30 && valores.peso_kg <= 300)) problemas.push('o peso em kg')
  if (valores.meta_kcal_manual != null && !(valores.meta_kcal_manual >= 1000 && valores.meta_kcal_manual <= 6000)) problemas.push('a meta manual (1000 a 6000 kcal)')
  const metas = problemas.length ? null : calcularMetas(valores)

  return (
    <section className="painel perfil-metas" aria-labelledby="titulo-perfil-metas">
      <h2 id="titulo-perfil-metas" className="painel-titulo">
        PERFIL E METAS
      </h2>
      <p className="texto-suave">As metas começam por uma fórmula (Mifflin–St Jeor) e servem de ponto de partida. Na Fase 5, com as pesagens, elas passam a seguir o seu gasto real.</p>
      <div className="perfil-grade">
        <fieldset className="assistente-pergunta">
          <legend className="rotulo">SEXO *</legend>
          <div className="filtro-linha" role="group" aria-label="Sexo">
            {[
              ['m', 'Masculino'],
              ['f', 'Feminino']
            ].map(([v, n]) => (
              <button key={v} type="button" className={`filtro ${p.sexo === v ? 'filtro-ativo' : ''}`} aria-pressed={p.sexo === v} onClick={() => mudar('sexo')(v)}>
                {n}
              </button>
            ))}
          </div>
        </fieldset>
        <CampoNumero rotulo="IDADE" sufixo="anos" valor={p.idade} aoMudar={mudar('idade')} obrigatorio />
        <CampoNumero rotulo="ALTURA" sufixo="cm" valor={p.altura_cm} aoMudar={mudar('altura_cm')} obrigatorio />
        <CampoNumero rotulo="PESO" sufixo="kg" valor={p.peso_kg} aoMudar={mudar('peso_kg')} obrigatorio />
      </div>
      <label className="campo">
        <span className="rotulo">NÍVEL DE ATIVIDADE</span>
        <select value={p.atividade} onChange={(e) => mudar('atividade')(Number(e.target.value))}>
          {ATIVIDADES.map(([v, n, d]) => (
            <option key={v} value={v}>
              {n} ({d})
            </option>
          ))}
        </select>
      </label>
      <fieldset className="assistente-pergunta">
        <legend className="rotulo">OBJETIVO</legend>
        <div className="filtro-linha" role="group" aria-label="Objetivo">
          {OBJETIVOS.map(([v, n]) => (
            <button key={v} type="button" className={`filtro ${p.objetivo === v ? 'filtro-ativo' : ''}`} aria-pressed={p.objetivo === v} onClick={() => setP((x) => ({ ...x, objetivo: v, ritmo_pct: RITMO_PADRAO[v] }))}>
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      {p.objetivo !== 'manter' && (
        <label className="campo">
          <span className="rotulo">RITMO</span>
          <select value={p.ritmo_pct} onChange={(e) => mudar('ritmo_pct')(Number(e.target.value))}>
            {RITMOS[p.objetivo].map((r) => (
              <option key={r} value={r}>
                {formatarNumero(r, 2)}% do peso por semana{valores.peso_kg ? ` (≈ ${formatarNumero((valores.peso_kg * r) / 100, 2)} kg)` : ''}
                {r === RITMO_PADRAO[p.objetivo] ? ' · padrão' : ''}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="perfil-grade">
        <label className="campo">
          <span className="rotulo">PROTEÍNA</span>
          <select value={p.proteina_g_kg} onChange={(e) => mudar('proteina_g_kg')(Number(e.target.value))}>
            {[1.4, 1.6, 1.8, 2, 2.2].map((v) => (
              <option key={v} value={v}>
                {formatarNumero(v, 1)} g por kg{v === 1.8 ? ' · padrão' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span className="rotulo">GORDURA</span>
          <select value={p.gordura_pct} onChange={(e) => mudar('gordura_pct')(Number(e.target.value))}>
            {[20, 25, 27, 30, 35].map((v) => (
              <option key={v} value={v}>
                {v}% das calorias{v === 27 ? ' · padrão' : ''}
              </option>
            ))}
          </select>
        </label>
        <CampoNumero rotulo="META DE CALORIAS MANUAL" sufixo="kcal (opcional)" valor={p.meta_kcal_manual} aoMudar={mudar('meta_kcal_manual')} />
      </div>
      <label className="dia-completo perfil-ajuste">
        <input type="checkbox" checked={p.ajuste_semanal} onChange={(e) => mudar('ajuste_semanal')(e.target.checked)} />
        <span>
          <strong>Ajuste semanal pelo peso</strong>
          <span className="texto-fraco">
            {' '}
            · precisa de balança: você se pesa de manhã (de preferência 3 ou mais vezes por semana) e marca os dias em que registrou tudo. Toda segunda o app compara o que você comeu com a tendência do peso e propõe a nova meta. Sem balança, deixe desligado e vale a meta acima.
          </span>
        </span>
      </label>
      {metas ? (
        <div className="perfil-resultado" aria-live="polite">
          <p>
            Gasto em repouso <strong>{formatarNumero(metas.repouso)} kcal</strong> · gasto do dia <strong>{formatarNumero(metas.gasto)} kcal</strong>
            {p.objetivo !== 'manter' && <> · ritmo ≈ {formatarNumero(metas.ritmoKg, 2)} kg por semana</>}
          </p>
          <p className="perfil-metas-linha">
            Meta{metas.origem === 'ajuste' ? ' (do ajuste semanal)' : metas.origem === 'manual' ? ' (manual)' : ''}: <strong>{formatarNumero(metas.kcal)} kcal</strong> · proteína <strong>{formatarNumero(metas.proteina_g)} g</strong> · carboidrato <strong>{formatarNumero(metas.carboidrato_g)} g</strong> · gordura{' '}
            <strong>{formatarNumero(metas.lipidios_g)} g</strong>
          </p>
          {metas.avisos.map((a) => (
            <p key={a} className="msg msg-aviso">
              {a}
            </p>
          ))}
        </div>
      ) : (
        <p className="texto-fraco">Para calcular as metas, falta preencher {problemas.join(', ')}.</p>
      )}
      <p className="texto-fraco painel-nota">Os números são estimativas para orientar, não uma prescrição. Com alguma condição de saúde, vale montar as metas com um nutricionista e só registrar aqui.</p>
      <div className="assistente-botoes">
        {aoCancelar && (
          <button type="button" className="botao botao-contorno" onClick={aoCancelar}>
            {perfil ? 'Cancelar' : 'Agora não'}
          </button>
        )}
        <button
          type="button"
          className="botao botao-ouro"
          disabled={!metas || salvando}
          onClick={async () => {
            setSalvando(true)
            try {
              await aoSalvar({ ...valores, ritmo_pct: p.objetivo === 'manter' ? 0 : p.ritmo_pct })
            } finally {
              setSalvando(false)
            }
          }}
        >
          {salvando ? 'Salvando…' : 'Salvar metas'}
        </button>
      </div>
    </section>
  )
}

// ---------- Alimento próprio pelo rótulo ----------
const CAMPOS_ROTULO = [
  ['kcal', 'CALORIAS', 'kcal', true],
  ['proteina_g', 'PROTEÍNA', 'g', true],
  ['carboidrato_g', 'CARBOIDRATO', 'g', true],
  ['lipidios_g', 'GORDURA TOTAL', 'g', true],
  ['fibra_g', 'FIBRA', 'g', false],
  ['saturados_g', 'GORDURA SATURADA', 'g', false],
  ['sodio_mg', 'SÓDIO', 'mg', false]
]

export function RotuloForm({ inicial, origem = 'rotulo', aoSalvar, aoCancelar, avisar }) {
  const [f, setF] = useState(() => ({ nome: '', marca: '', codigo_barras: '', porcao_g: '', kcal: '', proteina_g: '', carboidrato_g: '', lipidios_g: '', fibra_g: '', saturados_g: '', sodio_mg: '', ...inicial }))
  const [salvando, setSalvando] = useState(false)
  const mudar = (campo) => (v) => setF((x) => ({ ...x, [campo]: v }))
  let por100 = null
  let erro = null
  try {
    if (f.porcao_g !== '' && f.kcal !== '') por100 = rotuloPor100(f)
  } catch (e) {
    erro = e.message
  }
  const diferencaKcal = por100 ? conferirCalorias(por100) : 0
  return (
    <form
      className="painel rotulo-form"
      aria-label="Alimento pelo rótulo"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!f.nome.trim()) return avisar('Dê um nome ao alimento.', 'erro')
        let v
        try {
          v = rotuloPor100(f)
        } catch (er) {
          return avisar(er.message, 'erro')
        }
        const codigo = f.codigo_barras.replace(/\D/g, '')
        setSalvando(true)
        try {
          await aoSalvar({ ...(inicial?.id ? { id: inicial.id } : {}), nome: f.nome.trim().slice(0, 120), marca: f.marca.trim().slice(0, 80) || null, codigo_barras: codigo.length >= 6 ? codigo : null, porcao_g: numero(f.porcao_g), ...v, origem })
        } catch (er) {
          avisar(er.message, 'erro')
        } finally {
          setSalvando(false)
        }
      }}
    >
      <h2 className="painel-titulo">{inicial?.id ? 'EDITAR ALIMENTO' : 'ALIMENTO PELO RÓTULO'}</h2>
      {origem === 'off' && <p className="aviso-rotulo">Dados do Open Food Facts, preenchidos pela comunidade. Confira cada número com o rótulo do seu pacote antes de salvar.</p>}
      <p className="texto-fraco">Copie os números da tabela nutricional, da porção que está no rótulo. O app guarda por 100 g e o alimento fica só na sua conta.</p>
      <label className="campo">
        <span className="rotulo">NOME *</span>
        <input type="text" maxLength={120} value={f.nome} onChange={(e) => mudar('nome')(e.target.value)} />
      </label>
      <div className="perfil-grade">
        <label className="campo">
          <span className="rotulo">MARCA</span>
          <input type="text" maxLength={80} value={f.marca} onChange={(e) => mudar('marca')(e.target.value)} />
        </label>
        <label className="campo">
          <span className="rotulo">CÓDIGO DE BARRAS</span>
          <input type="text" inputMode="numeric" maxLength={14} value={f.codigo_barras} onChange={(e) => mudar('codigo_barras')(e.target.value.replace(/\D/g, ''))} />
        </label>
        <CampoNumero rotulo="PORÇÃO" sufixo="g" valor={f.porcao_g} aoMudar={mudar('porcao_g')} obrigatorio />
      </div>
      <div className="rotulo-grade">
        {CAMPOS_ROTULO.map(([k, nome, un, obr]) => (
          <CampoNumero key={k} rotulo={nome} sufixo={`${un} na porção`} valor={f[k]} aoMudar={mudar(k)} obrigatorio={obr} />
        ))}
      </div>
      {erro && <p className="msg msg-erro">{erro}</p>}
      {por100 && (
        <p className="texto-fraco">
          Por 100 g: {formatarNumero(por100.kcal)} kcal · P {formatarNumero(por100.proteina_g, 1)} · C {formatarNumero(por100.carboidrato_g, 1)} · G {formatarNumero(por100.lipidios_g, 1)}
        </p>
      )}
      {diferencaKcal > 20 && <p className="msg msg-aviso">As calorias não batem com os macros (diferença de {diferencaKcal}%). Confira se copiou a mesma porção em todos os campos.</p>}
      <div className="assistente-botoes">
        <button type="button" className="botao botao-contorno" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="submit" className="botao botao-ouro" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar alimento'}
        </button>
      </div>
    </form>
  )
}

// ---------- Receitas ----------
export function EditorReceita({ receita, meus, aoSalvar, aoCancelar, avisar }) {
  const base = useBaseAlimentos()
  const [nome, setNome] = useState(receita?.nome ?? '')
  const [porcoes, setPorcoes] = useState(receita ? String(receita.porcoes) : '4')
  const [pesoFinal, setPesoFinal] = useState(receita?.peso_final_g != null ? String(receita.peso_final_g) : '')
  const [itens, setItens] = useState(() => receita?.itens ?? [])
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)
  const busca = useDeferredValue(texto)
  const candidatos = useMemo(() => {
    if (!busca.trim()) return []
    const proprios = buscarProprios(meus.map(itemMeu), busca)
    const daBase = base.indice ? buscarAlimentos(base.indice.alimentos, busca, { limite: 12 }).map((a) => itemDaBase(a, base.indice)) : []
    return [...proprios, ...daBase].slice(0, 14)
  }, [busca, meus, base.indice])
  const calc = itens.length ? calcularReceita(itens.map((i) => ({ gramas: Number(i.gramas) || 0, por100: i.por100 })), numero(porcoes) ?? 1, numero(pesoFinal)) : null

  const salvar = async () => {
    if (!nome.trim()) return avisar('Dê um nome à receita.', 'erro')
    if (!itens.length) return avisar('Adicione pelo menos um ingrediente.', 'erro')
    if (itens.some((i) => !(Number(i.gramas) > 0))) return avisar('Cada ingrediente precisa de uma quantidade em gramas.', 'erro')
    const p = numero(porcoes)
    if (!(p > 0 && p <= 100)) return avisar('Porções: de 1 a 100.', 'erro')
    setSalvando(true)
    try {
      await aoSalvar({
        ...(receita?.id ? { id: receita.id } : {}),
        nome: nome.trim().slice(0, 120),
        porcoes: p,
        peso_final_g: numero(pesoFinal),
        itens: itens.map((i) => ({ tipo: i.tipo, id: i.id, nome: i.nome, gramas: Number(i.gramas), por100: i.por100 })),
        peso_total_g: calc.peso_total_g,
        ...calc.total,
        atualizado_em: new Date().toISOString()
      })
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="painel editor-receita" aria-label="Receita">
      <h2 className="painel-titulo">{receita?.id ? 'EDITAR RECEITA' : 'NOVA RECEITA'}</h2>
      <p className="texto-fraco">Coloque os ingredientes crus, com o peso de cada um. O app soma e divide pelas porções (ex.: as marmitas da semana).</p>
      <label className="campo">
        <span className="rotulo">NOME *</span>
        <input type="text" maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} />
      </label>
      <div className="perfil-grade">
        <CampoNumero rotulo="PORÇÕES" valor={porcoes} aoMudar={setPorcoes} obrigatorio />
        <CampoNumero rotulo="PESO DA RECEITA PRONTA" sufixo="g (opcional)" valor={pesoFinal} aoMudar={setPesoFinal} />
      </div>
      <h3 className="rotulo">INGREDIENTES</h3>
      {itens.length > 0 && (
        <ul className="lista receita-itens">
          {itens.map((i, n) => (
            <li key={n} className="receita-item">
              <span className="receita-item-nome">{i.nome}</span>
              <span className="campo-numero-linha">
                <input type="text" inputMode="decimal" aria-label={`Gramas de ${i.nome}`} value={i.gramas} onChange={(e) => setItens((l) => l.map((x, j) => (j === n ? { ...x, gramas: limpar(e.target.value).replace(',', '.') } : x)))} />
                <span className="texto-fraco">g</span>
              </span>
              <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Tirar ${i.nome}`} onClick={() => setItens((l) => l.filter((_, j) => j !== n))}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <input type="search" className="campo-busca" placeholder="Adicionar ingrediente: arroz cru, peito de frango…" aria-label="Buscar ingrediente" value={texto} onChange={(e) => setTexto(e.target.value)} />
      {candidatos.length > 0 && (
        <ul className="lista resultados-alimentos resultados-compactos">
          {candidatos.map((c) => (
            <li key={`${c.tipo}:${c.id}`}>
              <button
                type="button"
                className="resultado-alimento"
                onClick={() => {
                  setItens((l) => [...l, { tipo: c.tipo, id: c.id, nome: c.nome, gramas: '100', por100: c.por100 }])
                  setTexto('')
                }}
              >
                <span className="resultado-alimento-nome">{c.nome}</span>
                <span className="texto-fraco">
                  {c.detalhe} · {formatarNumero(c.por100.kcal)} kcal/100 g
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {calc && (
        <p className="receita-total">
          Receita inteira: {formatarNumero(calc.total.kcal)} kcal · {formatarNumero(calc.peso_total_g)} g
          <br />
          <strong>
            Por porção ({formatarNumero(calc.peso_porcao_g)} g): {formatarNumero(calc.porPorcao.kcal)} kcal · P {formatarNumero(calc.porPorcao.proteina_g, 1)} · C {formatarNumero(calc.porPorcao.carboidrato_g, 1)} · G {formatarNumero(calc.porPorcao.lipidios_g, 1)}
          </strong>
        </p>
      )}
      <div className="assistente-botoes">
        <button type="button" className="botao botao-contorno" onClick={aoCancelar}>
          Cancelar
        </button>
        <button type="button" className="botao botao-ouro" disabled={salvando} onClick={salvar}>
          {salvando ? 'Salvando…' : 'Salvar receita'}
        </button>
      </div>
    </section>
  )
}

// ---------- Listas: meus alimentos, receitas, refeições salvas ----------
export function Cadastros({ meus, receitas, salvas, avisar, aoVoltar }) {
  const [editando, setEditando] = useState(null) // { tipo: 'alimento'|'receita', item }
  if (editando?.tipo === 'alimento')
    return (
      <RotuloForm
        inicial={Object.fromEntries(Object.entries(editando.item).map(([k, v]) => [k, v == null ? '' : ['kcal', 'proteina_g', 'carboidrato_g', 'lipidios_g', 'fibra_g', 'saturados_g', 'sodio_mg'].includes(k) && editando.item.porcao_g ? String(Math.round(((Number(v) * Number(editando.item.porcao_g)) / 100) * 10) / 10) : v]))}
        origem={editando.item.origem ?? 'rotulo'}
        avisar={avisar}
        aoCancelar={() => setEditando(null)}
        aoSalvar={async (linha) => {
          await meus.salvar(linha)
          setEditando(null)
          avisar('Alimento salvo.')
        }}
      />
    )
  if (editando?.tipo === 'receita')
    return (
      <EditorReceita
        receita={editando.item}
        meus={meus.lista}
        avisar={avisar}
        aoCancelar={() => setEditando(null)}
        aoSalvar={async (linha) => {
          await receitas.salvar(linha)
          setEditando(null)
          avisar('Receita salva.')
        }}
      />
    )
  const apagar = async (lista, item, rotulo) => {
    if (!window.confirm(`Apagar ${rotulo} "${item.nome}"? O que já foi registrado no diário continua lá.`)) return
    try {
      await lista.apagar(item.id)
    } catch (e) {
      avisar(e.message, 'erro')
    }
  }
  return (
    <div className="dieta-cadastros">
      <div className="treino-cabecalho">
        <h2 className="treino-rotina-nome">Meus cadastros</h2>
        <button type="button" className="botao botao-contorno botao-pequeno" onClick={aoVoltar}>
          Voltar ao diário
        </button>
      </div>
      <section className="painel" aria-labelledby="titulo-receitas">
        <div className="evolucao-topo">
          <h2 id="titulo-receitas" className="painel-titulo">
            RECEITAS
          </h2>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando({ tipo: 'receita', item: null })}>
            + Receita
          </button>
        </div>
        {receitas.lista.length === 0 ? (
          <p className="texto-fraco">Nenhuma receita ainda.</p>
        ) : (
          <ul className="lista cadastros-lista">
            {receitas.lista.map((r) => (
              <li key={r.id} className="cadastro-item">
                <span>
                  <strong>{r.nome}</strong>
                  <span className="texto-fraco">
                    {' '}
                    · {formatarNumero(r.porcoes, 1)} porções · {formatarNumero(Number(r.kcal) / Number(r.porcoes))} kcal por porção
                  </span>
                </span>
                <span className="linha-botoes">
                  <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando({ tipo: 'receita', item: r })}>
                    Editar
                  </button>
                  <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Apagar receita ${r.nome}`} onClick={() => apagar(receitas, r, 'a receita')}>
                    ✕
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="painel" aria-labelledby="titulo-meus-alimentos">
        <div className="evolucao-topo">
          <h2 id="titulo-meus-alimentos" className="painel-titulo">
            MEUS ALIMENTOS
          </h2>
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando({ tipo: 'alimento', item: {} })}>
            + Alimento
          </button>
        </div>
        {meus.lista.length === 0 ? (
          <p className="texto-fraco">Nenhum alimento próprio ainda. Eles são criados pelo rótulo ou pelo código de barras.</p>
        ) : (
          <ul className="lista cadastros-lista">
            {meus.lista.map((a) => (
              <li key={a.id} className="cadastro-item">
                <span>
                  <strong>{a.nome}</strong>
                  <span className="texto-fraco">
                    {a.marca ? ` · ${a.marca}` : ''} · {formatarNumero(a.kcal)} kcal/100 g{a.codigo_barras ? ` · ${a.codigo_barras}` : ''}
                  </span>
                </span>
                <span className="linha-botoes">
                  <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => setEditando({ tipo: 'alimento', item: a })}>
                    Editar
                  </button>
                  <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Apagar alimento ${a.nome}`} onClick={() => apagar(meus, a, 'o alimento')}>
                    ✕
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="painel" aria-labelledby="titulo-refeicoes-salvas">
        <h2 id="titulo-refeicoes-salvas" className="painel-titulo">
          REFEIÇÕES SALVAS
        </h2>
        {salvas.lista.length === 0 ? (
          <p className="texto-fraco">Nenhuma ainda. No diário, use "Salvar refeição" numa refeição que você repete.</p>
        ) : (
          <ul className="lista cadastros-lista">
            {salvas.lista.map((s) => (
              <li key={s.id} className="cadastro-item">
                <span>
                  <strong>{s.nome}</strong>
                  <span className="texto-fraco">
                    {' '}
                    · {s.itens.map((i) => i.nome.split(',')[0]).join(', ')} · {formatarNumero(s.itens.reduce((t, i) => t + Number(i.kcal), 0))} kcal
                  </span>
                </span>
                <button type="button" className="botao-icone botao-icone-pequeno" aria-label={`Apagar refeição salva ${s.nome}`} onClick={() => apagar(salvas, s, 'a refeição salva')}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
