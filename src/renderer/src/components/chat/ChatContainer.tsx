/**
 * 聊天容器组件 - 整合所有聊天相关组件
 */

import { useState, useRef, useEffect, useCallback } from 'react'
import { useAgent, useChat } from '../../hooks'
import { ChatMessage } from './ChatMessage'
import { ChatInput } from './ChatInput'
import { ModeSelector } from './ModeSelector'
import { ConfigPanel } from './ConfigPanel'
import { Button } from '../ui/button'
import type { AgentMode, AgentConfig } from '../../../../shared/types'

export function ChatContainer(): React.JSX.Element {
  const [mode, setMode] = useState<AgentMode>('local')
  const [showConfig, setShowConfig] = useState(true)

  const messagesEndRef = useRef<HTMLDivElement>(null)

  const {
    agentId,
    status,
    isLoading: agentLoading,
    error: agentError,
    createAgent,
    disposeAgent,
    streamChat
  } = useAgent({
    onError: (err) => console.error('Agent error:', err)
  })

  const {
    messages,
    input,
    setInput,
    isGenerating,
    addUserMessage,
    updateStreamingMessage,
    finalizeStreamingMessage,
    clearMessages
  } = useChat()

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // 连接 Agent
  const handleConnect = useCallback(
    async (config: AgentConfig) => {
      const id = await createAgent(config)
      if (id) {
        setShowConfig(false)
      }
    },
    [createAgent]
  )

  // 断开连接
  const handleDisconnect = useCallback(async () => {
    await disposeAgent()
    setShowConfig(true)
    clearMessages()
  }, [disposeAgent, clearMessages])

  // 发送消息
  const handleSend = useCallback(async () => {
    if (!input.trim() || !agentId || isGenerating) return

    const ModelMessages = addUserMessage(input)

    await streamChat(ModelMessages, (text) => {
      updateStreamingMessage(text)
    })

    finalizeStreamingMessage()
  }, [
    input,
    agentId,
    isGenerating,
    addUserMessage,
    streamChat,
    updateStreamingMessage,
    finalizeStreamingMessage
  ])

  const isConnected = !!agentId && status?.connected

  return (
    <div className="flex flex-col h-full bg-white dark:bg-gray-900">
      {/* 头部 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">AI Agent</h1>
          {isConnected && (
            <span className="flex items-center gap-1.5 text-sm text-green-600 dark:text-green-400">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              已连接
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isConnected && (
            <>
              <Button variant="outline" size="sm" onClick={clearMessages}>
                清空对话
              </Button>
              <Button variant="outline" size="sm" onClick={handleDisconnect}>
                断开连接
              </Button>
            </>
          )}
          {!isConnected && (
            <Button variant="outline" size="sm" onClick={() => setShowConfig(!showConfig)}>
              {showConfig ? '隐藏配置' : '显示配置'}
            </Button>
          )}
        </div>
      </div>

      {/* 配置区域 */}
      {showConfig && !isConnected && (
        <div className="border-b border-gray-200 dark:border-gray-700">
          <ModeSelector currentMode={mode} onModeChange={setMode} disabled={agentLoading} />
          <ConfigPanel mode={mode} onConnect={handleConnect} isConnecting={agentLoading} />
        </div>
      )}

      {/* 错误提示 */}
      {agentError && (
        <div className="px-4 py-2 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm">
          {agentError}
        </div>
      )}

      {/* 消息列表 */}
      <div className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <div className="text-6xl mb-4">🤖</div>
            <p className="text-lg">{isConnected ? '开始对话吧！' : '请先连接 Agent'}</p>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* 输入区域 */}
      <ChatInput
        value={input}
        onChange={setInput}
        onSend={handleSend}
        disabled={!isConnected || isGenerating}
        placeholder={
          isConnected ? (isGenerating ? 'AI 正在思考...' : '输入消息...') : '请先连接 Agent'
        }
      />
    </div>
  )
}
