import { services } from '../data/services'
export interface Draft {
  body: string
  deadline: string
  budget: string
}
export type Panel = 'map' | 'case' | 'matcher' | 'brief'
export function readiness(selected: number, total: number) {
  return total > 0 ? Math.min(100, Math.max(0, (selected * 100) / total)) : 0
}
export class Store {
  active = ''
  service = services[0]
  chosen = false
  step = 0
  demo = 0
  pulse = 0
  modal: Panel | null = null
  menu = false
  readonly draft: Draft = { body: '', deadline: '', budget: '' }
  readonly lists = new Map(services.map((s) => [s.id, new Set<number>()]))
  constructor(public reduced: boolean) {}
  get checked() {
    return this.lists.get(this.service.id)!
  }
  get progress() {
    return readiness(this.checked.size, this.service.list.length)
  }
  get leaf() {
    return services.indexOf(this.service)
  }
  materials() {
    return Array.from(this.checked, (j) => this.service.list[j])
  }
}
