/**
 * Agent Hook - 在 Renderer 中使用 Agent
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import type { ModelMessage } from 'ai'
import type { AgentConfig, AgentStatus, AgentMessage, StreamEvent } from '../../../shared/types'

interface UseAgentOptions {
  onError?: (error: Error) => void
  onStreamEvent?: (event: StreamEvent) => void
}

interface UseAgentReturn {
  // 状态
  agentId: string | null
  status: AgentStatus | null
  isLoading: boolean
  isStreaming: boolean
  error: string | null

  // Agent 管理
  createAgent: (config: AgentConfig) => Promise<string | null>
  disposeAgent: () => Promise<void>
  refreshStatus: () => Promise<void>

  // 聊天
  chat: (messages: ModelMessage[]) => Promise<AgentMessage | null>
  streamChat: (messages: ModelMessage[], onText?: (text: string) => void) => Promise<void>
  cancelStream: () => Promise<void>
}

export function useAgent(options: UseAgentOptions = {}): UseAgentReturn {
  const { onError, onStreamEvent } = options

  const [agentId, setAgentId] = useState<string | null>(null)
  const [status, setStatus] = useState<AgentStatus | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const currentStreamId = useRef<string | null>(null)
  const streamCleanup = useRef<(() => void) | null>(null)

  // 清理流监听器
  useEffect(() => {
    return () => {
      if (streamCleanup.current) {
        streamCleanup.current()
      }
    }
  }, [])

  // 创建 Agent
  const createAgent = useCallback(
    async (config: AgentConfig): Promise<string | null> => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await window.agentAPI.createAgent(config)

        if (response.success && response.data) {
          setAgentId(response.data.id)
          // 获取初始状态
          const statusResponse = await window.agentAPI.getAgentStatus(response.data.id)
          if (statusResponse.success && statusResponse.data) {
            setStatus(statusResponse.data)
          }
          return response.data.id
        } else {
          const errorMsg = response.error || 'Failed to create agent'
          setError(errorMsg)
          onError?.(new Error(errorMsg))
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        onError?.(new Error(errorMsg))
        return null
      } finally {
        setIsLoading(false)
      }
    },
    [onError]
  )

  // 销毁 Agent
  const disposeAgent = useCallback(async (): Promise<void> => {
    if (!agentId) return

    setIsLoading(true)
    try {
      await window.agentAPI.disposeAgent(agentId)
      setAgentId(null)
      setStatus(null)
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error'
      setError(errorMsg)
      onError?.(new Error(errorMsg))
    } finally {
      setIsLoading(false)
    }
  }, [agentId, onError])

  // 刷新状态
  const refreshStatus = useCallback(async (): Promise<void> => {
    if (!agentId) return

    try {
      const response = await window.agentAPI.getAgentStatus(agentId)
      if (response.success && response.data) {
        setStatus(response.data)
      }
    } catch (err) {
      console.error('Failed to refresh status:', err)
    }
  }, [agentId])

  // 同步聊天
  const chat = useCallback(
    async (messages: ModelMessage[]): Promise<AgentMessage | null> => {
      if (!agentId) {
        setError('Agent not created')
        return null
      }

      setIsLoading(true)
      setError(null)

      try {
        const response = await window.agentAPI.chat(agentId, messages)

        if (response.success && response.data) {
          return response.data
        } else {
          const errorMsg = response.error || 'Chat failed'
          setError(errorMsg)
          onError?.(new Error(errorMsg))
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        onError?.(new Error(errorMsg))
        return null
      } finally {
        setIsLoading(false)
      }
    },
    [agentId, onError]
  )

  // 流式聊天
  const streamChat = useCallback(
    async (messages: ModelMessage[], onText?: (text: string) => void): Promise<void> => {
      if (!agentId) {
        setError('Agent not created')
        return
      }

      setIsStreaming(true)
      setError(null)

      const streamId = crypto.randomUUID()
      currentStreamId.current = streamId

      // 设置流事件监听
      const cleanup = window.agentAPI.onStreamEvent((data) => {
        if (data.streamId !== streamId) return

        const event = data.event
        onStreamEvent?.(event)

        switch (event.type) {
          case 'text-delta':
            onText?.((event.data as { text: string }).text)
            break
          case 'finish':
            setIsStreaming(false)
            currentStreamId.current = null
            break
          case 'error': {
            setIsStreaming(false)
            currentStreamId.current = null
            const errorData = event.data as { message: string }
            setError(errorData.message)
            onError?.(new Error(errorData.message))
            break
          }
        }
      })

      streamCleanup.current = cleanup

      try {
        await window.agentAPI.streamChat(agentId, messages, streamId)
      } catch (err) {
        setIsStreaming(false)
        currentStreamId.current = null
        const errorMsg = err instanceof Error ? err.message : 'Unknown error'
        setError(errorMsg)
        onError?.(new Error(errorMsg))
      } finally {
        cleanup()
        streamCleanup.current = null
      }
    },
    [agentId, onError, onStreamEvent]
  )

  // 取消流
  const cancelStream = useCallback(async (): Promise<void> => {
    if (currentStreamId.current) {
      await window.agentAPI.cancelStream(currentStreamId.current)
      setIsStreaming(false)
      currentStreamId.current = null
    }
  }, [])

  return {
    agentId,
    status,
    isLoading,
    isStreaming,
    error,
    createAgent,
    disposeAgent,
    refreshStatus,
    chat,
    streamChat,
    cancelStream
  }
}
