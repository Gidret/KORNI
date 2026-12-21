export interface Project {
  id: string
  title: string
  category: string
  description: string
  preview: string
  detail: string
  scene: { label: string; phase: number; intensity: number; flipped: boolean }
  branch: { knot: number; radius: number; arc: number; tone: string }
}
export const projects: Project[] = [
  {
    id: 'kod',
    detail: 'agenda.webp',
    title: 'КОД',
    category: 'Культурный центр',
    description: 'От первого взгляда на афишу до выбора события.',
    preview: 'home.webp',
    scene: { label: 'КОД', phase: 0.94, intensity: 1, flipped: false },
    branch: { knot: 17, radius: 0.016, arc: 0.12, tone: '#ad1e3f' },
  },
  {
    id: 'sweetshop',
    detail: 'shop.webp',
    title: 'SweetShop 3D',
    category: 'Интернет-магазин',
    description: 'Как рассмотреть торт со всех сторон и выбрать вкус до заказа.',
    preview: 'preview.webp',
    scene: { label: 'SweetShop 3D', phase: 1.36, intensity: 1, flipped: true },
    branch: { knot: 19, radius: 0.014, arc: 0.17, tone: '#ffb6cf' },
  },
  {
    id: 'hide',
    detail: 'editor.webp',
    title: 'Hide',
    category: 'Форум',
    description: 'Что происходит с темой между нажатием «Опубликовать» и выходом в ленту.',
    preview: 'preview.webp',
    scene: { label: 'Hide', phase: 1.8, intensity: 1, flipped: false },
    branch: { knot: 21, radius: 0.015, arc: 0.09, tone: '#94b6fa' },
  },
  {
    id: 'hackathon',
    detail: 'catalog.webp',
    title: '(hackathon.agg)',
    category: 'Каталог соревнований',
    description: 'Как найти конкурс по своему направлению и успеть подать заявку.',
    preview: 'preview.webp',
    scene: { label: '(hackathon.agg)', phase: 2.2, intensity: 1, flipped: true },
    branch: { knot: 22, radius: 0.014, arc: 0.15, tone: '#9ce7e6' },
  },
]
