export const pricing = { hourly: 1000, hoursPerWeek: 20 }
type Range = [number, number]
type Plan = { design: Range; implementation: Range; testing: Range; onRequest?: boolean }
export const estimates: Record<string, Plan> = {
  kod: { design: [14, 20], implementation: [20, 30], testing: [6, 10] },
  sweetshop: { design: [24, 36], implementation: [76, 116], testing: [20, 28] },
  hide: { design: [24, 36], implementation: [92, 132], testing: [24, 32] },
  hackathon: { design: [12, 20], implementation: [52, 76], testing: [16, 24] },
}
export const completedIn: Record<string, string> = {}
export function estimate(plan: Plan, rates = pricing) {
  const hours = [0, 1].map((i) => plan.design[i] + plan.implementation[i] + plan.testing[i])
  const weeks = hours.map((h) => Math.ceil(h / rates.hoursPerWeek))
  const n = weeks[1]
  const unit =
    n % 100 >= 11 && n % 100 <= 14
      ? 'недель'
      : n % 10 === 1
        ? 'неделя'
        : [2, 3, 4].includes(n % 10)
          ? 'недели'
          : 'недель'
  return {
    hours,
    price: plan.onRequest
      ? 'По запросу'
      : hours.map((h) => (h * rates.hourly).toLocaleString('ru-RU')).join('–') + ' ₽',
    duration: plan.onRequest ? 'По запросу' : weeks.join('–') + ' ' + unit,
  }
}
