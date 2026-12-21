import type { Draft } from './store'
const key = 'kornev:brief:1'
export function readDraft(): Draft {
  const draft = { body: '', deadline: '', budget: '' }
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || '{}')
    for (const k of Object.keys(draft) as (keyof Draft)[])
      if (typeof saved?.[k] === 'string') draft[k] = saved[k]
  } catch {
    /* Storage may be disabled. Keep editing in memory. */
  }
  return draft
}
export function saveDraft(draft: Draft) {
  try {
    sessionStorage.setItem(key, JSON.stringify(draft))
  } catch {
    /* Private browsing. */
  }
}
