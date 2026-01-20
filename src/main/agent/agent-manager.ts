/**
 * Agent 管理器
 * 负责 Agent 的创建、管理和生命周期
 */

import { randomUUID } from 'crypto'
import type { ModelMessage } from 'ai'
import type {
  AgentConfig,
  AgentMessage,
  AgentStatus,
  IAgent,
  StreamEvent
} from '../../shared/types'
import { LocalAgent } from './local-agent'
import { SSHAgent } from './ssh-agent'
import { WebAgent } from './web-agent'

export class AgentManager {
  private static instance: AgentManager
  private agents: Map<string, IAgent> = new Map()

  private constructor() {}

  static getInstance(): AgentManager {
    if (!AgentManager.instance) {
      AgentManager.instance = new AgentManager()
    }
    return AgentManager.instance
  }

  /**
   * 创建 Agent
   */
  async createAgent(config: AgentConfig): Promise<IAgent> {
    // 确保有唯一 ID
    const agentConfig = {
      ...config,
      id: config.id || randomUUID()
    }

    // 根据模式创建对应的 Agent
    const agent = this.createAgentByMode(agentConfig)

    // 初始化 Agent
    await agent.initialize()

    // 存储 Agent
    this.agents.set(agent.id, agent)

    return agent
  }

  private createAgentByMode(config: AgentConfig): IAgent {
    switch (config.modeConfig.mode) {
      case 'local':
        return new LocalAgent(config)
      case 'ssh':
        return new SSHAgent(config)
      case 'web':
        return new WebAgent(config)
      default:
        throw new Error(`Unknown agent mode: ${(config.modeConfig as { mode: string }).mode}`)
    }
  }

  /**
   * 获取 Agent
   */
  getAgent(id: string): IAgent | undefined {
    return this.agents.get(id)
  }

  /**
   * 获取所有 Agent
   */
  getAllAgents(): IAgent[] {
    return Array.from(this.agents.values())
  }

  /**
   * 获取所有 Agent 状态
   */
  getAllAgentStatus(): Array<{ id: string; status: AgentStatus }> {
    return this.getAllAgents().map((agent) => ({
      id: agent.id,
      status: agent.getStatus()
    }))
  }

  /**
   * 销毁 Agent
   */
  async disposeAgent(id: string): Promise<void> {
    const agent = this.agents.get(id)
    if (agent) {
      await agent.dispose()
      this.agents.delete(id)
    }
  }

  /**
   * 销毁所有 Agent
   */
  async disposeAll(): Promise<void> {
    const disposePromises = Array.from(this.agents.values()).map((agent) =>
      agent.dispose().catch((err) => console.error(`Error disposing agent ${agent.id}:`, err))
    )
    await Promise.all(disposePromises)
    this.agents.clear()
  }

  /**
   * 发送聊天消息
   */
  async chat(agentId: string, messages: ModelMessage[]): Promise<AgentMessage> {
    const agent = this.agents.get(agentId)
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`)
    }
    return agent.chat(messages)
  }

  /**
   * 发送流式聊天消息
   */
  async streamChat(
    agentId: string,
    messages: ModelMessage[],
    onEvent: (event: StreamEvent) => void
  ): Promise<void> {
    const agent = this.agents.get(agentId)
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`)
    }
    return agent.streamChat(messages, onEvent)
  }
}

// 导出单例
export const agentManager = AgentManager.getInstance()
