/**
 * Web Agent - 纯 Web 模式 AI Agent
 * 通过 HTTP API 调用远程 AI 服务
 */

import type { ModelMessage } from 'ai'
import { BaseAgent } from './base-agent'
import type {
  AgentConfig,
  AgentMessage,
  WebModeConfig,
  StreamEvent
} from '../../shared/types'

export class WebAgent extends BaseAgent {
  private modeConfig: WebModeConfig
  private abortController: AbortController | null = null

  constructor(config: AgentConfig) {
    super(config)
    if (config.modeConfig.mode !== 'web') {
      throw new Error('WebAgent requires web mode config')
    }
    this.modeConfig = config.modeConfig
  }

  async initialize(): Promise<void> {
    try {
      // 验证端点可用性
      await this.healthCheck()
      this._ready = true
      this._connected = true
      this.clearError()
      this.updateActivity()
    } catch (error) {
      this.setError(error instanceof Error ? error.message : 'Failed to initialize web agent')
      throw error
    }
  }

  private async healthCheck(): Promise<void> {
    const { endpoint, headers } = this.modeConfig

    try {
      const response = await fetch(`${endpoint}/health`, {
        method: 'GET',
        headers: {
          ...headers
        },
        signal: AbortSignal.timeout(5000)
      })

      if (!response.ok) {
        // 健康检查失败不一定是错误，可能端点不支持
        console.warn('Health check failed, but continuing...')
      }
    } catch (error) {
      // 健康检查失败，但仍然尝试连接
      console.warn('Health check error:', error)
    }
  }

  async dispose(): Promise<void> {
    if (this.abortController) {
      this.abortController.abort()
      this.abortController = null
    }
    this._ready = false
    this._connected = false
  }

  async chat(messages: ModelMessage[]): Promise<AgentMessage> {
    if (!this._ready) {
      throw new Error('Web Agent not ready')
    }

    this.updateActivity()

    const { endpoint, headers } = this.modeConfig

    const response = await fetch(`${endpoint}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers
      },
      body: JSON.stringify({
        messages,
        systemPrompt: this.config.systemPrompt,
        maxTokens: this.config.maxTokens,
        temperature: this.config.temperature,
        model: this.modeConfig.provider?.model,
        provider: this.modeConfig.provider?.provider
      })
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Web API error: ${response.status} - ${error}`)
    }

    const data = await response.json()

    return this.createMessage('assistant', data.content, {
      model: data.model || this.modeConfig.provider?.model,
      provider: this.modeConfig.provider?.provider,
      usage: data.usage
    })
  }

  async streamChat(
    messages: ModelMessage[],
    onEvent: (event: StreamEvent) => void
  ): Promise<void> {
    if (!this._ready) {
      throw new Error('Web Agent not ready')
    }

    this.updateActivity()
    this.abortController = new AbortController()

    const { endpoint, headers } = this.modeConfig

    try {
      onEvent({ type: 'start', data: {} })

      const response = await fetch(`${endpoint}/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          ...headers
        },
        body: JSON.stringify({
          messages,
          systemPrompt: this.config.systemPrompt,
          maxTokens: this.config.maxTokens,
          temperature: this.config.temperature,
          model: this.modeConfig.provider?.model,
          provider: this.modeConfig.provider?.provider
        }),
        signal: this.abortController.signal
      })

      if (!response.ok) {
        const error = await response.text()
        throw new Error(`Web API error: ${response.status} - ${error}`)
      }

      if (!response.body) {
        throw new Error('Response body is null')
      }

      // 处理 SSE 流
      await this.processSSEStream(response.body, onEvent)
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        onEvent({
          type: 'finish',
          data: { finishReason: 'stop' }
        })
        return
      }

      onEvent({
        type: 'error',
        data: {
          message: error instanceof Error ? error.message : 'Unknown error',
          code: 'WEB_STREAM_ERROR'
        }
      })
      throw error
    } finally {
      this.abortController = null
    }
  }

  private async processSSEStream(
    body: ReadableStream<Uint8Array>,
    onEvent: (event: StreamEvent) => void
  ): Promise<void> {
    const reader = body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()

        if (done) {
          break
        }

        buffer += decoder.decode(value, { stream: true })

        // 解析 SSE 事件
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim()

            if (data === '[DONE]') {
              onEvent({
                type: 'finish',
                data: { finishReason: 'stop' }
              })
              return
            }

            try {
              const parsed = JSON.parse(data)
              this.handleSSEEvent(parsed, onEvent)
            } catch {
              // 忽略解析错误
            }
          }
        }
      }

      // 处理剩余数据
      if (buffer.startsWith('data: ')) {
        const data = buffer.slice(6).trim()
        if (data && data !== '[DONE]') {
          try {
            const parsed = JSON.parse(data)
            this.handleSSEEvent(parsed, onEvent)
          } catch {
            // 忽略解析错误
          }
        }
      }

      onEvent({
        type: 'finish',
        data: { finishReason: 'stop' }
      })
    } finally {
      reader.releaseLock()
    }
  }

  private handleSSEEvent(data: unknown, onEvent: (event: StreamEvent) => void): void {
    const event = data as Record<string, unknown>

    // 处理不同格式的 SSE 事件
    if (event.type) {
      // 标准格式
      onEvent(event as StreamEvent)
    } else if (event.choices && Array.isArray(event.choices)) {
      // OpenAI 兼容格式
      const choice = event.choices[0] as Record<string, unknown>
      const delta = choice.delta as Record<string, unknown> | undefined

      if (delta?.content) {
        onEvent({
          type: 'text-delta',
          data: { text: delta.content as string }
        })
      }

      if (choice.finish_reason) {
        onEvent({
          type: 'finish',
          data: {
            finishReason: this.mapFinishReason(choice.finish_reason as string),
            usage: event.usage as {
              promptTokens: number
              completionTokens: number
              totalTokens: number
            }
          }
        })
      }
    } else if (event.content || event.text) {
      // 简单文本格式
      onEvent({
        type: 'text-delta',
        data: { text: (event.content || event.text) as string }
      })
    }
  }

  private mapFinishReason(reason: string): 'stop' | 'tool-calls' | 'length' | 'error' {
    switch (reason) {
      case 'stop':
      case 'end_turn':
        return 'stop'
      case 'tool_calls':
      case 'function_call':
        return 'tool-calls'
      case 'length':
      case 'max_tokens':
        return 'length'
      default:
        return 'stop'
    }
  }

  /**
   * 取消当前流式请求
   */
  cancelStream(): void {
    if (this.abortController) {
      this.abortController.abort()
    }
  }
}
