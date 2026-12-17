import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { executar } from '../lib/offline.js'
import { avisarTodos } from '../lib/canal.js'
import { interpretarLista } from '../lib/importar.js'
import { cabeNoDia, usoDoDia } from '../lib/prioridade.js'
import { OPCOES_ESTIMATIVA, formatarMin } from '../lib/estimativa.js'
import { useGruposUsados } from '../lib/pedidoPor.js'
import { amanhaISO, hojeISO, nomeDoDiaFrase } from '../lib/tempo.js'
import { useVoz } from '../lib/voz.js'

const EXEMPLO = `Cole aqui a sua lista. Exemplo:
Atendimento:
- Enxugar o resumo do pedido 1h
- Retirar assinatura do pedido online
  - passo recuado vira passo da missão de cima
Pedidos em aberto:
- Ligar para o fornecedor @Carlos amanhã
- Mandar relatório rápida`

// Colar ou ditar uma lista -> conferir -> salvar tudo de uma vez
export default function ImportarLista({ aoFechar, avisar, destinoPadrao = 'caixa' }) {
  const dialogo = useRef(null)
  const [texto, setTexto] = useState('')
  const [itens, setItens] = useState(null) // null = ainda no texto
  const [destino, setDestino] = useState(destinoPadrao)
  const [salvando, setSalvando] = useState(false)
  const grupos = useGruposUsados()
  const voz = useVoz((frase) => setTexto((t) => (t.trim() ? `${t.replace(/\s+$/, '')}\n${frase}` : frase)))

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  const mudar = (id, campos) => setItens((lista) => lista.map((i) => (i.id === id ? { ...i, ...campos } : i)))
  const escolhidos = (itens ?? []).filter((i) => i.incluir && i.titulo.trim())

  function interpretar() {
    if (voz.ouvindo) voz.parar()
    const lista = interpretarLista(texto)
    if (lista.length === 0) return avisar('Não encontrei nenhuma tarefa no texto.', 'erro')
    setItens(lista)
  }

  async function salvar() {
    if (escolhidos.length === 0) return
    setSalvando(true)
    try {
      // Uso dos dias escolhidos (para respeitar o limite por rank)
      const diasUsados = [...new Set(escolhidos.map((i) => i.dia).filter(Boolean))]
      const uso = {}
      if (destino === 'quadro' && diasUsados.length && navigator.onLine) {
        const { data } = await supabase.from('missoes').select('id, rank, emergencia, recorrencia_id, estimativa_min, data_planejada').in('data_planejada', diasUsados)
        for (const d of diasUsados) uso[d] = usoDoDia((data ?? []).filter((m) => m.data_planejada === d))
      }
      let foraDoLimite = 0
      let offline = 0
      for (const [n, i] of escolhidos.entries()) {
        const rank = i.rank ?? 'C'
        let data = null
        if (destino === 'quadro' && i.dia && uso[i.dia]) {
          if (cabeNoDia(rank, false, uso[i.dia])) {
            data = i.dia
            uso[i.dia][rank] += 1
          } else foraDoLimite += 1
        }
        const linha = {
          id: i.id,
          titulo: i.titulo.trim().slice(0, 200),
          rank,
          grupo: i.grupo?.trim().slice(0, 40) || null,
          pedido_por: i.pedido_por?.trim().slice(0, 60) || null,
          estimativa_min: Number(i.estimativa_min) > 0 ? Number(i.estimativa_min) : null,
          urgente: Boolean(i.urgente),
          importante: true,
          emergencia: false,
          na_caixa: destino === 'caixa',
          dia_sugerido: destino === 'caixa' ? i.dia ?? null : null,
          data_planejada: data,
          ordem: n
        }
        const r = await executar('caixa_anotar', { linha })
        if (!r.enviado) offline += 1
        for (const [k, titulo] of i.passos.entries()) {
          await executar('sub_criar', { linha: { id: crypto.randomUUID(), missao_id: i.id, titulo, ordem: k } })
        }
      }
      avisarTodos('missoes')
      const onde = destino === 'caixa' ? 'na caixa de entrada' : 'no Quadro'
      avisar(
        `${escolhidos.length} ${escolhidos.length === 1 ? 'missão salva' : 'missões salvas'} ${onde}.` +
          (foraDoLimite ? ` ${foraDoLimite} não ${foraDoLimite === 1 ? 'coube' : 'couberam'} no limite do dia e ficaram sem dia.` : '') +
          (offline ? ' Sem internet: sobem quando a conexão voltar.' : ''),
        'sucesso'
      )
      dialogo.current.close()
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <dialog ref={dialogo} className="dialogo moldura dialogo-importar" onClose={aoFechar} aria-labelledby="titulo-importar">
      <div className="dialogo-form">
        <h2 id="titulo-importar" className="dialogo-titulo">
          {itens ? `Conferir ${itens.length} ${itens.length === 1 ? 'tarefa' : 'tarefas'}` : 'Colar ou ditar uma lista'}
        </h2>

        {!itens ? (
          <>
            <p className="texto-suave">
              Cada linha vira uma missão. Linha terminada em ":" vira o grupo das de baixo; linhas recuadas viram passos. Entende @nome, #grupo, "amanhã", "sexta", "urgente", "rápida" e tempos como "2h" ou "30 min".
            </p>
            <label className="campo">
              <span className="rotulo">LISTA</span>
              <textarea rows={10} value={texto} placeholder={EXEMPLO} onChange={(e) => setTexto(e.target.value)} aria-label="Lista de tarefas" />
            </label>
            <div className="importar-voz">
              {voz.disponivel ? (
                <button type="button" className={`botao ${voz.ouvindo ? 'botao-perigo' : 'botao-contorno'}`} onClick={() => (voz.ouvindo ? voz.parar() : voz.iniciar())} aria-pressed={voz.ouvindo}>
                  {voz.ouvindo ? '■ Parar de ouvir' : '🎤 Ditar'}
                </button>
              ) : (
                <span className="texto-fraco">Ditar por voz funciona no Chrome, no Edge e no celular.</span>
              )}
              {voz.ouvindo && <span className="texto-fraco importar-parcial">{voz.parcial || 'Ouvindo… diga "próxima tarefa" para mudar de linha.'}</span>}
            </div>
            {voz.erro && <p className="msg msg-erro">{voz.erro}</p>}
            <div className="dialogo-botoes">
              <span className="espaco" />
              <button type="button" className="botao botao-contorno" onClick={() => dialogo.current.close()}>
                Cancelar
              </button>
              <button type="button" className="botao botao-ouro" disabled={!texto.trim()} onClick={interpretar}>
                Separar em missões
              </button>
            </div>
          </>
        ) : (
          <>
            <fieldset className="importar-destino">
              <legend className="rotulo">SALVAR EM</legend>
              <label className="toggle">
                <input type="radio" name="destino" checked={destino === 'caixa'} onChange={() => setDestino('caixa')} />
                Caixa de entrada (organizar depois)
              </label>
              <label className="toggle">
                <input type="radio" name="destino" checked={destino === 'quadro'} onChange={() => setDestino('quadro')} />
                Quadro (com dia, quando tiver)
              </label>
            </fieldset>
            <datalist id="grupos-importar">
              {grupos.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
            <ul className="lista importar-lista">
              {itens.map((i) => (
                <li key={i.id} className={`importar-item ${i.incluir ? '' : 'importar-fora'}`}>
                  <input type="checkbox" className="check-pixel" checked={i.incluir} aria-label={`Incluir ${i.titulo}`} onChange={(e) => mudar(i.id, { incluir: e.target.checked })} />
                  <div className="importar-campos">
                    <input type="text" className="importar-titulo" maxLength={200} value={i.titulo} aria-label="Título" onChange={(e) => mudar(i.id, { titulo: e.target.value })} />
                    <div className="importar-linha">
                      <select value={i.rank ?? 'C'} aria-label="Rank" onChange={(e) => mudar(i.id, { rank: e.target.value })}>
                        {['S', 'A', 'B', 'C'].map((r) => (
                          <option key={r} value={r}>
                            Rank {r}
                          </option>
                        ))}
                      </select>
                      <input type="text" list="grupos-importar" maxLength={40} value={i.grupo ?? ''} placeholder="Grupo" aria-label="Grupo" onChange={(e) => mudar(i.id, { grupo: e.target.value })} />
                      <select value={i.estimativa_min ?? ''} aria-label="Estimativa" onChange={(e) => mudar(i.id, { estimativa_min: e.target.value ? Number(e.target.value) : null })}>
                        <option value="">Tempo: auto</option>
                        {[...new Set([...OPCOES_ESTIMATIVA, ...(i.estimativa_min ? [i.estimativa_min] : [])])]
                          .sort((a, b) => a - b)
                          .map((m) => (
                            <option key={m} value={m}>
                              {formatarMin(m)}
                            </option>
                          ))}
                      </select>
                      <select value={i.dia ?? ''} aria-label="Dia" onChange={(e) => mudar(i.id, { dia: e.target.value || null })}>
                        <option value="">Sem dia</option>
                        <option value={hojeISO()}>Hoje</option>
                        <option value={amanhaISO()}>Amanhã</option>
                        {i.dia && i.dia !== hojeISO() && i.dia !== amanhaISO() && <option value={i.dia}>{nomeDoDiaFrase(i.dia)}</option>}
                      </select>
                    </div>
                    {(i.pedido_por || i.urgente || i.passos.length > 0) && (
                      <div className="missao-meta">
                        {i.pedido_por && <span className="etiqueta etiqueta-pedido">↳ {i.pedido_por}</span>}
                        {i.urgente && <span className="etiqueta etiqueta-brasa">URGENTE</span>}
                        {i.passos.length > 0 && (
                          <span className="etiqueta" title={i.passos.join('\n')}>
                            PASSOS {i.passos.length}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <div className="dialogo-botoes">
              <button type="button" className="botao botao-contorno" onClick={() => setItens(null)}>
                Voltar ao texto
              </button>
              <span className="espaco" />
              <button type="button" className="botao botao-contorno" onClick={() => dialogo.current.close()}>
                Cancelar
              </button>
              <button type="button" className="botao botao-ouro" disabled={salvando || escolhidos.length === 0} onClick={salvar}>
                {salvando ? 'Salvando…' : `Salvar ${escolhidos.length}`}
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}
