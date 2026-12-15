import { useState } from 'react'
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { restrictToVerticalAxis } from './restricoes.js'
import { LIMITE_PASSOS, useSubtarefas } from '../lib/subtarefas.js'

function Passo({ passo, editando, setEditando, acoes, falhar }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: passo.id })
  const [texto, setTexto] = useState(passo.titulo)
  const estilo = { transform: CSS.Transform.toString(transform), transition, position: 'relative', zIndex: isDragging ? 5 : undefined }

  function salvarNome() {
    setEditando(null)
    if (texto.trim() && texto.trim() !== passo.titulo) falhar(acoes.renomear(passo.id, texto))
    else setTexto(passo.titulo)
  }

  return (
    <li ref={setNodeRef} style={estilo} className={`passo ${passo.feita ? 'passo-feito' : ''} ${isDragging ? 'passo-arrastando' : ''}`}>
      <button type="button" className="passo-alca" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Arrastar o passo ${passo.titulo}`} title="Arrastar para reordenar">
        ⠿
      </button>
      <input
        type="checkbox"
        className="check-pixel"
        checked={passo.feita}
        aria-label={`Passo feito: ${passo.titulo}`}
        onChange={() => falhar(acoes.alternar(passo.id))}
      />
      {editando === passo.id ? (
        <input
          className="passo-editar"
          autoFocus
          maxLength={200}
          value={texto}
          aria-label="Nome do passo"
          onChange={(e) => setTexto(e.target.value)}
          onBlur={salvarNome}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              salvarNome()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              setTexto(passo.titulo)
              setEditando(null)
            }
          }}
        />
      ) : (
        <span className="passo-titulo" onDoubleClick={() => setEditando(passo.id)}>
          {passo.titulo}
        </span>
      )}
      <span className="passo-acoes">
        <button type="button" className="botao-icone passo-botao" title="Renomear" aria-label={`Renomear ${passo.titulo}`} onClick={() => setEditando(passo.id)}>
          ✎
        </button>
        <button type="button" className="botao-icone passo-botao" title="Virar missão própria no Quadro" aria-label={`Virar missão: ${passo.titulo}`} onClick={() => falhar(acoes.virarMissao(passo.id), 'Virou uma missão no Quadro.')}>
          ↗
        </button>
        <button type="button" className="botao-icone passo-botao" title="Apagar passo" aria-label={`Apagar ${passo.titulo}`} onClick={() => falhar(acoes.apagar(passo.id))}>
          ✕
        </button>
      </span>
    </li>
  )
}

// Passos de uma missão: marcar, adicionar (Enter), renomear, arrastar, virar missão, apagar.
// `compacta`: mostra só o próximo passo aberto, com "Ver todos".
export default function ListaSubtarefas({ missao, avisar, aoConcluir, compacta = false }) {
  const acoes = useSubtarefas(missao)
  const [novo, setNovo] = useState('')
  const [editando, setEditando] = useState(null)
  const [aberta, setAberta] = useState(!compacta)
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const { lista, feitas } = acoes
  const total = lista.length
  const proximo = lista.find((s) => !s.feita)

  function falhar(promessa, ok) {
    return Promise.resolve(promessa)
      .then(() => ok && avisar?.(ok))
      .catch((e) => avisar?.(e.message, 'erro'))
  }

  function adicionar() {
    if (!novo.trim()) return
    const t = novo
    setNovo('')
    falhar(acoes.adicionar(t))
  }

  function soltar({ active, over }) {
    if (!over || active.id === over.id) return
    const de = lista.findIndex((s) => s.id === active.id)
    const para = lista.findIndex((s) => s.id === over.id)
    falhar(acoes.reordenar(arrayMove(lista, de, para).map((s) => s.id)))
  }

  if (compacta && total === 0) return null

  return (
    <section className={`passos ${compacta ? 'passos-compacta' : ''}`} aria-label="Passos da missão">
      <div className="passos-topo">
        <span className="rotulo">PASSOS</span>
        {total > 0 && (
          <span className="passos-conta">
            {feitas} de {total}
          </span>
        )}
        {total > 0 && (
          <span className="barra barra-fina passos-barra" aria-hidden="true">
            <span className="barra-preenchida" style={{ width: `${Math.round((feitas / total) * 100)}%` }} />
          </span>
        )}
        {compacta && (
          <button type="button" className="botao-link passos-ver" onClick={() => setAberta((v) => !v)} aria-expanded={aberta}>
            {aberta ? 'Recolher' : 'Ver todos'}
          </button>
        )}
      </div>

      {compacta && !aberta ? (
        proximo ? (
          <label className="passo passo-proximo">
            <input type="checkbox" className="check-pixel" checked={false} aria-label={`Passo feito: ${proximo.titulo}`} onChange={() => falhar(acoes.alternar(proximo.id))} />
            <span className="passo-titulo">
              <span className="texto-fraco">Próximo: </span>
              {proximo.titulo}
            </span>
          </label>
        ) : null
      ) : (
        <>
          <DndContext sensors={sensores} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={soltar}>
            <SortableContext items={lista.map((s) => s.id)} strategy={verticalListSortingStrategy}>
              <ul className="passos-lista">
                {lista.map((s) => (
                  <Passo key={s.id} passo={s} editando={editando} setEditando={setEditando} acoes={acoes} falhar={falhar} />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
          {total < LIMITE_PASSOS ? (
            <div className="passos-novo">
              <input
                type="text"
                maxLength={200}
                value={novo}
                placeholder={total ? 'Novo passo (Enter)' : 'Dividir em passos: escreva o primeiro e Enter'}
                aria-label="Novo passo"
                onChange={(e) => setNovo(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    adicionar()
                  }
                }}
              />
              <button type="button" className="botao botao-contorno" onClick={adicionar} disabled={!novo.trim()}>
                Adicionar
              </button>
            </div>
          ) : (
            <p className="texto-fraco">Limite de {LIMITE_PASSOS} passos. Um passo grande pode virar missão (↗).</p>
          )}
        </>
      )}

      {total > 0 && feitas === total && aoConcluir && missao.status !== 'concluida' && (
        <div className="passos-fim">
          <span>Todos os passos feitos!</span>
          <button type="button" className="botao botao-ouro" onClick={() => aoConcluir(missao, { forcar: true })}>
            Concluir missão
          </button>
        </div>
      )}
    </section>
  )
}
