const utf8Decoder = new TextDecoder('utf-8', { fatal: true })

/** Reject duplicate keys before callers use parsed wire values. */
export function parseWireJson(input: string | Uint8Array): unknown {
  try {
    const text = typeof input === 'string' ? input : utf8Decoder.decode(input)
    const value: unknown = JSON.parse(text)
    const objects: Array<Set<string> | undefined> = []
    const length = text.length
    for (let index = 0; index < length; index += 1) {
      const code = text.charCodeAt(index)
      if (code === 123 /* '{' */) objects.push(new Set())
      else if (code === 91 /* '[' */) objects.push(undefined)
      else if (code === 125 /* '}' */ || code === 93 /* ']' */) objects.pop()
      else if (code === 34 /* '"' */) {
        const start = index
        let end = text.indexOf('"', start + 1)
        let hasEscapedQuote = false
        while (end !== -1) {
          let slash = end - 1
          while (slash > start && text.charCodeAt(slash) === 92 /* '\\' */) {
            slash -= 1
          }
          if (((end - 1 - slash) & 1) === 0) break
          hasEscapedQuote = true
          end = text.indexOf('"', end + 1)
        }
        if (end === -1) throw new Error('Unterminated JSON string.')
        let next = end + 1
        while (next < length) {
          const ws = text.charCodeAt(next)
          if (ws !== 32 && ws !== 9 && ws !== 10 && ws !== 13) break
          next += 1
        }
        if (next >= length || text.charCodeAt(next) !== 58 /* ':' */) {
          index = next - 1
          continue
        }
        index = next
        const keys = objects[objects.length - 1]!
        let hasEscape = hasEscapedQuote
        if (!hasEscape) {
          for (let k = start + 1; k < end; k += 1) {
            if (text.charCodeAt(k) === 92 /* '\\' */) {
              hasEscape = true
              break
            }
          }
        }
        const key: string = hasEscape ? JSON.parse(text.slice(start, end + 1)) : text.slice(start + 1, end)
        if (keys.has(key)) throw new Error('Duplicate JSON field.')
        keys.add(key)
      }
    }
    return value
  } catch {
    // Parser errors can contain credentials or business content.
    throw new Error('Invalid wire JSON.')
  }
}
