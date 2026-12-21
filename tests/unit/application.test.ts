import { describe, it, expect } from 'vitest'
import { sceneList } from '../../src/config/scenes'
import { projects } from '../../src/data/projects'
import { services } from '../../src/data/services'
import { Store, readiness } from '../../src/state/store'
import { normalize, advance, pose, timeline } from '../../src/core/timeline'
import { clamp, lerp, smooth } from '../../src/utils/math'
import { cameraAt } from '../../src/graphics/camera/Camera'
import { briefURL, compose } from '../../src/components/BriefForm'

describe('прокрутка и рост', () => {
  it('ограничивает прогресс при отскоке и нулевой высоте', () => {
    expect([-1, 0, 20, 40, 50].map((v) => normalize(v, 40))).toEqual([0, 0, 0.5, 1, 1])
    expect(normalize(12, 0)).toBe(0)
    expect([clamp(-1), smooth(0.5), smooth(2), lerp(4, 2, 0.5)]).toEqual([0, 0.5, 1, 3])
  })
  it('плавно тормозит камеру без изменения направления', () => {
    expect(cameraAt(2)).toBe(2)
    expect(cameraAt(4.5)).toBe(4.6875)
    expect(cameraAt(5)).toBe(5)
    for (let i = 0; i < 100; i++)
      expect(cameraAt(4 + i / 100)).toBeLessThanOrEqual(cameraAt(4 + (i + 1) / 100))
  })
  it('ограничивает шаг в обе стороны только перед финалом', () => {
    expect(advance(9, 0, 0.05, 9, false)).toBeCloseTo(8.057)
    expect(advance(8, 9, 0.05, 9, false)).toBeCloseTo(8.943)
    expect(advance(5, 9, 0.05, 9, false)).toBe(5)
    expect(advance(8.7, 0, 0.01, 9, true)).toBe(9)
  })
  it('интерполирует фазу и интенсивность и переключает активную сцену', () => {
    const list = sceneList()
    expect(timeline(list, 4.5).current).toBe(5)
    expect(timeline(list, 4.5).phase).toBeCloseTo(2.32)
    expect(timeline(list, 4.5).intensity).toBeCloseTo(0.56)
    expect(timeline(list, 11)).toEqual({ current: 11, phase: 5, intensity: 1 })
    for (let i = 0; i < list.length; i++) {
      expect(pose(list, i, i)).toEqual({ alpha: 1, offset: 0, progress: 0.5 })
      expect(pose(list, i, i + 2).progress).toBe(1)
    }
  })
  it('новый порядок проектов меняет сцены и фазы без числовых ссылок', () => {
    const list = sceneList([...projects].reverse())
    expect(list[1].id).toBe('hackathon')
    expect(timeline(list, 1).phase).toBe(2.2)
    expect(() => sceneList([...projects, ...projects])).toThrow(/идентификатор/)
  })
})
describe('заявка', () => {
  it('считает готовность по реальному набору и хранит отметки раздельно', () => {
    const state = new Store(false)
    expect(readiness(1, 4)).toBe(25)
    expect(readiness(0, 0)).toBe(0)
    state.checked.add(2)
    state.service = services[1]
    expect(state.progress).toBe(0)
    state.service = services[0]
    expect(state.progress).toBeCloseTo(100 / 3)
    expect(state.materials()).toEqual([services[0].list[2]])
  })
  it('кодирует многострочный текст, символы URL, сроки и материалы', () => {
    const draft = {
      body: '  Дизайн & сайт + запись\nЦена? №1  ',
      deadline: ' май ',
      budget: ' 50 000 ₽ ',
    }
    const url = new URL(briefURL(compose(draft, 'Вёрстка', ['Текст', 'Фото'])))
    expect(url.origin + url.pathname).toBe('https://t.me/gipertronik')
    expect(url.searchParams.get('text')).toBe(
      'Здравствуйте, Ярослав!\nИнтересует услуга «Вёрстка».\nДизайн & сайт + запись\nЦена? №1\nУже есть — Текст, Фото\nЖелаемый срок — май\nБюджет — 50 000 ₽',
    )
  })
  it('пустая заявка и консультация не подставляют чужие материалы', () => {
    const draft = { body: '  ', deadline: '', budget: '' }
    expect(compose(draft)).toBe('')
    expect(briefURL('')).toBe('https://t.me/gipertronik')
    draft.body = 'Хочу обсудить задачу'
    expect(compose(draft, undefined, ['Фото'])).toBe(
      'Здравствуйте, Ярослав!\nПомогите выбрать услугу.\nХочу обсудить задачу',
    )
  })
})
