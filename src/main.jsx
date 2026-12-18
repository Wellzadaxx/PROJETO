import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.jsx'
import ProtecaoErro, { ouvirErrosGlobais } from './components/ProtecaoErro.jsx'
import './styles.css'

// Atualiza o app sozinho: procura versão nova ao abrir, ao voltar para a aba
// e a cada hora. Quando encontra, recarrega a página com a versão nova.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registro) {
    if (!registro) return
    const procurar = () => registro.update().catch(() => {})
    setInterval(procurar, 60 * 60 * 1000)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') procurar()
    })
  }
})

ouvirErrosGlobais()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ProtecaoErro tela="app" telaCheia>
      <App />
    </ProtecaoErro>
  </StrictMode>
)
