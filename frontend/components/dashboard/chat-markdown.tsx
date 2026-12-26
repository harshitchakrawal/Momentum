import { Fragment } from 'react'

function renderInline(text: string) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, index) => {
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={index} className="font-semibold text-ink">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={index} className="rounded bg-ink/8 px-1 py-0.5 font-mono text-[13px]">
          {part.slice(1, -1)}
        </code>
      )
    }
    return <Fragment key={index}>{part}</Fragment>
  })
}

function renderLine(line: string, key: number) {
  const heading = line.match(/^#{1,6}\s+(.*)$/)
  if (heading) {
    return (
      <p key={key} className="font-semibold text-ink">
        {renderInline(heading[1])}
      </p>
    )
  }

  const item = line.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/)
  if (item) {
    const [, indent, marker, body] = item
    return (
      <div key={key} className="flex gap-2" style={{ paddingLeft: Math.min(indent.length, 8) * 4 }}>
        <span className="shrink-0 text-ink-3">{/\d/.test(marker) ? marker : '•'}</span>
        <span className="min-w-0">{renderInline(body)}</span>
      </div>
    )
  }

  if (!line.trim()) return <div key={key} className="h-1.5" />

  return <p key={key}>{renderInline(line)}</p>
}

export default function ChatMarkdown({ text }: { text: string }) {
  const blocks = text.split(/```/g)

  return (
    <div className="flex flex-col gap-1 wrap-anywhere">
      {blocks.map((block, index) => {
        if (index % 2 === 1) {
          return (
            <pre
              key={index}
              className="my-1 overflow-x-auto rounded-lg border border-line bg-page p-3 font-mono text-[13px] text-ink-2"
            >
              {block.replace(/^[\w+#-]*\n/, '').trimEnd()}
            </pre>
          )
        }
        const content = block.trim()
        if (!content) return null
        return (
          <Fragment key={index}>{content.split('\n').map(renderLine)}</Fragment>
        )
      })}
    </div>
  )
}
