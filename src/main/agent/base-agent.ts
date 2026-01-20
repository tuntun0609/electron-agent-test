/**
 * Agent 基类 - 定义所有模式的通用接口和行为
 */

import type { ModelMessage } from 'ai'
import { randomUUID } from 'crypto'
import type {
  AgentConfig,
  AgentMessage,
  AgentMode,
  AgentStatus,
  IAgent,
  StreamEvent
} from '../../shared/types'

export abstract class BaseAgent implements IAgent {
  readonly id: string
  readonly mode: AgentMode
  readonly config: AgentConfig

  protected _ready: boolean = false
  protected _connected: boolean = false
  protected _error?: string
  protected _lastActivity?: number

  constructor(config: AgentConfig) {
    this.id = config.id || randomUUID()
    this.mode = config.modeConfig.mode
    this.config = config
  }

  // ============ 抽象方法 - 子类必须实现 ============

  /**
   * 初始化 Agent 连接
   */
  abstract initialize(): Promise<void>

  /**
   * 销毁 Agent 资源
   */
  abstract dispose(): Promise<void>

  /**
   * 执行聊天请求
   */
  abstract chat(messages: ModelMessage[]): Promise<AgentMessage>

  /**
   * 执行流式聊天请求
   */
  abstract streamChat(
    messages: ModelMessage[],
    onEvent: (event: StreamEvent) => void
  ): Promise<void>

  // ============ 通用方法 ============

  isReady(): boolean {
    return this._ready
  }

  getStatus(): AgentStatus {
    return {
      ready: this._ready,
      mode: this.mode,
      connected: this._connected,
      error: this._error,
      lastActivity: this._lastActivity
    }
  }

  protected updateActivity(): void {
    this._lastActivity = Date.now()
  }

  protected setError(error: string): void {
    this._error = error
    this._ready = false
  }

  protected clearError(): void {
    this._error = undefined
  }

  /**
   * 创建 AgentMessage
   */
  protected createMessage(
    role: AgentMessage['role'],
    content: string,
    metadata?: AgentMessage['metadata']
  ): AgentMessage {
    return {
      id: randomUUID(),
      role,
      content,
      timestamp: Date.now(),
      metadata: {
        mode: this.mode,
        ...metadata
      }
    }
  }
}
