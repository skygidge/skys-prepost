import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

// PWA auto-update: check for new service worker every 60s, reload when found
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.ready.then(reg => {
    // Check for updates every 60 seconds
    setInterval(() => reg.update(), 60 * 1000)

    // When a new SW takes over, reload to get fresh assets
    let refreshing = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return
      refreshing = true
      window.location.reload()
    })
  })
}
