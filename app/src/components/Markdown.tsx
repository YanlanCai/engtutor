import type { ReactNode } from 'react'

/** 輕量 Markdown 顯示（標題、條列、粗體、行內程式碼、連結、引用、程式碼區塊）。不支援 HTML，避免注入。 */
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((https?:\/\/[^)\s]+)\)|https?:\/\/[^\s)）]+)/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const t = m[0]
    const k = `${keyBase}-${i++}`
    if (t.startsWith('**')) out.push(<b key={k}>{t.slice(2, -2)}</b>)
    else if (t.startsWith('`')) out.push(<code key={k}>{t.slice(1, -1)}</code>)
    else if (t.startsWith('[')) {
      const label = t.slice(1, t.indexOf(']'))
      out.push(
        <a key={k} href={m[2]} target="_blank" rel="noreferrer">
          {label}
        </a>,
      )
    } else
      out.push(
        <a key={k} href={t} target="_blank" rel="noreferrer">
          {t.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48)}
        </a>,
      )
    last = m.index + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export default function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n')
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: ReactNode[] } | null = null
  let code: string[] | null = null

  const flushList = () => {
    if (!list) return
    const k = `l${blocks.length}`
    blocks.push(list.ordered ? <ol key={k}>{list.items}</ol> : <ul key={k}>{list.items}</ul>)
    list = null
  }

  lines.forEach((line, n) => {
    if (line.trim().startsWith('```')) {
      if (code) {
        blocks.push(<pre key={`c${n}`}>{code.join('\n')}</pre>)
        code = null
      } else {
        flushList()
        code = []
      }
      return
    }
    if (code) {
      code.push(line)
      return
    }
    const h = line.match(/^(#{1,4})\s+(.*)/)
    const li = line.match(/^(\s*)([-*•]|\d+[.)])\s+(.*)/)
    if (h) {
      flushList()
      const Tag = (['h2', 'h3', 'h4', 'h4'] as const)[h[1].length - 1]
      blocks.push(<Tag key={n}>{inline(h[2], `h${n}`)}</Tag>)
    } else if (li) {
      const ordered = /\d/.test(li[2])
      if (!list || list.ordered !== ordered) {
        flushList()
        list = { ordered, items: [] }
      }
      list.items.push(
        <li key={n} style={{ marginLeft: li[1].length > 1 ? 16 : 0 }}>
          {inline(li[3], `li${n}`)}
        </li>,
      )
    } else if (line.startsWith('>')) {
      flushList()
      blocks.push(<blockquote key={n}>{inline(line.replace(/^>\s?/, ''), `q${n}`)}</blockquote>)
    } else if (line.trim() === '' || /^-{3,}$/.test(line.trim())) {
      flushList()
    } else {
      flushList()
      blocks.push(<p key={n}>{inline(line, `p${n}`)}</p>)
    }
  })
  flushList()
  if (code) blocks.push(<pre key="cend">{(code as string[]).join('\n')}</pre>)
  return <div className="md">{blocks}</div>
}
