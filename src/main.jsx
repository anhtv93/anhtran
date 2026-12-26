import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/latin-500.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-500.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/space-mono/latin-400.css'
import '@fontsource/space-mono/latin-700.css'
import '@fontsource/space-mono/vietnamese-400.css'
import '@fontsource/space-mono/vietnamese-700.css'
import './styles.css'
import './glass.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import guard from './guard'

if (import.meta.env.PROD) guard() // chỉ bật ở bản phát hành, lúc sửa trang vẫn mở công cụ được

const root = document.getElementById('root')
root.removeAttribute('data-static') // bản HTML dựng sẵn cho Google (scripts/prerender.mjs) được thay bằng trang thật

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
