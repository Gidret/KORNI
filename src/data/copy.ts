// Динамические подписи и шаблоны. Текст статических секций находится в index.html.
export const navigationCopy = {
  hero: 'Веб-дизайн   /   Frontend   /   Backend   /   Fullstack',
  projects: (current: string, total: string) => 'Проекты   /   ' + current + '/' + total,
  more: 'Листайте дальше',
  top: 'К началу',
  map: 'Разделы',
  unsure: 'Пока не знаю',
  matcher: 'Что ближе к вашей задаче?',
}
export const caseCopy = {
  task: 'Задача',
  solution: 'Решение',
  usage: 'Где пригодится',
  technologies: 'Технологии',
  open: 'Смотреть кейс',
  order: 'Хочу похожий проект',
}
export const demoCopy = {
  writing: 'Добавляю запись…',
  waiting: 'Ждёт сообщения',
  preparing: 'Готовлю уведомление…',
  row: (n: number) => 'Заявка №' + n + ' · Занятие',
  notice: (n: number) => 'Новая запись №' + n + '. Подтвердите время.',
  again: 'Повторить пример',
}
export const briefCopy = {
  greeting: 'Здравствуйте, Ярослав!',
  question: 'Помогите выбрать услугу.',
  service: (name: string) => 'Интересует услуга «' + name + '».',
  materials: (items: string[]) => 'Уже есть — ' + items.join(', '),
  deadline: 'Желаемый срок — ',
  budget: 'Бюджет — ',
  label: 'Текст заявки',
  manual: 'Скопируйте выделенное сообщение вручную.',
  copied: 'Заявка скопирована. Вставьте её в сообщение.',
  hint: 'Расскажите, чем вы занимаетесь и что хотите изменить.',
  example: 'Например, хочу собирать все заказы в одном месте.',
  required: 'Опишите задачу в двух словах.',
}
