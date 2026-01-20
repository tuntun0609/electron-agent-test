/**
 * Chat Hook - 管理聊天状态和消息
 */

import { useState, useCallback, useRef } from 'react'
import type { ModelMessage } from 'ai'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
  isStreaming?: boolean
}

interface UseChatOptions {
  initialMessages?: ChatMessage[]
  systemPrompt?: string
}

interface UseChatReturn {
  messages: ChatMessage[]
  input: string
  setInput: (input: string) => void
  isGenerating: boolean

  // 消息管理
  addUserMessage: (content: string) => ModelMessage[]
  addAssistantMessage: (content: string) => void
  updateStreamingMessage: (content: string) => void
  finalizeStreamingMessage: () => void
  clearMessages: () => void

  // 辅助方法
  getModelMessages: () => ModelMessage[]
}

export function useChat(options: UseChatOptions = {}): UseChatReturn {
  const { initialMessages = [], systemPrompt } = options

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [input, setInput] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)

  const streamingMessageId = useRef<string | null>(null)

  // 添加用户消息
  const addUserMessage = useCallback(
    (content: string): ModelMessage[] => {
      const userMessage: ChatMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content,
        timestamp: Date.now()
      }

      setMessages((prev) => [...prev, userMessage])
      setInput('')
      setIsGenerating(true)

      // 返回用于发送的 ModelMessages
      const ModelMessages: ModelMessage[] = messages.map((m) => ({
        role: m.role,
        content: m.content
      }))

      ModelMessages.push({
        role: 'user',
        content
      })

      return ModelMessages
    },
    [messages]
  )

  // 添加助手消息
  const addAssistantMessage = useCallback((content: string): void => {
    const assistantMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content,
      timestamp: Date.now()
    }

    setMessages((prev) => [...prev, assistantMessage])
    setIsGenerating(false)
  }, [])

  // 更新流式消息
  const updateStreamingMessage = useCallback((content: string): void => {
    setMessages((prev) => {
      // 查找或创建流式消息
      const existingIndex = prev.findIndex((m) => m.id === streamingMessageId.current)

      if (existingIndex >= 0) {
        // 更新现有消息
        const updated = [...prev]
        updated[existingIndex] = {
          ...updated[existingIndex],
          content: updated[existingIndex].content + content
        }
        return updated
      } else {
        // 创建新的流式消息
        const newId = crypto.randomUUID()
        streamingMessageId.current = newId
        return [
          ...prev,
          {
            id: newId,
            role: 'assistant' as const,
            content,
            timestamp: Date.now(),
            isStreaming: true
          }
        ]
      }
    })
  }, [])

  // 完成流式消息
  const finalizeStreamingMessage = useCallback((): void => {
    if (streamingMessageId.current) {
      setMessages((prev) =>
        prev.map((m) => (m.id === streamingMessageId.current ? { ...m, isStreaming: false } : m))
      )
      streamingMessageId.current = null
    }
    setIsGenerating(false)
  }, [])

  // 清空消息
  const clearMessages = useCallback((): void => {
    setMessages([])
    streamingMessageId.current = null
    setIsGenerating(false)
  }, [])

  // 获取 ModelMessages 格式
  const getModelMessages = useCallback((): ModelMessage[] => {
    const ModelMessages: ModelMessage[] = []

    if (systemPrompt) {
      ModelMessages.push({
        role: 'system',
        content: systemPrompt
      })
    }

    for (const m of messages) {
      ModelMessages.push({
        role: m.role,
        content: m.content
      })
    }

    return ModelMessages
  }, [messages, systemPrompt])

  return {
    messages,
    input,
    setInput,
    isGenerating,
    addUserMessage,
    addAssistantMessage,
    updateStreamingMessage,
    finalizeStreamingMessage,
    clearMessages,
    getModelMessages
  }
}
