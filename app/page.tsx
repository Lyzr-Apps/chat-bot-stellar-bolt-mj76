'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent, extractText } from '@/lib/aiAgent'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { FiSend, FiPlus, FiMessageSquare, FiMenu, FiX, FiChevronDown, FiAlertCircle, FiRefreshCw, FiCpu, FiZap } from 'react-icons/fi'

// ─── Types ───────────────────────────────────────────────────────────────────

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  error?: boolean
}

interface Conversation {
  id: string
  title: string
  messages: Message[]
  sessionId: string
  createdAt: Date
  updatedAt: Date
}

// ─── Constants ───────────────────────────────────────────────────────────────

const AGENT_ID = '699d73a2387a28c859a642e6'
const AGENT_NAME = 'Chat Agent'

const STARTER_PROMPTS = [
  'What can you help me with?',
  'Tell me a fun fact',
  'Help me brainstorm ideas',
]

function createSampleConversations(): Conversation[] {
  const now = Date.now()
  return [
    {
      id: 'sample-1',
      title: 'Fun facts about space',
      sessionId: 'sample-session-1',
      createdAt: new Date(now - 3600000),
      updatedAt: new Date(now - 3600000),
      messages: [
        { id: 's1m1', role: 'user', content: 'Tell me a fun fact about space', timestamp: new Date(now - 3600000) },
        { id: 's1m2', role: 'assistant', content: 'Here is a fascinating fact: **A day on Venus is longer than a year on Venus!** Venus takes about 243 Earth days to rotate once on its axis, but only about 225 Earth days to orbit the Sun. So a single Venusian day is actually longer than its entire year.\n\nAdditionally, Venus rotates in the opposite direction to most planets, meaning the Sun rises in the west and sets in the east there.', timestamp: new Date(now - 3599000) },
        { id: 's1m3', role: 'user', content: 'That is amazing! Any more?', timestamp: new Date(now - 3500000) },
        { id: 's1m4', role: 'assistant', content: 'Absolutely! Here are a few more:\n\n- **Neutron stars are incredibly dense.** A teaspoon of neutron star material would weigh about 6 billion tons on Earth.\n\n- **Space is completely silent.** Since there is no atmosphere in space, sound has no medium to travel through.\n\n- **The footprints on the Moon will last for millions of years.** There is no wind or water erosion on the Moon to wash them away.\n\n- **There are more stars in the universe than grains of sand on all of Earth\'s beaches.** The observable universe contains an estimated 200 billion to 2 trillion galaxies, each with billions of stars.', timestamp: new Date(now - 3499000) },
      ],
    },
    {
      id: 'sample-2',
      title: 'Brainstorming app ideas',
      sessionId: 'sample-session-2',
      createdAt: new Date(now - 7200000),
      updatedAt: new Date(now - 7200000),
      messages: [
        { id: 's2m1', role: 'user', content: 'Help me brainstorm ideas for a productivity app', timestamp: new Date(now - 7200000) },
        { id: 's2m2', role: 'assistant', content: 'Here are some creative productivity app ideas:\n\n### 1. Focus Flow\nA distraction-blocking app that uses AI to learn your work patterns and automatically adjusts your notification settings, blocks distracting websites, and suggests optimal break times.\n\n### 2. MicroTask\nBreaks large projects into tiny 5-minute tasks. Uses gamification with streaks and achievements to keep momentum going.\n\n### 3. Context Switcher\nDesigned for people who juggle multiple projects. Saves your entire workspace state (open tabs, documents, notes) and lets you switch between project contexts instantly.\n\nWould you like me to dive deeper into any of these?', timestamp: new Date(now - 7199000) },
      ],
    },
    {
      id: 'sample-3',
      title: 'What can you help with?',
      sessionId: 'sample-session-3',
      createdAt: new Date(now - 86400000),
      updatedAt: new Date(now - 86400000),
      messages: [
        { id: 's3m1', role: 'user', content: 'What can you help me with?', timestamp: new Date(now - 86400000) },
        { id: 's3m2', role: 'assistant', content: 'I can help you with a wide variety of tasks! Here are some things I excel at:\n\n- **Writing & Editing** -- drafting emails, articles, reports, and creative content\n- **Brainstorming** -- generating ideas for projects, businesses, or creative endeavors\n- **Research & Analysis** -- summarizing topics, comparing options, and explaining concepts\n- **Problem Solving** -- working through technical challenges or strategic decisions\n- **Learning** -- explaining complex topics in simple terms\n- **Planning** -- creating outlines, schedules, and action plans\n\nFeel free to ask me anything and I will do my best to assist!', timestamp: new Date(now - 86399000) },
      ],
    },
  ]
}

// ─── Markdown Renderer ──────────────────────────────────────────────────────

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ─── Typing Indicator ────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-4 py-3">
      <div className="flex gap-1">
        <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0ms' }} />
        <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '150ms' }} />
        <span className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '300ms' }} />
      </div>
    </div>
  )
}

// ─── Timestamp formatter ─────────────────────────────────────────────────────

function formatTimestamp(date: Date) {
  const now = new Date()
  const d = new Date(date)
  const diffMs = now.getTime() - d.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function formatMessageTime(date: Date) {
  const d = new Date(date)
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
}

// ─── ErrorBoundary ───────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Page() {
  // State
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showScrollButton, setShowScrollButton] = useState(false)
  const [sampleDataOn, setSampleDataOn] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [hoveredMessageId, setHoveredMessageId] = useState<string | null>(null)
  const [sampleConversations, setSampleConversations] = useState<Conversation[]>([])

  // Initialize sample data on client only to avoid hydration mismatch
  useEffect(() => {
    setSampleConversations(createSampleConversations())
  }, [])

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Derived
  const displayConversations = sampleDataOn ? [...sampleConversations, ...conversations] : conversations
  const sortedConversations = [...displayConversations].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  const activeConversation = displayConversations.find((c) => c.id === activeConversationId) ?? null
  const activeMessages = Array.isArray(activeConversation?.messages) ? activeConversation.messages : []

  // Auto-scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [activeMessages.length, isLoading, scrollToBottom])

  // Track scroll position for scroll-to-bottom FAB
  const handleScroll = useCallback(() => {
    const container = messagesContainerRef.current
    if (!container) return
    const { scrollTop, scrollHeight, clientHeight } = container
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 100
    setShowScrollButton(!isNearBottom)
  }, [])

  // Resize textarea
  const resizeTextarea = useCallback(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'
  }, [])

  useEffect(() => {
    resizeTextarea()
  }, [inputValue, resizeTextarea])

  // Close sidebar on mobile by default
  useEffect(() => {
    const checkMobile = () => {
      if (window.innerWidth < 768) {
        setSidebarOpen(false)
      }
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // ─── Handlers ────────────────────────────────────────────────────────────

  const createNewConversation = useCallback((): Conversation => {
    const conv: Conversation = {
      id: crypto.randomUUID(),
      title: 'New Chat',
      messages: [],
      sessionId: crypto.randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    setConversations((prev) => [conv, ...prev])
    setActiveConversationId(conv.id)
    return conv
  }, [])

  const handleNewChat = useCallback(() => {
    createNewConversation()
    setInputValue('')
    if (window.innerWidth < 768) {
      setSidebarOpen(false)
    }
  }, [createNewConversation])

  const handleSelectConversation = useCallback((id: string) => {
    setActiveConversationId(id)
    if (window.innerWidth < 768) {
      setSidebarOpen(false)
    }
  }, [])

  const handleSend = useCallback(
    async (messageText?: string) => {
      const text = (messageText ?? inputValue).trim()
      if (!text || isLoading) return

      setInputValue('')
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
      }

      // Get or create conversation
      let conv = activeConversation
      let convId = activeConversationId

      if (!conv || sampleDataOn && conv.id.startsWith('sample-')) {
        const newConv = createNewConversation()
        conv = newConv
        convId = newConv.id
      }

      if (!convId) return

      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: 'user',
        content: text,
        timestamp: new Date(),
      }

      // Update conversation with user message
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c
          const isFirst = c.messages.length === 0
          return {
            ...c,
            messages: [...c.messages, userMessage],
            title: isFirst ? (text.length > 30 ? text.slice(0, 30) + '...' : text) : c.title,
            updatedAt: new Date(),
          }
        })
      )

      setIsLoading(true)
      setActiveAgentId(AGENT_ID)

      try {
        const currentConv = conversations.find((c) => c.id === convId) ?? conv
        const result = await callAIAgent(text, AGENT_ID, {
          session_id: currentConv?.sessionId,
        })

        if (result.success) {
          let responseText = extractText(result.response)

          if (!responseText && result?.response?.result?.response) {
            responseText = result.response.result.response
          }

          if (!responseText) {
            responseText = 'I received your message but could not generate a response. Please try again.'
          }

          const assistantMessage: Message = {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: responseText,
            timestamp: new Date(),
          }

          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== convId) return c
              return {
                ...c,
                messages: [...c.messages, assistantMessage],
                updatedAt: new Date(),
              }
            })
          )
        } else {
          const errorMessage: Message = {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: result?.error ?? 'An unexpected error occurred. Please try again.',
            timestamp: new Date(),
            error: true,
          }

          setConversations((prev) =>
            prev.map((c) => {
              if (c.id !== convId) return c
              return {
                ...c,
                messages: [...c.messages, errorMessage],
                updatedAt: new Date(),
              }
            })
          )
        }
      } catch (err) {
        const errorMessage: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: 'A network error occurred. Please check your connection and try again.',
          timestamp: new Date(),
          error: true,
        }

        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== convId) return c
            return {
              ...c,
              messages: [...c.messages, errorMessage],
              updatedAt: new Date(),
            }
          })
        )
      } finally {
        setIsLoading(false)
        setActiveAgentId(null)
      }
    },
    [inputValue, isLoading, activeConversation, activeConversationId, sampleDataOn, createNewConversation, conversations]
  )

  const handleRetry = useCallback(
    (errorMessageId: string) => {
      if (!activeConversation) return
      const msgs = Array.isArray(activeConversation.messages) ? activeConversation.messages : []
      const errorIdx = msgs.findIndex((m) => m.id === errorMessageId)
      if (errorIdx < 1) return
      const lastUserMsg = msgs[errorIdx - 1]
      if (lastUserMsg?.role !== 'user') return

      // Remove the error message
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== activeConversationId) return c
          return {
            ...c,
            messages: c.messages.filter((m) => m.id !== errorMessageId),
          }
        })
      )

      // Re-send
      handleSend(lastUserMsg.content)
    },
    [activeConversation, activeConversationId, handleSend]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend]
  )

  // ─── Render ────────────────────────────────────────────────────────────

  return (
    <ErrorBoundary>
      <div className="h-screen flex flex-col overflow-hidden font-sans" style={{ background: 'linear-gradient(135deg, hsl(0 0% 99%) 0%, hsl(210 10% 98%) 35%, hsl(0 0% 98%) 70%, hsl(220 8% 99%) 100%)', letterSpacing: '-0.01em', lineHeight: '1.55' }}>
        {/* ─── Header ─────────────────────────────────────────────────── */}
        <header className="h-14 flex items-center justify-between px-4 border-b border-border/60 bg-white/70 backdrop-blur-xl z-30 shrink-0" style={{ borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-accent transition-colors duration-200" aria-label="Toggle sidebar">
              {sidebarOpen ? <FiX className="w-5 h-5 text-foreground/70" /> : <FiMenu className="w-5 h-5 text-foreground/70" />}
            </button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-foreground flex items-center justify-center">
                <FiMessageSquare className="w-4 h-4 text-white" />
              </div>
              <h1 className="text-base font-semibold tracking-tight text-foreground">Chat Agent</h1>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground font-medium">Sample Data</span>
              <Switch checked={sampleDataOn} onCheckedChange={(checked) => { setSampleDataOn(checked); if (checked && !activeConversationId) { setActiveConversationId('sample-1'); } if (!checked && activeConversationId?.startsWith('sample-')) { setActiveConversationId(null); } }} />
            </div>
            <Button onClick={handleNewChat} variant="outline" size="sm" className="gap-1.5 text-xs font-medium h-8 rounded-lg border-border/60 hover:bg-accent/80">
              <FiPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Chat</span>
            </Button>
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden relative">
          {/* ─── Sidebar Overlay (mobile) ─────────────────────────── */}
          {sidebarOpen && (
            <div className="fixed inset-0 bg-black/20 backdrop-blur-sm z-20 md:hidden" onClick={() => setSidebarOpen(false)} />
          )}

          {/* ─── Sidebar ──────────────────────────────────────────── */}
          <aside className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} fixed md:relative z-20 md:z-auto w-[280px] h-full flex flex-col transition-transform duration-300 ease-in-out shrink-0`} style={{ background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', borderRight: '1px solid rgba(0,0,0,0.06)' }}>
            {/* Sidebar Header */}
            <div className="p-3 shrink-0">
              <Button onClick={handleNewChat} variant="outline" className="w-full justify-start gap-2 text-sm font-medium h-10 rounded-xl border-border/50 hover:bg-accent/80 transition-colors duration-200">
                <FiPlus className="w-4 h-4" />
                New Chat
              </Button>
            </div>

            <Separator className="opacity-50" />

            {/* Conversations List */}
            <ScrollArea className="flex-1 px-2 py-2">
              {sortedConversations.length === 0 ? (
                <div className="px-3 py-8 text-center">
                  <FiMessageSquare className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-xs text-muted-foreground/60">No conversations yet</p>
                  <p className="text-xs text-muted-foreground/40 mt-1">Start a new chat to begin</p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  {sortedConversations.map((conv) => {
                    const isActive = conv.id === activeConversationId
                    const msgCount = Array.isArray(conv.messages) ? conv.messages.length : 0
                    return (
                      <button key={conv.id} onClick={() => handleSelectConversation(conv.id)} className={`w-full text-left px-3 py-2.5 rounded-xl transition-all duration-200 group ${isActive ? 'bg-accent/90 shadow-sm' : 'hover:bg-accent/50'}`}>
                        <div className="flex items-start gap-2.5">
                          <FiMessageSquare className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-foreground' : 'text-muted-foreground/50'}`} />
                          <div className="min-w-0 flex-1">
                            <p className={`text-sm truncate ${isActive ? 'font-medium text-foreground' : 'text-foreground/80'}`}>
                              {conv.title}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[11px] text-muted-foreground/60">{formatTimestamp(conv.updatedAt)}</span>
                              <span className="text-[11px] text-muted-foreground/40">{msgCount} msg{msgCount !== 1 ? 's' : ''}</span>
                            </div>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </ScrollArea>

            {/* Agent Info */}
            <div className="p-3 shrink-0 border-t border-border/30">
              <div className="rounded-xl p-3" style={{ background: 'rgba(0,0,0,0.02)' }}>
                <div className="flex items-center gap-2 mb-1.5">
                  <FiCpu className="w-3.5 h-3.5 text-muted-foreground/70" />
                  <span className="text-[11px] font-medium text-muted-foreground/70 uppercase tracking-wider">Agent</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full shrink-0 ${activeAgentId === AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-emerald-400'}`} />
                  <span className="text-xs font-medium text-foreground/80">{AGENT_NAME}</span>
                </div>
                <p className="text-[11px] text-muted-foreground/50 mt-1 ml-4">GPT-4.1 powered assistant</p>
              </div>
            </div>
          </aside>

          {/* ─── Main Chat Area ───────────────────────────────────── */}
          <main className="flex-1 flex flex-col min-w-0 relative">
            {/* Messages */}
            <div ref={messagesContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto">
              {activeMessages.length === 0 ? (
                /* ─── Empty State ──────────────────────────────── */
                <div className="flex flex-col items-center justify-center h-full px-4 py-12">
                  <div className="max-w-md w-full text-center space-y-6">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-foreground/5 mb-2">
                      <FiZap className="w-7 h-7 text-foreground/30" />
                    </div>
                    <div>
                      <h2 className="text-xl font-semibold text-foreground tracking-tight mb-2">How can I help you today?</h2>
                      <p className="text-sm text-muted-foreground leading-relaxed">Start a conversation with the Chat Agent. Ask questions, brainstorm ideas, or explore topics together.</p>
                    </div>

                    <div className="space-y-2 pt-2">
                      {STARTER_PROMPTS.map((prompt) => (
                        <button key={prompt} onClick={() => handleSend(prompt)} className="w-full text-left px-4 py-3 rounded-xl text-sm transition-all duration-200 hover:shadow-sm" style={{ background: 'rgba(255,255,255,0.8)', backdropFilter: 'blur(8px)', border: '1px solid rgba(0,0,0,0.06)' }}>
                          <span className="text-foreground/80">{prompt}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                /* ─── Messages List ───────────────────────────── */
                <div className="max-w-3xl mx-auto w-full px-4 py-6 space-y-1">
                  {activeMessages.map((msg) => (
                    <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`} onMouseEnter={() => setHoveredMessageId(msg.id)} onMouseLeave={() => setHoveredMessageId(null)}>
                      <div className="relative max-w-[85%] sm:max-w-[75%] group">
                        <div className={`px-4 py-3 rounded-2xl ${msg.role === 'user' ? 'bg-foreground text-primary-foreground rounded-br-md' : msg.error ? 'bg-red-50 border border-red-200/60 text-foreground rounded-bl-md' : 'rounded-bl-md'}`} style={msg.role === 'assistant' && !msg.error ? { background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(12px)', border: '1px solid rgba(0,0,0,0.05)' } : undefined}>
                          {msg.role === 'user' ? (
                            <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                          ) : msg.error ? (
                            <div className="space-y-2">
                              <div className="flex items-start gap-2">
                                <FiAlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                                <p className="text-sm text-red-700">{msg.content}</p>
                              </div>
                              <Button variant="outline" size="sm" onClick={() => handleRetry(msg.id)} className="h-7 text-xs gap-1.5 border-red-200 text-red-600 hover:bg-red-50 rounded-lg">
                                <FiRefreshCw className="w-3 h-3" />
                                Retry
                              </Button>
                            </div>
                          ) : (
                            renderMarkdown(msg.content)
                          )}
                        </div>
                        {/* Timestamp on hover */}
                        <div className={`absolute ${msg.role === 'user' ? 'right-1' : 'left-1'} -bottom-5 transition-opacity duration-200 ${hoveredMessageId === msg.id ? 'opacity-100' : 'opacity-0'}`}>
                          <span className="text-[10px] text-muted-foreground/50 whitespace-nowrap">{formatMessageTime(msg.timestamp)}</span>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Typing indicator */}
                  {isLoading && (
                    <div className="flex justify-start">
                      <div className="max-w-[85%] sm:max-w-[75%]">
                        <div className="rounded-2xl rounded-bl-md" style={{ background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(12px)', border: '1px solid rgba(0,0,0,0.05)' }}>
                          <TypingIndicator />
                        </div>
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} className="h-4" />
                </div>
              )}
            </div>

            {/* Scroll-to-bottom FAB */}
            {showScrollButton && activeMessages.length > 0 && (
              <button onClick={scrollToBottom} className="absolute bottom-24 left-1/2 -translate-x-1/2 p-2 rounded-full shadow-lg transition-all duration-200 hover:shadow-xl z-10" style={{ background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(12px)', border: '1px solid rgba(0,0,0,0.08)' }}>
                <FiChevronDown className="w-5 h-5 text-foreground/60" />
              </button>
            )}

            {/* ─── Input Bar ──────────────────────────────────── */}
            <div className="shrink-0 px-4 pb-4 pt-2">
              <div className="max-w-3xl mx-auto w-full">
                <div className="flex items-end gap-2 rounded-2xl px-4 py-3 transition-shadow duration-200 focus-within:shadow-lg" style={{ background: 'rgba(255,255,255,0.85)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', border: '1px solid rgba(0,0,0,0.08)', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
                  <textarea ref={textareaRef} value={inputValue} onChange={(e) => setInputValue(e.target.value)} onKeyDown={handleKeyDown} placeholder="Type a message..." rows={1} disabled={isLoading} className="flex-1 resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none disabled:opacity-50 max-h-40 leading-relaxed py-0.5" style={{ minHeight: '24px' }} />
                  <button onClick={() => handleSend()} disabled={!inputValue.trim() || isLoading} className="p-2 rounded-xl bg-foreground text-primary-foreground disabled:opacity-30 hover:opacity-90 transition-all duration-200 shrink-0 disabled:cursor-not-allowed" aria-label="Send message">
                    <FiSend className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-center text-[11px] text-muted-foreground/40 mt-2">Press Enter to send, Shift + Enter for new line</p>
              </div>
            </div>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
