/**
 * Local Agent - 本地模式 AI Agent
 * 直接在 Electron 主进程中调用 AI SDK
 */

import { streamText, generateText, type ModelMessage, type LanguageModel } from 'ai'
import { BaseAgent } from './base-agent'
import type {
  AgentConfig,
  AgentMessage,
  LocalModeConfig,
  StreamEvent,
  AIProvider
} from '../../shared/types'
import { createProvider } from './providers'

export class LocalAgent extends BaseAgent {
  private model: LanguageModel | null = null
  private modeConfig: LocalModeConfig

  constructor(config: AgentConfig) {
    super(config)
    if (config.modeConfig.mode !== 'local') {
      throw new Error('LocalAgent requires local mode config')
    }
    this.modeConfig = config.modeConfig
  }

  async initialize(): Promise<void> {
    try {
      this.model = createProvider(this.modeConfig.provider)
      this._ready = true
      this._connected = true
      this.clearError()
      this.updateActivity()
    } catch (error) {
      this.setError(error instanceof Error ? error.message : 'Failed to initialize local agent')
      throw error
    }
  }

  async dispose(): Promise<void> {
    this.model = null
    this._ready = false
    this._connected = false
  }

  async chat(messages: ModelMessage[]): Promise<AgentMessage> {
    if (!this.model) {
      throw new Error('Agent not initialized')
    }

    this.updateActivity()

    const systemMessages: ModelMessage[] = this.config.systemPrompt
      ? [{ role: 'system', content: this.config.systemPrompt }]
      : []

    const result = await generateText({
      model: this.model,
      messages: [...systemMessages, ...messages],
      maxTokens: this.config.maxTokens,
      temperature: this.config.temperature
    })

    return this.createMessage('assistant', result.text, {
      model: this.modeConfig.provider.model,
      provider: this.modeConfig.provider.provider,
      usage: {
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
        totalTokens: result.usage.totalTokens
      }
    })
  }

  async streamChat(
    messages: ModelMessage[],
    onEvent: (event: StreamEvent) => void
  ): Promise<void> {
    if (!this.model) {
      throw new Error('Agent not initialized')
    }

    this.updateActivity()

    const systemMessages: ModelMessage[] = this.config.systemPrompt
      ? [{ role: 'system', content: this.config.systemPrompt }]
      : []

    try {
      onEvent({ type: 'start', data: {} })

      const result = streamText({
        model: this.model,
        messages: [...systemMessages, ...messages],
        maxTokens: this.config.maxTokens,
        temperature: this.config.temperature,
        onChunk: async ({ chunk }) => {
          if (chunk.type === 'text-delta') {
            onEvent({
              type: 'text-delta',
              data: { text: chunk.textDelta }
            })
          }
        }
      })

      // 等待流完成
      const finalResult = await result

      onEvent({
        type: 'finish',
        data: {
          finishReason: finalResult.finishReason as 'stop' | 'tool-calls' | 'length' | 'error',
          usage: {
            promptTokens: finalResult.usage.promptTokens,
            completionTokens: finalResult.usage.completionTokens,
            totalTokens: finalResult.usage.totalTokens
          }
        }
      })
    } catch (error) {
      onEvent({
        type: 'error',
        data: {
          message: error instanceof Error ? error.message : 'Unknown error',
          code: 'STREAM_ERROR'
        }
      })
      throw error
    }
  }
}
