'use client'

import { useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import useSWR, { useSWRConfig } from 'swr'
import { ArrowUp, History, MessageCircle, SquarePen, X } from 'lucide-react'
import { api, fetcher } from '@/lib/api'
import ChatMarkdown from './chat-markdown'

const CONVERSATIONS_KEY = '/assistant/conversations/'
const MAX_LENGTH = 2000

const STARTERS = [
  'Help me plan my day',
  'Break a big task into small steps',
  'How do I stay consistent with coding?',
]

interface Conversation {
  id: number
  title: string
  created_at: string
  updated_at: string
}

interface ChatMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  created_at: string
}

function messagesKey(id: number) {
  return `${CONVERSATIONS_KEY}${id}/messages/`
}

function errorText(error: unknown) {
  if (isAxiosError(error) && typeof error.response?.data?.error === 'string') {
    return error.response.data.error
  }
  return 'Could not send your message. Try again.'
}

function formatWhen(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function HeaderButton({
  label,
  onClick,
  disabled,
  pressed,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  pressed?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      className={`rounded-md p-2 transition-colors hover:bg-ink/6 hover:text-ink disabled:pointer-events-none disabled:opacity-40 ${
        pressed ? 'bg-ink/6 text-ink' : 'text-ink-3'
      }`}
    >
      {children}
    </button>
  )
}

function UserBubble({ text }: { text: string }) {
  return (
    <div className="max-w-[85%] self-end whitespace-pre-wrap rounded-2xl rounded-br-md bg-ink/10 px-3.5 py-2 text-[14px] text-ink wrap-anywhere">
      {text}
    </div>
  )
}

export default function ChatWidget() {
  const { mutate } = useSWRConfig()
  const [open, setOpen] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState('')

  const launcherRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const conversations = useSWR<Conversation[]>(
    open && showHistory ? CONVERSATIONS_KEY : null,
    fetcher,
  )
  const thread = useSWR<ChatMessage[]>(
    open && activeId !== null ? messagesKey(activeId) : null,
    fetcher,
  )

  const messages = thread.data ?? []
  const sending = pending !== null
  const isEmpty = messages.length === 0 && !sending && !thread.isLoading && !thread.error

  useEffect(() => {
    if (open && !showHistory) inputRef.current?.focus()
  }, [open, showHistory, activeId])

  useEffect(() => {
    const node = scrollRef.current
    if (node && !showHistory) node.scrollTop = node.scrollHeight
  }, [messages.length, pending, error, open, showHistory])

  function close() {
    setOpen(false)
    launcherRef.current?.focus()
  }

  function openChat(id: number | null) {
    setActiveId(id)
    setShowHistory(false)
    setError('')
    inputRef.current?.focus()
  }

  async function send(raw: string) {
    const content = raw.trim()
    if (!content || sending) return

    setDraft('')
    setError('')
    setPending(content)

    let id = activeId
    let reply: ChatMessage
    try {
      if (id === null) {
        const { data } = await api.post<Conversation>(CONVERSATIONS_KEY)
        id = data.id
        setActiveId(id)
      }
      const { data } = await api.post<ChatMessage>(messagesKey(id), { content })
      reply = data
    } catch (err) {
      setPending(null)
      setDraft((current) => current || content)
      setError(errorText(err))
      return
    }

    const sent: ChatMessage = {
      id: -reply.id,
      role: 'user',
      content,
      created_at: reply.created_at,
    }
    mutate<ChatMessage[]>(
      messagesKey(id),
      (current) => [...(current ?? []), sent, reply],
      { revalidate: false },
    )
    setPending(null)
    mutate(CONVERSATIONS_KEY)
  }

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open assistant"
        aria-expanded={open}
        title="Ask Momentum"
        className={`fixed right-6 bottom-6 z-40 flex h-13 w-13 items-center justify-center rounded-full bg-invert text-invert-ink shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-colors hover:bg-invert/90 ${
          open ? 'invisible' : ''
        }`}
      >
        <MessageCircle className="h-6 w-6" />
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Momentum assistant"
          onKeyDown={(event) => {
            if (event.key === 'Escape') close()
          }}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-raised sm:inset-auto sm:right-6 sm:bottom-6 sm:h-[min(640px,calc(100dvh-3rem))] sm:w-100 sm:rounded-2xl sm:border sm:border-line-strong sm:shadow-[0_24px_64px_rgba(0,0,0,0.55)]"
        >
          <header className="flex items-center gap-1 border-b border-line py-2.5 pr-2.5 pl-4">
            <h2 className="min-w-0 flex-1 truncate text-[16px] font-semibold text-ink">
              {showHistory ? 'Your chats' : 'Ask Momentum'}
            </h2>
            <HeaderButton label="New chat" onClick={() => openChat(null)} disabled={sending}>
              <SquarePen className="h-4.5 w-4.5" />
            </HeaderButton>
            <HeaderButton
              label="Chat history"
              onClick={() => setShowHistory((value) => !value)}
              pressed={showHistory}
              disabled={sending}
            >
              <History className="h-4.5 w-4.5" />
            </HeaderButton>
            <HeaderButton label="Close" onClick={close}>
              <X className="h-4.5 w-4.5" />
            </HeaderButton>
          </header>

          {showHistory ? (
            <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
              {conversations.error ? (
                <p className="px-3 py-10 text-center text-[14px] text-danger">
                  Could not load your chats. Close this and try again.
                </p>
              ) : conversations.isLoading ? (
                <p className="px-3 py-10 text-center text-[14px] text-ink-3">Loading chats...</p>
              ) : !conversations.data?.length ? (
                <p className="px-3 py-10 text-center text-[14px] text-ink-3">
                  No chats yet. Your conversations will show up here.
                </p>
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {conversations.data.map((chat) => (
                    <li key={chat.id}>
                      <button
                        type="button"
                        onClick={() => openChat(chat.id)}
                        aria-current={chat.id === activeId}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[14px] transition-colors hover:bg-ink/6 ${
                          chat.id === activeId ? 'bg-ink/6 text-ink' : 'text-ink-2'
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {chat.title || 'Untitled chat'}
                        </span>
                        <span className="shrink-0 text-[12px] text-ink-3">
                          {formatWhen(chat.updated_at)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <>
              <div
                ref={scrollRef}
                data-lenis-prevent
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
              >
                <div role="log" className="flex min-h-full flex-col gap-4 p-4">
                  {thread.isLoading && !sending && (
                    <p className="py-10 text-center text-[14px] text-ink-3">Loading messages...</p>
                  )}

                  {thread.error && !sending && (
                    <p className="py-10 text-center text-[14px] text-danger">
                      Could not load this chat. Open it again from your history.
                    </p>
                  )}

                  {isEmpty && (
                    <div className="mt-auto flex flex-col gap-4">
                      <div>
                        <p className="text-[16px] font-medium text-ink">What are you working on?</p>
                        <p className="mt-1 text-[14px] text-ink-3">
                          Get help planning, focusing, or getting unstuck.
                        </p>
                      </div>
                      <div className="flex flex-col items-start gap-2">
                        {STARTERS.map((starter) => (
                          <button
                            key={starter}
                            type="button"
                            onClick={() => send(starter)}
                            className="rounded-lg border border-line-strong px-3 py-2 text-left text-[14px] text-ink-2 transition-colors hover:bg-ink/6 hover:text-ink"
                          >
                            {starter}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {messages.map((message) =>
                    message.role === 'user' ? (
                      <UserBubble key={message.id} text={message.content} />
                    ) : (
                      <div key={message.id} className="text-[14px] leading-relaxed text-ink-2">
                        <ChatMarkdown text={message.content} />
                      </div>
                    ),
                  )}

                  {pending !== null && (
                    <>
                      <UserBubble text={pending} />
                      <p className="text-[14px] text-ink-3 motion-safe:animate-pulse">Thinking...</p>
                    </>
                  )}
                </div>
              </div>

              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  send(draft)
                }}
                className="border-t border-line p-3"
              >
                {error && (
                  <p role="alert" className="mb-2 px-1 text-[14px] text-danger">
                    {error}
                  </p>
                )}
                <div className="flex items-end gap-2 rounded-xl border border-line-strong bg-surface p-1.5 pl-3 focus-within:border-ink-4">
                  <textarea
                    ref={inputRef}
                    data-lenis-prevent
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault()
                        send(draft)
                      }
                    }}
                    rows={1}
                    maxLength={MAX_LENGTH}
                    placeholder="Ask anything"
                    aria-label="Message"
                    className="field-sizing-content max-h-32 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[14px] text-ink outline-none placeholder:text-ink-3"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    aria-label="Send"
                    title="Send"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-invert text-invert-ink transition-colors hover:bg-invert/90 disabled:bg-ink/10 disabled:text-ink-3"
                  >
                    <ArrowUp className="h-4.5 w-4.5" />
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      )}
    </>
  )
}
