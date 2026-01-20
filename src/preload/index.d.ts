import { ElectronAPI } from '@electron-toolkit/preload'
import type { ModelMessage } from 'ai'
import type {
  AgentConfig,
  StreamEvent,
  IPCResponse,
  AgentStatus,
  AgentMessage,
  FileInfo,
  DirectoryEntry,
  FileSearchResult,
  ReadFileResult,
  WriteFileResult,
  ListDirectoryResult,
  SearchFilesResult
} from '../shared/types'

export interface AgentAPI {
  createAgent: (config: AgentConfig) => Promise<IPCResponse<{ id: string }>>
  disposeAgent: (agentId: string) => Promise<IPCResponse<void>>
  getAgentStatus: (agentId: string) => Promise<IPCResponse<AgentStatus>>
  listAgents: () => Promise<IPCResponse<Array<{ id: string; status: AgentStatus }>>>
  chat: (agentId: string, messages: ModelMessage[]) => Promise<IPCResponse<AgentMessage>>
  streamChat: (agentId: string, messages: ModelMessage[], streamId: string) => Promise<IPCResponse<void>>
  cancelStream: (streamId: string) => Promise<IPCResponse<void>>
  onStreamEvent: (callback: (data: { streamId: string; event: StreamEvent }) => void) => () => void
}

export interface FileAPI {
  readFile: (args: {
    path: string
    encoding?: string
    startLine?: number
    endLine?: number
  }) => Promise<IPCResponse<ReadFileResult>>

  writeFile: (args: {
    path: string
    content: string
    encoding?: string
    createDirs?: boolean
  }) => Promise<IPCResponse<WriteFileResult>>

  appendFile: (args: {
    path: string
    content: string
    encoding?: string
  }) => Promise<IPCResponse<{ path: string; size: number }>>

  deleteFile: (args: { path: string }) => Promise<IPCResponse<{ path: string; deleted: boolean }>>

  getFileInfo: (args: { path: string }) => Promise<IPCResponse<FileInfo>>

  copyFile: (args: {
    source: string
    destination: string
    overwrite?: boolean
  }) => Promise<IPCResponse<{ source: string; destination: string; copied: boolean }>>

  moveFile: (args: {
    source: string
    destination: string
    overwrite?: boolean
  }) => Promise<IPCResponse<{ source: string; destination: string; moved: boolean }>>

  listDirectory: (args: {
    path: string
    recursive?: boolean
    includeHidden?: boolean
  }) => Promise<IPCResponse<ListDirectoryResult>>

  createDirectory: (args: { path: string }) => Promise<IPCResponse<{ path: string; created: boolean }>>

  searchFiles: (args: {
    path: string
    pattern?: string
    content?: string
    recursive?: boolean
    maxResults?: number
  }) => Promise<IPCResponse<SearchFilesResult>>
}

export interface ToolInfo {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export interface ToolAPI {
  listTools: () => Promise<IPCResponse<ToolInfo[]>>
  executeTool: (name: string, args: Record<string, unknown>) => Promise<IPCResponse<unknown>>
  getToolSchemas: () => Promise<IPCResponse<ToolInfo[]>>
}

declare global {
  interface Window {
    electron: ElectronAPI
    agentAPI: AgentAPI
    fileAPI: FileAPI
    toolAPI: ToolAPI
  }
}
