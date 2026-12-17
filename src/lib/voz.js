// Fase 5: ditar por voz (reconhecimento do próprio navegador, em português, sem custo)
import { useEffect, useRef, useState } from 'react'

const Reconhecimento = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
export const vozDisponivel = Boolean(Reconhecimento)

// "próxima tarefa", "nova linha" etc. viram quebra de linha
export function separarFalas(texto) {
  return texto
    .replace(/\s*\b(pr[óo]xima tarefa|pr[óo]xima miss[ãa]o|pr[óo]ximo item|nova linha|nova tarefa)\b[.,]?\s*/giu, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

// aoTexto(frase) é chamado a cada frase final reconhecida
export function useVoz(aoTexto) {
  const [ouvindo, setOuvindo] = useState(false)
  const [parcial, setParcial] = useState('')
  const [erro, setErro] = useState('')
  const rec = useRef(null)
  const callback = useRef(aoTexto)
  callback.current = aoTexto

  useEffect(() => () => rec.current?.abort(), [])

  function iniciar({ continuo = true } = {}) {
    if (!Reconhecimento) return setErro('Este navegador não tem reconhecimento de voz. Use o Chrome ou o Edge, ou o celular.')
    setErro('')
    const r = new Reconhecimento()
    r.lang = 'pt-BR'
    r.continuous = continuo
    r.interimResults = true
    r.onresult = (ev) => {
      let tempo = ''
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i]
        if (res.isFinal) callback.current(separarFalas(res[0].transcript))
        else tempo += res[0].transcript
      }
      setParcial(tempo)
    }
    r.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') setErro('O microfone foi bloqueado. Libere o acesso ao microfone nas permissões do site.')
      else if (ev.error === 'network') setErro('O reconhecimento de voz precisa de internet.')
      else if (ev.error !== 'no-speech' && ev.error !== 'aborted') setErro(`Não deu para ouvir (${ev.error}).`)
    }
    r.onend = () => {
      setOuvindo(false)
      setParcial('')
    }
    rec.current = r
    r.start()
    setOuvindo(true)
  }

  function parar() {
    rec.current?.stop()
  }

  return { disponivel: vozDisponivel, ouvindo, parcial, erro, iniciar, parar }
}
