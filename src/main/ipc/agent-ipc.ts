/**
 * Agent IPC 处理器
 * 处理 Renderer 进程与 Agent 的通信
 */

import { ipcMain, BrowserWindow } from 'electron'
import { agentManager } from '../agent'
import { executeTool, getAllTools, getToolSchemas } from '../agent/tools'
import type { AgentConfig, StreamEvent, IPCResponse } from '../../shared/types'
import type { ModelMessage } from 'ai'

// IPC 通道名称
export const IPC_CHANNELS = {
  // Agent 管理
  AGENT_CREATE: 'agent:create',
  AGENT_DISPOSE: 'agent:dispose',
  AGENT_GET_STATUS: 'agent:get-status',
  AGENT_LIST: 'agent:list',

  // 聊天
  AGENT_CHAT: 'agent:chat',
  AGENT_STREAM_CHAT: 'agent:stream-chat',
  AGENT_STREAM_EVENT: 'agent:stream-event',
  AGENT_STREAM_CANCEL: 'agent:stream-cancel',

  // 文件操作
  FILE_READ: 'file:read',
  FILE_WRITE: 'file:write',
  FILE_APPEND: 'file:append',
  FILE_DELETE: 'file:delete',
  FILE_INFO: 'file:info',
  FILE_COPY: 'file:copy',
  FILE_MOVE: 'file:move',
  DIR_LIST: 'dir:list',
  DIR_CREATE: 'dir:create',
  FILE_SEARCH: 'file:search',

  // 工具管理
  TOOL_LIST: 'tool:list',
  TOOL_EXECUTE: 'tool:execute',
  TOOL_SCHEMAS: 'tool:schemas'
} as const

// 活跃的流式请求
const activeStreams = new Map<string, AbortController>()

/**
 * 注册所有 Agent IPC 处理器
 */
export function registerAgentIPC(): void {
  // 创建 Agent
  ipcMain.handle(
    IPC_CHANNELS.AGENT_CREATE,
    async (_event, config: AgentConfig): Promise<IPCResponse<{ id: string }>> => {
      try {
        const agent = await agentManager.createAgent(config)
        return {
          id: crypto.randomUUID(),
          success: true,
          data: { id: agent.id }
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 销毁 Agent
  ipcMain.handle(
    IPC_CHANNELS.AGENT_DISPOSE,
    async (_event, agentId: string): Promise<IPCResponse<void>> => {
      try {
        await agentManager.disposeAgent(agentId)
        return {
          id: crypto.randomUUID(),
          success: true
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 获取 Agent 状态
  ipcMain.handle(
    IPC_CHANNELS.AGENT_GET_STATUS,
    async (_event, agentId: string): Promise<IPCResponse> => {
      try {
        const agent = agentManager.getAgent(agentId)
        if (!agent) {
          return {
            id: crypto.randomUUID(),
            success: false,
            error: `Agent not found: ${agentId}`
          }
        }
        return {
          id: crypto.randomUUID(),
          success: true,
          data: agent.getStatus()
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 列出所有 Agent
  ipcMain.handle(IPC_CHANNELS.AGENT_LIST, async (): Promise<IPCResponse> => {
    try {
      const agents = agentManager.getAllAgentStatus()
      return {
        id: crypto.randomUUID(),
        success: true,
        data: agents
      }
    } catch (error) {
      return {
        id: crypto.randomUUID(),
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  })

  // 同步聊天
  ipcMain.handle(
    IPC_CHANNELS.AGENT_CHAT,
    async (
      _event,
      { agentId, messages }: { agentId: string; messages: ModelMessage[] }
    ): Promise<IPCResponse> => {
      try {
        const response = await agentManager.chat(agentId, messages)
        return {
          id: crypto.randomUUID(),
          success: true,
          data: response
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 流式聊天
  ipcMain.handle(
    IPC_CHANNELS.AGENT_STREAM_CHAT,
    async (
      event,
      {
        agentId,
        messages,
        streamId
      }: { agentId: string; messages: ModelMessage[]; streamId: string }
    ): Promise<IPCResponse> => {
      try {
        const abortController = new AbortController()
        activeStreams.set(streamId, abortController)

        // 获取发送事件的窗口
        const window = BrowserWindow.fromWebContents(event.sender)

        // 开始流式聊天
        await agentManager.streamChat(agentId, messages, (streamEvent: StreamEvent) => {
          // 检查是否已取消
          if (abortController.signal.aborted) {
            return
          }

          // 发送流事件到 Renderer
          if (window && !window.isDestroyed()) {
            window.webContents.send(IPC_CHANNELS.AGENT_STREAM_EVENT, {
              streamId,
              event: streamEvent
            })
          }
        })

        activeStreams.delete(streamId)

        return {
          id: crypto.randomUUID(),
          success: true
        }
      } catch (error) {
        activeStreams.delete(streamId)
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 取消流式请求
  ipcMain.handle(
    IPC_CHANNELS.AGENT_STREAM_CANCEL,
    async (_event, streamId: string): Promise<IPCResponse<void>> => {
      try {
        const controller = activeStreams.get(streamId)
        if (controller) {
          controller.abort()
          activeStreams.delete(streamId)
        }
        return {
          id: crypto.randomUUID(),
          success: true
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // ============ 文件操作 IPC 处理器 ============

  // 读取文件
  ipcMain.handle(
    IPC_CHANNELS.FILE_READ,
    async (
      _event,
      args: { path: string; encoding?: string; startLine?: number; endLine?: number }
    ): Promise<IPCResponse> => {
      try {
        const result = await executeTool('read_file', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 写入文件
  ipcMain.handle(
    IPC_CHANNELS.FILE_WRITE,
    async (
      _event,
      args: { path: string; content: string; encoding?: string; createDirs?: boolean }
    ): Promise<IPCResponse> => {
      try {
        const result = await executeTool('write_file', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 追加文件
  ipcMain.handle(
    IPC_CHANNELS.FILE_APPEND,
    async (
      _event,
      args: { path: string; content: string; encoding?: string }
    ): Promise<IPCResponse> => {
      try {
        const result = await executeTool('append_file', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 删除文件
  ipcMain.handle(
    IPC_CHANNELS.FILE_DELETE,
    async (_event, args: { path: string }): Promise<IPCResponse> => {
      try {
        const result = await executeTool('delete_file', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 获取文件信息
  ipcMain.handle(
    IPC_CHANNELS.FILE_INFO,
    async (_event, args: { path: string }): Promise<IPCResponse> => {
      try {
        const result = await executeTool('file_info', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 复制文件
  ipcMain.handle(
    IPC_CHANNELS.FILE_COPY,
    async (
      _event,
      args: { source: string; destination: string; overwrite?: boolean }
    ): Promise<IPCResponse> => {
      try {
        const result = await executeTool('copy_file', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 移动文件
  ipcMain.handle(
    IPC_CHANNELS.FILE_MOVE,
    async (
      _event,
      args: { source: string; destination: string; overwrite?: boolean }
    ): Promise<IPCResponse> => {
      try {
        const result = await executeTool('move_file', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 列出目录
  ipcMain.handle(
    IPC_CHANNELS.DIR_LIST,
    async (
      _event,
      args: { path: string; recursive?: boolean; includeHidden?: boolean }
    ): Promise<IPCResponse> => {
      try {
        const result = await executeTool('list_directory', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 创建目录
  ipcMain.handle(
    IPC_CHANNELS.DIR_CREATE,
    async (_event, args: { path: string }): Promise<IPCResponse> => {
      try {
        const result = await executeTool('create_directory', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 搜索文件
  ipcMain.handle(
    IPC_CHANNELS.FILE_SEARCH,
    async (
      _event,
      args: {
        path: string
        pattern?: string
        content?: string
        recursive?: boolean
        maxResults?: number
      }
    ): Promise<IPCResponse> => {
      try {
        const result = await executeTool('search_files', args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // ============ 工具管理 IPC 处理器 ============

  // 列出所有工具
  ipcMain.handle(IPC_CHANNELS.TOOL_LIST, async (): Promise<IPCResponse> => {
    try {
      const tools = getAllTools().map((tool) => ({
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters
      }))
      return {
        id: crypto.randomUUID(),
        success: true,
        data: tools
      }
    } catch (error) {
      return {
        id: crypto.randomUUID(),
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  })

  // 执行工具
  ipcMain.handle(
    IPC_CHANNELS.TOOL_EXECUTE,
    async (
      _event,
      { name, args }: { name: string; args: Record<string, unknown> }
    ): Promise<IPCResponse> => {
      try {
        const result = await executeTool(name, args)
        return {
          id: crypto.randomUUID(),
          success: result.success,
          data: result.data,
          error: result.error
        }
      } catch (error) {
        return {
          id: crypto.randomUUID(),
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        }
      }
    }
  )

  // 获取工具 Schema
  ipcMain.handle(IPC_CHANNELS.TOOL_SCHEMAS, async (): Promise<IPCResponse> => {
    try {
      const schemas = getToolSchemas()
      return {
        id: crypto.randomUUID(),
        success: true,
        data: schemas
      }
    } catch (error) {
      return {
        id: crypto.randomUUID(),
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      }
    }
  })
}

/**
 * 清理所有活跃的流
 */
export function cleanupStreams(): void {
  for (const [streamId, controller] of activeStreams) {
    controller.abort()
    activeStreams.delete(streamId)
  }
}

/**
 * 清理 Agent 资源
 */
export async function cleanupAgents(): Promise<void> {
  cleanupStreams()
  await agentManager.disposeAll()
}
