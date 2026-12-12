// Mantém o item arrastado só no eixo vertical (sem precisar de outra dependência).
export function restrictToVerticalAxis({ transform }) {
  return { ...transform, x: 0 }
}
