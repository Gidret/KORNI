import { projects, type Project } from '../data/projects'
export interface SceneConfig {
  id: string
  label: string
  phase: number
  intensity: number
  nav?: string
  project?: Project
}
export function sceneList(works: Project[] = projects): SceneConfig[] {
  const list: SceneConfig[] = [
    { id: 'hero', label: 'Начало', phase: 0, intensity: 1 },
    ...works.map((project) => ({ id: project.id, ...project.scene, project, nav: 'projects' })),
    {
      id: 'automation',
      label: 'Как работает автоматизация',
      phase: 2.44,
      intensity: 0.12,
    },
    { id: 'services', label: 'Услуги', phase: 3, intensity: 1 },
    { id: 'process', label: 'Этапы работы', phase: 3.33, intensity: 0.12 },
    { id: 'preparation', label: 'Подготовка', phase: 3.72, intensity: 0.32, nav: 'process' },
    { id: 'faq', label: 'Вопросы и ответы', phase: 3.9, intensity: 0.12, nav: 'process' },
    { id: 'about', label: 'Обо мне', phase: 4, intensity: 1 },
    { id: 'contact', label: 'Обсудить проект', phase: 5, intensity: 1 },
  ]
  if (list.some((s) => !s.id.trim() || s.id === 'projects'))
    throw Error('Недопустимый идентификатор сцены')
  if (new Set(list.map((s) => s.id)).size !== list.length) throw Error('Повторяется идентификатор сцены')
  return list
}
