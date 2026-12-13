/**
 * A small XML reader for MusicXML (FR-SC-13): elements, attributes and text, with comments,
 * processing instructions, the DOCTYPE and CDATA handled. It runs the same in the browser and in
 * unit tests, which have no DOMParser. Namespaces are kept as part of the names.
 */
export interface XmlElement {
  name: string
  attrs: Readonly<Record<string, string>>
  children: XmlElement[]
  /** Text directly inside the element, entities decoded. */
  text: string
}

export class XmlError extends Error {}

const ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
}

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
    if (name[0] === '#') {
      const code =
        name[1] === 'x' || name[1] === 'X'
          ? Number.parseInt(name.slice(2), 16)
          : Number.parseInt(name.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole
    }
    return ENTITIES[name] ?? whole
  })
}

const ATTR = /([^\s=/>]+)\s*=\s*("([^"]*)"|'([^']*)')/g

export function parseXml(source: string): XmlElement {
  const src = source.replace(/^﻿/, '')
  const stack: XmlElement[] = []
  let root: XmlElement | null = null
  let i = 0

  const skipPast = (end: string) => {
    const at = src.indexOf(end, i)
    if (at < 0) throw new XmlError(`Unterminated markup near ${i}`)
    i = at + end.length
  }

  while (i < src.length) {
    if (src[i] !== '<') {
      const next = src.indexOf('<', i)
      const end = next < 0 ? src.length : next
      const top = stack[stack.length - 1]
      if (top) top.text += decode(src.slice(i, end))
      i = end
      continue
    }
    if (src.startsWith('<?', i)) {
      skipPast('?>')
    } else if (src.startsWith('<!--', i)) {
      skipPast('-->')
    } else if (src.startsWith('<![CDATA[', i)) {
      const end = src.indexOf(']]>', i)
      if (end < 0) throw new XmlError('Unterminated CDATA')
      const top = stack[stack.length - 1]
      if (top) top.text += src.slice(i + 9, end)
      i = end + 3
    } else if (src.startsWith('<!', i)) {
      // DOCTYPE, possibly with an internal subset in brackets.
      let depth = 0
      for (i += 2; i < src.length; i++) {
        const c = src[i]
        if (c === '[') depth++
        else if (c === ']') depth--
        else if (c === '>' && depth <= 0) break
      }
      i++
    } else if (src.startsWith('</', i)) {
      const end = src.indexOf('>', i)
      if (end < 0) throw new XmlError('Unterminated closing tag')
      const name = src.slice(i + 2, end).trim()
      const open = stack.pop()
      if (!open || open.name !== name) throw new XmlError(`Mismatched </${name}>`)
      i = end + 1
    } else {
      // Opening tag: find its end outside quoted attribute values.
      let end = i + 1
      let quote: string | null = null
      for (; end < src.length; end++) {
        const c = src[end]
        if (quote) {
          if (c === quote) quote = null
        } else if (c === '"' || c === "'") {
          quote = c
        } else if (c === '>') {
          break
        }
      }
      if (end >= src.length) throw new XmlError('Unterminated tag')
      const selfClosing = src[end - 1] === '/'
      const body = src.slice(i + 1, selfClosing ? end - 1 : end)
      const name = /^[^\s/>]+/.exec(body)?.[0]
      if (!name) throw new XmlError(`Bad tag near ${i}`)
      const attrs: Record<string, string> = {}
      for (const m of body.slice(name.length).matchAll(ATTR)) {
        attrs[m[1]!] = decode(m[3] ?? m[4] ?? '')
      }
      const el: XmlElement = { name, attrs, children: [], text: '' }
      const parent = stack[stack.length - 1]
      if (parent) parent.children.push(el)
      else if (!root) root = el
      else throw new XmlError('More than one root element')
      if (!selfClosing) stack.push(el)
      i = end + 1
    }
  }
  if (stack.length) throw new XmlError(`Unclosed <${stack[stack.length - 1]!.name}>`)
  if (!root) throw new XmlError('No root element')
  return root
}

/** First child element with this name. */
export function child(el: XmlElement | undefined, name: string): XmlElement | undefined {
  return el?.children.find((c) => c.name === name)
}

export function childrenNamed(el: XmlElement | undefined, name: string): XmlElement[] {
  return el?.children.filter((c) => c.name === name) ?? []
}

/** Trimmed text of a child, or undefined when absent. */
export function childText(el: XmlElement | undefined, name: string): string | undefined {
  const c = child(el, name)
  return c ? c.text.trim() : undefined
}
