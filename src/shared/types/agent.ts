/**
 * AI Agent 核心类型定义
 * 支持多种运行模式: Local App, Remote SSH, Web
 */

import type { ModelMessage, ToolResult } from 'ai'

// ============ 运行模式 ============

export type AgentMode = 'local' | 'ssh' | 'web'

export interface AgentModeConfig {
  mode: AgentMode
  name: string
  description: string
  enabled: boolean
}

// ============ Provider 配置 ============

export type AIProvider = 'openai' | 'anthropic' | 'google' | 'ollama' | 'custom'

export interface ProviderConfig {
  provider: AIProvider
  model: string
  apiKey?: string
  baseURL?: string
  options?: Record<string, unknown>
}

// ============ Local 模式配置 ============

export interface LocalModeConfig {
  mode: 'local'
  provider: ProviderConfig
}

// ============ SSH 模式配置 ============

export interface SSHConnectionConfig {
  host: string
  port: number
  username: string
  // 认证方式
  auth:
    | { type: 'password'; password: string }
    | { type: 'privateKey'; privateKey: string; passphrase?: string }
    | { type: 'agent' } // SSH Agent
  // 远程服务配置
  remoteHost: string
  remotePort: number
}

export interface SSHModeConfig {
  mode: 'ssh'
  connection: SSHConnectionConfig
  provider?: ProviderConfig // 远程服务的 provider 配置
}

// ============ Web 模式配置 ============

export interface WebModeConfig {
  mode: 'web'
  endpoint: string
  headers?: Record<string, string>
  provider?: ProviderConfig
}

// ============ 统一配置类型 ============

export type ModeConfig = LocalModeConfig | SSHModeConfig | WebModeConfig

export interface AgentConfig {
  id: string
  name: string
  modeConfig: ModeConfig
  // Agent 行为配置
  systemPrompt?: string
  maxTokens?: number
  temperature?: number
  // 工具配置
  tools?: AgentToolConfig[]
}

// ============ 工具定义 ============

export interface AgentToolConfig {
  name: string
  description: string
  parameters: Record<string, unknown>
  enabled: boolean
}

export interface AgentTool {
  name: string
  description: string
  parameters: Record<string, unknown>
  execute: (args: Record<string, unknown>) => Promise<ToolResult>
}

// ============ 文件操作类型 ============

export interface FileOperationResult {
  success: boolean
  data?: unknown
  error?: string
}

export interface FileInfo {
  path: string
  name: string
  type: 'file' | 'directory'
  size: number
  created: string
  modified: string
  accessed: string
  permissions: string
}

export interface DirectoryEntry {
  name: string
  path: string
  type: 'file' | 'directory'
  size?: number
}

export interface FileSearchResult {
  path: string
  name: string
  size: number
  matches?: Array<{ line: number; content: string }>
}

export interface ReadFileResult {
  content: string
  path: string
  size: number
  lines: number
}

export interface WriteFileResult {
  path: string
  size: number
  lines: number
}

export interface ListDirectoryResult {
  path: string
  entries: DirectoryEntry[]
}

export interface SearchFilesResult {
  path: string
  pattern?: string
  content?: string
  results: FileSearchResult[]
  totalFound: number
}

// ============ 消息类型 ============

export interface AgentMessage {
  id: string
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  timestamp: number
  metadata?: {
    model?: string
    provider?: AIProvider
    mode?: AgentMode
    toolCalls?: AgentToolCall[]
    toolResults?: AgentToolResult[]
    usage?: {
      promptTokens: number
      completionTokens: number
      totalTokens: number
    }
  }
}

export interface AgentToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
}

export interface AgentToolResult {
  toolCallId: string
  result: unknown
  error?: string
}

// ============ 会话管理 ============

export interface AgentSession {
  id: string
  agentId: string
  messages: AgentMessage[]
  createdAt: number
  updatedAt: number
  metadata?: Record<string, unknown>
}

// ============ 流式响应 ============

export type StreamEventType =
  | 'start'
  | 'text-delta'
  | 'tool-call'
  | 'tool-result'
  | 'finish'
  | 'error'

export interface StreamEvent {
  type: StreamEventType
  data: unknown
}

export interface TextDeltaEvent extends StreamEvent {
  type: 'text-delta'
  data: { text: string }
}

export interface ToolCallEvent extends StreamEvent {
  type: 'tool-call'
  data: AgentToolCall
}

export interface ToolResultEvent extends StreamEvent {
  type: 'tool-result'
  data: AgentToolResult
}

export interface FinishEvent extends StreamEvent {
  type: 'finish'
  data: {
    finishReason: 'stop' | 'tool-calls' | 'length' | 'error'
    usage?: {
      promptTokens: number
      completionTokens: number
      totalTokens: number
    }
  }
}

export interface ErrorEvent extends StreamEvent {
  type: 'error'
  data: { message: string; code?: string }
}

// ============ Agent 接口 ============

export interface IAgent {
  readonly id: string
  readonly mode: AgentMode
  readonly config: AgentConfig

  // 初始化和销毁
  initialize(): Promise<void>
  dispose(): Promise<void>

  // 消息处理
  chat(messages: ModelMessage[]): Promise<AgentMessage>
  streamChat(
    messages: ModelMessage[],
    onEvent: (event: StreamEvent) => void
  ): Promise<void>

  // 状态
  isReady(): boolean
  getStatus(): AgentStatus
}

export interface AgentStatus {
  ready: boolean
  mode: AgentMode
  connected: boolean
  error?: string
  lastActivity?: number
}

// ============ IPC 通信类型 ============

export interface IPCRequest<T = unknown> {
  id: string
  type: string
  payload: T
}

export interface IPCResponse<T = unknown> {
  id: string
  success: boolean
  data?: T
  error?: string
}

// Agent IPC 请求类型
export type AgentIPCRequestType =
  | 'agent:create'
  | 'agent:dispose'
  | 'agent:chat'
  | 'agent:stream-chat'
  | 'agent:get-status'
  | 'agent:list'

export interface CreateAgentRequest {
  config: AgentConfig
}

export interface ChatRequest {
  agentId: string
  messages: ModelMessage[]
}

export interface StreamChatRequest {
  agentId: string
  messages: ModelMessage[]
  streamId: string
}
