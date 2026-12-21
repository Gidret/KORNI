import './core/pageTransition'
import { telegramURL } from './config/site'
import { Application } from './core/Application'
import { make } from './utils/dom'

try {
  const app = new Application()
  app.init()
  if (import.meta.hot) import.meta.hot.dispose(() => app.destroy())
} catch (error) {
  console.error('Не удалось инициализировать KORNI', error)
  const message = make('p', 'Не удалось загрузить интерактивную версию. Обновите страницу или ')
  const link = make('a', 'напишите в Telegram')
  link.href = telegramURL
  message.append(link, '.')
  message.setAttribute('role', 'alert')
  document.querySelector('.intro')?.replaceChildren(message)
}
