import { useDeferredValue, useMemo, useState } from 'react'
import {
  EQUIPAMENTOS,
  FONTES,
  MUSCULOS,
  NUTRIENTES,
  buscarAlimentos,
  filtrarExercicios,
  formatarNumero,
  medidasDe,
  nutrientesPara,
  useBaseAlimentos,
  useExercicios
} from '../lib/academia.js'

const SUGESTOES_BUSCA = ['arroz', 'frango grelhado', 'ovo', 'whey', 'pasta de amendoim', 'banana', 'aveia', 'iogurte grego']

function EmBreve({ titulo, fase, itens, aoAbrir }) {
  return (
    <section className="painel academia-em-breve">
      <h2 className="painel-titulo">{titulo}</h2>
      <p className="texto-suave">Chega na {fase}. O que vai ter aqui:</p>
      <ul className="lista-simples">
        {itens.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
      {aoAbrir && (
        <div className="academia-em-breve-botoes">
          {aoAbrir.map(([rotulo, fn]) => (
            <button key={rotulo} type="button" className="botao botao-contorno botao-pequeno" onClick={fn}>
              {rotulo}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}

function Macros({ a, gramas = 100 }) {
  const n = nutrientesPara(a, gramas)
  return (
    <span className="macros">
      <span className="macro-kcal">{formatarNumero(n.kcal)} kcal</span>
      <span>P {formatarNumero(n.proteina_g, 1)}</span>
      <span>C {formatarNumero(n.carboidrato_g, 1)}</span>
      <span>G {formatarNumero(n.lipidios_g, 1)}</span>
    </span>
  )
}

function DetalheAlimento({ a, indice, aoFechar }) {
  const medidas = medidasDe(indice, a)
  const [gramas, setGramas] = useState(() => String(medidas[0]?.gramas ?? 100))
  const g = Number(String(gramas).replace(',', '.'))
  const valido = Number.isFinite(g) && g > 0 && g <= 5000
  const n = valido ? nutrientesPara(a, g) : null
  return (
    <section className="painel alimento-detalhe" aria-labelledby="titulo-alimento-detalhe">
      <div className="alimento-detalhe-topo">
        <div>
          <h2 id="titulo-alimento-detalhe" className="alimento-detalhe-nome">
            {a.nome}
          </h2>
          <p className="texto-fraco">
            {a.marca ? `${a.marca} · ` : ''}
            {a.grupo} · fonte {FONTES[a.fonte]}
          </p>
        </div>
        <button type="button" className="botao-icone" aria-label="Fechar detalhes" onClick={aoFechar}>
          ✕
        </button>
      </div>
      {a.fonte === 'OFF' && <p className="aviso-rotulo">Dados do rótulo, copiados pela comunidade. Confira com o pote que você tem: as marcas mudam a receita.</p>}
      {a.kcal == null && <p className="aviso-rotulo">A tabela não traz a energia deste alimento.</p>}
      <label className="campo alimento-gramas">
        <span className="rotulo">QUANTIDADE (G)</span>
        <input type="number" inputMode="decimal" min="1" max="5000" value={gramas} onChange={(e) => setGramas(e.target.value)} />
      </label>
      {medidas.length > 0 && (
        <div className="alimento-medidas" role="group" aria-label="Medidas prontas">
          {[...medidas, { id: 'cem', medida: '100 g', gramas: 100 }].map((m) => (
            <button key={m.id} type="button" className={`filtro filtro-pequeno ${Number(gramas) === Number(m.gramas) ? 'filtro-ativo' : ''}`} onClick={() => setGramas(String(m.gramas))}>
              {m.medida}
              {m.id !== 'cem' && <span className="texto-fraco"> · {formatarNumero(m.gramas, 1)} g</span>}
            </button>
          ))}
        </div>
      )}
      {n ? (
        <table className="tabela-nutrientes">
          <tbody>
            {NUTRIENTES.filter(([k]) => a[k] != null).map(([k, nome, unidade, casas]) => (
              <tr key={k} className={k === 'kcal' ? 'nutriente-destaque' : ''}>
                <th scope="row">{nome}</th>
                <td>
                  {formatarNumero(n[k], casas)} {unidade}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="texto-fraco">Digite uma quantidade entre 1 e 5000 g.</p>
      )}
      {a.nota && a.fonte !== 'USDA' && <p className="texto-fraco painel-nota">{a.nota}</p>}
      {a.fonte === 'USDA' && <p className="texto-fraco painel-nota">Base de laboratório do governo dos EUA (USDA SR28).</p>}
      {a.codigo_barras && <p className="texto-fraco painel-nota">Código de barras {a.codigo_barras}</p>}
    </section>
  )
}

function BuscaAlimentos() {
  const base = useBaseAlimentos()
  const [texto, setTexto] = useState('')
  const [fonte, setFonte] = useState('todos')
  const [aberto, setAberto] = useState(null)
  const busca = useDeferredValue(texto)
  const resultados = useMemo(() => (base.indice ? buscarAlimentos(base.indice.alimentos, busca, { fonte }) : []), [base.indice, busca, fonte])
  const total = base.indice?.alimentos.length ?? 0

  return (
    <div className="academia-alimentos">
      <section className="painel" aria-labelledby="titulo-busca-alimentos">
        <h2 id="titulo-busca-alimentos" className="painel-titulo">
          BASE DE ALIMENTOS {total > 0 && <span className="contador">{total}</span>}
        </h2>
        <input
          type="search"
          className="campo-busca"
          placeholder="Buscar: arroz, frango grelhado, whey…"
          aria-label="Buscar alimento"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value)
            setAberto(null)
          }}
        />
        <div className="filtro-linha" role="group" aria-label="Tipo de alimento">
          {[
            ['todos', 'Todos'],
            ['generico', 'Sem marca'],
            ['marca', 'Com marca']
          ].map(([id, rotulo]) => (
            <button key={id} type="button" className={`filtro filtro-pequeno ${fonte === id ? 'filtro-ativo' : ''}`} aria-pressed={fonte === id} onClick={() => setFonte(id)}>
              {rotulo}
            </button>
          ))}
        </div>
        {base.carregando && !base.indice && <p className="texto-fraco">Baixando a base de alimentos…</p>}
        {base.erro && (
          <p className="msg msg-erro" role="alert">
            Não consegui baixar a base: {base.erro}{' '}
            <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => base.atualizar(true)}>
              Tentar de novo
            </button>
          </p>
        )}
        {base.indice && !busca.trim() && (
          <div className="busca-sugestoes">
            <span className="texto-fraco">Experimente:</span>
            {SUGESTOES_BUSCA.map((s) => (
              <button key={s} type="button" className="filtro filtro-pequeno" onClick={() => setTexto(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {base.indice && busca.trim() && resultados.length === 0 && <p className="texto-fraco">Nada encontrado. Tente outra palavra ou só o começo dela.</p>}
        {resultados.length > 0 && (
          <>
            <p className="texto-fraco lista-legenda">Valores por 100 g · P proteína, C carboidrato, G gordura</p>
            <ul className="lista lista-alimentos">
              {resultados.map((a) => (
                <li key={a.id}>
                  <button type="button" className={`alimento-item ${aberto === a.id ? 'alimento-item-aberto' : ''}`} aria-expanded={aberto === a.id} onClick={() => setAberto(aberto === a.id ? null : a.id)}>
                    <span className="alimento-nome">
                      {a.nome}
                      <span className={`selo-fonte selo-${a.fonte.toLowerCase()}`}>{a.marca || FONTES[a.fonte]}</span>
                    </span>
                    <Macros a={a} />
                  </button>
                  {aberto === a.id && <DetalheAlimento a={a} indice={base.indice} aoFechar={() => setAberto(null)} />}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <p className="texto-fraco painel-nota academia-fontes">
        Fontes: TACO 4ª ed. (NEPA/Unicamp), IBGE POF 2008-2009 (leite), USDA SR28 e Open Food Facts (rótulos, licença ODbL).
      </p>
    </div>
  )
}

function BibliotecaExercicios() {
  const { exercicios, carregando, erro, atualizar } = useExercicios()
  const [texto, setTexto] = useState('')
  const [musculo, setMusculo] = useState(null)
  const [equipamento, setEquipamento] = useState(null)
  const lista = useMemo(() => filtrarExercicios(exercicios, { texto, musculo, equipamento }), [exercicios, texto, musculo, equipamento])

  return (
    <section className="painel academia-exercicios" aria-labelledby="titulo-exercicios">
      <h2 id="titulo-exercicios" className="painel-titulo">
        BIBLIOTECA DE EXERCÍCIOS {exercicios.length > 0 && <span className="contador">{exercicios.length}</span>}
      </h2>
      <input type="search" className="campo-busca" placeholder="Buscar: supino, agachamento, polia…" aria-label="Buscar exercício" value={texto} onChange={(e) => setTexto(e.target.value)} />
      <div className="filtro-linha filtro-musculos" role="group" aria-label="Músculo">
        <button type="button" className={`filtro filtro-pequeno ${!musculo ? 'filtro-ativo' : ''}`} aria-pressed={!musculo} onClick={() => setMusculo(null)}>
          Todos
        </button>
        {MUSCULOS.map((m) => (
          <button key={m} type="button" className={`filtro filtro-pequeno ${musculo === m ? 'filtro-ativo' : ''}`} aria-pressed={musculo === m} onClick={() => setMusculo(musculo === m ? null : m)}>
            {m}
          </button>
        ))}
      </div>
      <div className="filtro-linha" role="group" aria-label="Equipamento">
        {EQUIPAMENTOS.filter((e) => exercicios.some((x) => x.equipamento === e)).map((e) => (
          <button key={e} type="button" className={`filtro filtro-pequeno ${equipamento === e ? 'filtro-ativo' : ''}`} aria-pressed={equipamento === e} onClick={() => setEquipamento(equipamento === e ? null : e)}>
            {e}
          </button>
        ))}
      </div>
      {carregando && exercicios.length === 0 && <p className="texto-fraco">Baixando a biblioteca…</p>}
      {erro && (
        <p className="msg msg-erro" role="alert">
          Não consegui baixar a biblioteca: {erro}{' '}
          <button type="button" className="botao botao-contorno botao-pequeno" onClick={() => atualizar(true)}>
            Tentar de novo
          </button>
        </p>
      )}
      {exercicios.length > 0 && lista.length === 0 && <p className="texto-fraco">Nenhum exercício com esses filtros.</p>}
      <ul className="lista lista-exercicios">
        {lista.map((e) => (
          <li key={e.id} className="exercicio-card">
            <div className="exercicio-topo">
              <strong className="exercicio-nome">{e.nome}</strong>
              <span className={`selo-tipo selo-${e.tipo}`}>{e.tipo}</span>
            </div>
            <div className="exercicio-info">
              <span className="exercicio-musculo">{e.musculo}</span>
              {e.secundarios.length > 0 && <span className="texto-fraco"> + {e.secundarios.join(', ')}</span>}
            </div>
            <div className="exercicio-info texto-fraco">
              {e.equipamento}
              {Number(e.salto_kg) > 0 ? ` · sobe de ${formatarNumero(e.salto_kg, 1)} em ${formatarNumero(e.salto_kg, 1)} kg` : ' · progride por repetições'}
            </div>
            {e.dica && <p className="exercicio-dica">{e.dica}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}

// Aba Academia: Treino e Dieta chegam nas próximas fases; a base de alimentos e a biblioteca já funcionam
export default function Academia({ parte, aoMudarParte }) {
  if (parte === 'alimentos') return <BuscaAlimentos />
  if (parte === 'exercicios') return <BibliotecaExercicios />
  if (parte === 'dieta')
    return (
      <EmBreve
        titulo="DIETA"
        fase="Fase 4"
        itens={['Metas de calorias e proteína pelo seu perfil', 'Registro do dia em gramas ou medidas caseiras', 'Refeições salvas, receitas e leitura do código de barras', 'Depois (Fase 5): plano alimentar e ajuste semanal pelo peso']}
        aoAbrir={[['Ver a base de alimentos', () => aoMudarParte('alimentos')]]}
      />
    )
  return (
    <EmBreve
      titulo="TREINO"
      fase="Fase 2"
      itens={['Montar rotinas com os exercícios da biblioteca', 'Tela de treino com a última vez ao lado e descanso automático', 'Recordes e treino do dia como missão diária', 'Depois (Fase 3): progressão de carga automática e assistente "Montar meu treino"']}
      aoAbrir={[['Ver a biblioteca de exercícios', () => aoMudarParte('exercicios')]]}
    />
  )
}
