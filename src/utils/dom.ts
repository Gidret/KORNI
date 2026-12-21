export function get<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const node = root.querySelector<T>(selector)
  if (!node) throw Error('Элемент не найден ' + selector)
  return node
}
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, cls?: string) {
  const el = document.createElement(tag)
  if (text !== undefined) el.textContent = text
  if (cls) el.className = cls
  return el
}
export function template(id: string) {
  return get<HTMLTemplateElement>('#' + id).content.cloneNode(true) as DocumentFragment
}
export function externalURL(value: string) {
  const url = new URL(value, document.baseURI)
  if (url.protocol !== 'https:' && url.origin !== location.origin)
    throw Error('Недопустимый адрес ссылки')
  return url.href
}
