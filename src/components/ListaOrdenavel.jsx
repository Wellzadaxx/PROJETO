import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { restrictToVerticalAxis } from './restricoes.js'
import { CSS } from '@dnd-kit/utilities'
import MissaoItem from './MissaoItem.jsx'

function ItemOrdenavel({ missao, handlers }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: missao.id
  })
  const estilo = {
    transform: CSS.Transform.toString(transform),
    transition,
    position: 'relative',
    zIndex: isDragging ? 5 : undefined
  }
  return (
    <MissaoItem
      ref={setNodeRef}
      estilo={estilo}
      arrastando={isDragging}
      missao={missao}
      propsAlca={{ ref: setActivatorNodeRef, ...attributes, ...listeners }}
      {...handlers}
    />
  )
}

// Lista de missões que pode ser reordenada arrastando pela alça (mouse, toque ou teclado).
export default function ListaOrdenavel({ missoes, aoReordenar, handlers }) {
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  function aoSoltar({ active, over }) {
    if (!over || active.id === over.id) return
    const ids = missoes.map((m) => m.id)
    const novaOrdem = arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id))
    aoReordenar(novaOrdem)
  }

  return (
    <DndContext sensors={sensores} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={aoSoltar}>
      <SortableContext items={missoes.map((m) => m.id)} strategy={verticalListSortingStrategy}>
        <ul className="lista">
          {missoes.map((m) => (
            <ItemOrdenavel key={m.id} missao={m} handlers={handlers} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}
