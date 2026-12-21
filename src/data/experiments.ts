export interface Project {
  id: string
  title: string
  category: string
  description: string
  technologies: string[]
  preview: { kind: 'phone' | 'catalog'; label: string } | { kind: 'image'; label: string; src: string }
  gallery: string[]
  links: { title: string; url: string }[]
  status: string
  caseStudy: { kind: string; task: string; solution: string; usage: string; service: string }
  scene: { label: string; phase: number; intensity: number; flipped: boolean }
}
export const projects: Project[] = [
  {
    id: 'signal',
    title: 'SIGNAL',
    category: 'UX-анимация',
    description: 'Голосовой ИИ-ассистент',
    technologies: [],
    preview: {
      kind: 'phone',
      label: 'Открыть SIGNAL',
    },
    gallery: [],
    links: [],
    status: 'Концепт',
    caseStudy: {
      kind: 'Концепт интерфейса',
      task: 'Как показать, что ассистент слышит человека, ещё до появления ответа?',
      solution:
        'Движение света связано с этапами диалога. При активации появляется тонкая волна, во время речи она набирает высоту, а перед ответом собирается в центре экрана.',
      usage: 'В интерфейсе записи голоса, поиске по сайту или приложении с голосовым вводом.',
      service: 'design',
    },
    scene: {
      label: 'SIGNAL',
      phase: 1,
      intensity: 1,
      flipped: false,
    },
  },
  {
    id: 'competitions',
    title: 'Конкурсы',
    category: 'Каталог',
    description: 'Поиск конкурсов для студентов',
    technologies: [],
    preview: {
      kind: 'catalog',
      label: 'Открыть концепт каталога конкурсов',
    },
    gallery: [],
    links: [],
    status: 'Концепт',
    caseStudy: {
      kind: 'Концепт каталога',
      task: 'Как студенту быстро найти конкурс по специальности и не пропустить срок подачи заявки?',
      solution:
        'В каталоге можно сразу перейти к своему направлению. Для карточки конкурса важны условия участия, дата окончания приёма и ссылка на организатора. Здесь показан эскиз интерфейса.',
      usage: 'В каталоге курсов, мероприятиях или базе вакансий с фильтрами и регулярным обновлением.',
      service: 'website',
    },
    scene: {
      label: 'Каталог конкурсов',
      phase: 2,
      intensity: 1,
      flipped: true,
    },
  },
]
