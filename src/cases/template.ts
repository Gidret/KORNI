import { telegram } from '../config/site.ts'
import { stories } from './content.ts'
import { projects } from '../data/projects.ts'
import { estimate, estimates, completedIn } from '../config/estimates.ts'
import type { Plugin } from 'vite'

function external(url: string, caption: string) {
  return `<a href="${url}" target="_blank" rel="noopener noreferrer">${caption} <span aria-hidden="true">↗</span></a>`
}
function render(html: string, i: number) {
  const item = projects[i],
    { id, title, category } = item
  const next = projects[(i + 1) % projects.length]
  const s = stories[id],
    { price, duration } = estimate(estimates[id])
  const repo = s.publicCode ? 'https://github.com/Gidret/' + s.repo : ''
  const media = '/work/' + id + '/'
  const serial = (n: number) => String(n).padStart(2, '0')
  const head = `<style>@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}</style>
 <link rel="expect" href="#work-content" blocking="render">
 <title>${title} — ${category} · KORNI</title>
 <meta name="description" content="${s.lead} ${s.intro}">
 <link rel="icon" href="/icons/k.svg"><link rel="stylesheet" href="/src/cases/case.css">
 <link rel="stylesheet" href="/src/cases/${id}.css">
 <script type="module" src="/src/cases/${id}.ts"></script>`
  const header = `<header><a id="back" href="../../#work-${id}"><span aria-hidden="true">←</span> К работам</a>
 <a class="brand" href="../../" aria-label="KORNI, к началу">KORNI</a></header>`
  const intro = `<div id="work-content" class="heading"><p class="label">${serial(i + 1)} / ${serial(projects.length)} &nbsp; ${category}</p>
 <h1>${title}</h1><p class="lead">${s.lead}</p>
 <div class="row"><a class="solid" href="#demo">${s.action} <span aria-hidden="true">↓</span></a>${id === 'hackathon' ? '<a href="#examples">Примеры из каталога</a>' : s.publicCode && s.site ? external(s.site, 'Открыть сайт') : ''}</div></div>`
  const check = `<section class="analysis"><div class="checks">${s.test.map((t, j) => `<article><h3>${['Проблема', 'Решение', 'Как проверить'][j]}</h3><p>${t}</p></article>`).join('')}</div>
 <details id="tech"><summary>Как это устроено</summary>
 <p>${s.stack}</p>
 <ol class="nodes" aria-label="Последовательность действий">${s.diagram.map(([label], j) => `<li><button aria-pressed="${!j}" aria-controls="step-${j}">${label}</button></li>`).join('')}</ol>
 <div aria-live="polite">${s.diagram.map(([name, purpose, input, output, detail], j) => `<article class="step" id="step-${j}" ${j ? 'hidden' : ''}><div><h3>${name}</h3><p>${purpose}</p></div><dl><dt>На входе</dt><dd>${input}</dd><dt>На выходе</dt><dd>${output}</dd></dl><p>${detail}</p></article>`).join('')}</div>
 </details></section>`
  const gallery = `<section class="evidence"><div class="section-head"><h2>${id === 'hide' ? 'Форум изнутри' : id === 'sweetshop' ? 'От витрины к каталогу' : id === 'kod' ? 'На сайте центра' : 'Как выглядит сервис'}</h2>
 <div>${id === 'hide' ? 'Оригинальный интерфейс на тестовых данных.' : id === 'hackathon' ? 'Снимки главной страницы и каталога.' : 'Снимки оригинального интерфейса.'}
 ${s.publicCode ? external(repo, 'Исходный код на GitHub') : ''}</div></div>
 <figure class="shots">
 <div class="row" role="group" aria-label="Снимки интерфейса">${s.pictures.map(([, label], j) => `<button class="chip" aria-pressed="${!j}">${label}</button>`).join('')}</div>
 ${s.pictures.map(([photo, label], j) => `<a href="../../work/${id}/${photo}.webp" target="_blank" rel="noopener" aria-label="Увеличить — ${label}" ${j ? 'hidden' : ''}><img loading="lazy" src="${media}${photo}.webp" alt="${label}"></a>`).join('')}
 </figure></section>`
  const end = `<section class="estimate"><h2>Сколько стоит похожий проект</h2>
 <div><strong>${price}</strong><p>Срок для нового заказа — ${duration}</p>
 <p>${s.scope} Тестирование и один раунд правок включены. ${s.extras}</p>
 <p class="note">Платежи внешним сервисам и ожидание материалов в расчёт не входят. Срок и стоимость уточню после обсуждения функций и материалов.</p>
 ${completedIn[id] ? `<p>Фактический срок работы над ${title} — ${completedIn[id]}</p>` : ''}
 <button id="discuss" class="solid">Обсудить похожую задачу</button></div></section>
 <footer><a href="../${next.id}/">Следующая работа <strong>${next.title} ↗</strong></a></footer>
 <dialog id="brief" aria-labelledby="brief-title"><form method="dialog"><button class="close" aria-label="Закрыть">×</button></form>
 <h2 id="brief-title">Задача по примеру ${title}</h2>
 <label>Что вы хотите сделать?<textarea rows="5" placeholder="${s.prompt}" autofocus></textarea></label>
 <div class="fields"><label>Желаемый срок<input name="deadline" placeholder="Необязательно"></label><label>Бюджет<input name="budget" placeholder="Необязательно"></label></div>
 <p class="note">Проверьте черновик и отправьте его @${telegram}, когда будете готовы.</p>
 <div class="row"><button id="copy" class="solid">Скопировать</button><a id="tg" target="_blank" rel="noopener noreferrer">Открыть Telegram ↗</a></div><p role="status"></p></dialog>`
  return html
    .replace('<!--meta-->', head)
    .replace('<!--nav-->', header)
    .replace('<!--heading-->', intro)
    .replace('<!--intro-->', s.intro)
    .replace('<!--check-->', check)
    .replace('<!--gallery-->', gallery)
    .replace('<!--end-->', end)
}
export function casePages(): Plugin {
  return {
    name: 'kornev-cases',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const index = projects.findIndex((p) =>
          ctx.filename.endsWith('/projects/' + p.id + '/index.html'),
        )
        return index === -1 ? html : render(html, index)
      },
    },
  }
}
