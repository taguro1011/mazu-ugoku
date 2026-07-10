import './style.css'
import { startApp } from './app'

startApp(document.querySelector<HTMLDivElement>('#app'))

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const workerUrl = new URL(`${import.meta.env.BASE_URL}sw.js`, window.location.href)
    navigator.serviceWorker.register(workerUrl, { scope: import.meta.env.BASE_URL }).catch(() => {
      // PWA登録に失敗しても、端末内の基本機能はそのまま利用できます。
    })
  })
}
