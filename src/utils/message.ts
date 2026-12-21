import { telegramURL } from '../config/site'
import { make } from './dom'
import { briefCopy } from '../data/copy'
export function briefURL(message: string) {
  const url = new URL(telegramURL)
  if (message) url.searchParams.set('text', message)
  return url.href
}
export async function copyMessage(text: string, feedback: HTMLElement) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    if (!feedback.isConnected) return
    const helper = make('textarea')
    helper.value = text
    helper.readOnly = true
    helper.setAttribute('aria-label', briefCopy.label)
    feedback.after(helper)
    helper.focus()
    helper.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      /* Браузер может запретить и резервное копирование. */
    }
    if (!ok) {
      feedback.textContent = briefCopy.manual
      helper.onblur = () => helper.remove()
      return
    }
    helper.remove()
  }
  feedback.textContent = briefCopy.copied
}
