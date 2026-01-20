import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type { ModelMessage } from 'ai'
import type { AgentConfig, StreamEvent } from '../shared/types'

// IPC 通道名称
const IPC_CHANNELS = {
  // Agent 管理
  AGENT_CREATE: 'agent:create',
  AGENT_DISPOSE: 'agent:dispose',
  AGENT_GET_STATUS: 'agent:get-status',
  AGENT_LIST: 'agent:list',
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

// Agent API
const agentAPI = {
  /**
   * 创建 Agent
   */
  createAgent: (config: AgentConfig) => {
    return ipcRenderer.invoke(IPC_CHANNELS.AGENT_CREATE, config)
  },

  /**
   * 销毁 Agent
   */
  disposeAgent: (agentId: string) => {
    return ipcRenderer.invoke(IPC_CHANNELS.AGENT_DISPOSE, agentId)
  },

  /**
   * 获取 Agent 状态
   */
  getAgentStatus: (agentId: string) => {
    return ipcRenderer.invoke(IPC_CHANNELS.AGENT_GET_STATUS, agentId)
  },

  /**
   * 列出所有 Agent
   */
  listAgents: () => {
    return ipcRenderer.invoke(IPC_CHANNELS.AGENT_LIST)
  },

  /**
   * 同步聊天
   */
  chat: (agentId: string, messages: ModelMessage[]) => {
    return ipcRenderer.invoke(IPC_CHANNELS.AGENT_CHAT, { agentId, messages })
  },

  /**
   * 流式聊天
   */
  streamChat: (agentId: string, messages: ModelMessage[], streamId: string) => {
    return ipcRenderer.invoke(IPC_CHANNELS.AGENT_STREAM_CHAT, {
      agentId,
      messages,
      streamId
    })
  },

  /**
   * 取消流式请求
   */
  cancelStream: (streamId: string) => {
    return ipcRenderer.invoke(IPC_CHANNELS.AGENT_STREAM_CANCEL, streamId)
  },

  /**
   * 监听流事件
   */
  onStreamEvent: (callback: (data: { streamId: string; event: StreamEvent }) => void) => {
    const handler = (
      _event: Electron.IpcRendererEvent,
      data: { streamId: string; event: StreamEvent }
    ): void => {
      callback(data)
    }
    ipcRenderer.on(IPC_CHANNELS.AGENT_STREAM_EVENT, handler)
    // 返回取消监听函数
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.AGENT_STREAM_EVENT, handler)
    }
  }
}

// 文件操作 API
const fileAPI = {
  /**
   * 读取文件
   */
  readFile: (args: { path: string; encoding?: string; startLine?: number; endLine?: number }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.FILE_READ, args)
  },

  /**
   * 写入文件
   */
  writeFile: (args: { path: string; content: string; encoding?: string; createDirs?: boolean }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.FILE_WRITE, args)
  },

  /**
   * 追加文件内容
   */
  appendFile: (args: { path: string; content: string; encoding?: string }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.FILE_APPEND, args)
  },

  /**
   * 删除文件
   */
  deleteFile: (args: { path: string }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.FILE_DELETE, args)
  },

  /**
   * 获取文件信息
   */
  getFileInfo: (args: { path: string }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.FILE_INFO, args)
  },

  /**
   * 复制文件
   */
  copyFile: (args: { source: string; destination: string; overwrite?: boolean }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.FILE_COPY, args)
  },

  /**
   * 移动/重命名文件
   */
  moveFile: (args: { source: string; destination: string; overwrite?: boolean }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.FILE_MOVE, args)
  },

  /**
   * 列出目录内容
   */
  listDirectory: (args: { path: string; recursive?: boolean; includeHidden?: boolean }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.DIR_LIST, args)
  },

  /**
   * 创建目录
   */
  createDirectory: (args: { path: string }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.DIR_CREATE, args)
  },

  /**
   * 搜索文件
   */
  searchFiles: (args: {
    path: string
    pattern?: string
    content?: string
    recursive?: boolean
    maxResults?: number
  }) => {
    return ipcRenderer.invoke(IPC_CHANNELS.FILE_SEARCH, args)
  }
}

// 工具 API
const toolAPI = {
  /**
   * 列出所有可用工具
   */
  listTools: () => {
    return ipcRenderer.invoke(IPC_CHANNELS.TOOL_LIST)
  },

  /**
   * 执行工具
   */
  executeTool: (name: string, args: Record<string, unknown>) => {
    return ipcRenderer.invoke(IPC_CHANNELS.TOOL_EXECUTE, { name, args })
  },

  /**
   * 获取工具 Schema（用于 AI 调用）
   */
  getToolSchemas: () => {
    return ipcRenderer.invoke(IPC_CHANNELS.TOOL_SCHEMAS)
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('agentAPI', agentAPI)
    contextBridge.exposeInMainWorld('fileAPI', fileAPI)
    contextBridge.exposeInMainWorld('toolAPI', toolAPI)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.agentAPI = agentAPI
  // @ts-ignore (define in dts)
  window.fileAPI = fileAPI
  // @ts-ignore (define in dts)
  window.toolAPI = toolAPI
}
