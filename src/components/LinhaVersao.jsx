import { useEffect, useState } from 'react'
import { emTauri } from '../lib/desktop.js'

/* global __VERSAO_SITE__ */
const SITE = typeof __VERSAO_SITE__ !== 'undefined' ? __VERSAO_SITE__ : { publicado: null, commit: 'dev' }

function dataHora(iso) {
  if (!iso) return 'versão de desenvolvimento'
  const d = new Date(iso)
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// "Versão": quando o site foi publicado (e, no programa do Windows, a versão do programa).
// Se a data aqui for a da última atualização, o app está em dia.
export default function LinhaVersao() {
  const [programa, setPrograma] = useState('')
  useEffect(() => {
    if (!emTauri) return
    import('@tauri-apps/api/app')
      .then((m) => m.getVersion())
      .then(setPrograma)
      .catch(() => {})
  }, [])
  return (
    <p className="linha-versao" title={`Commit ${SITE.commit}`}>
      <span className="rotulo">VERSÃO</span> site de {dataHora(SITE.publicado)} · {SITE.commit}
      {programa && <> · programa do Windows v{programa}</>}
    </p>
  )
}
