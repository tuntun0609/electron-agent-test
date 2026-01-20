/**
 * 文件操作工具
 * 提供读取、修改、创建文件的能力
 */

import * as fs from 'fs/promises'
import * as path from 'path'
import { existsSync, statSync } from 'fs'
import type { AgentTool } from '../../../shared/types'

/**
 * 文件操作结果
 */
export interface FileOperationResult {
  success: boolean
  data?: unknown
  error?: string
}

/**
 * 读取文件工具
 */
export const readFileTool: AgentTool = {
  name: 'read_file',
  description: '读取指定路径的文件内容。支持文本文件读取，可指定编码格式。',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '要读取的文件路径（绝对路径或相对于工作目录的路径）'
      },
      encoding: {
        type: 'string',
        description: '文件编码，默认为 utf-8',
        default: 'utf-8'
      },
      startLine: {
        type: 'number',
        description: '起始行号（从1开始），用于读取文件的部分内容'
      },
      endLine: {
        type: 'number',
        description: '结束行号，用于读取文件的部分内容'
      }
    },
    required: ['path']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const filePath = args.path as string
      const encoding = (args.encoding as BufferEncoding) || 'utf-8'
      const startLine = args.startLine as number | undefined
      const endLine = args.endLine as number | undefined

      // 检查文件是否存在
      if (!existsSync(filePath)) {
        return {
          success: false,
          error: `文件不存在: ${filePath}`
        }
      }

      // 检查是否是文件
      const stat = statSync(filePath)
      if (!stat.isFile()) {
        return {
          success: false,
          error: `路径不是文件: ${filePath}`
        }
      }

      // 读取文件内容
      let content = await fs.readFile(filePath, { encoding })

      // 如果指定了行范围，则只返回指定行
      if (startLine !== undefined || endLine !== undefined) {
        const lines = content.split('\n')
        const start = (startLine || 1) - 1
        const end = endLine || lines.length
        content = lines.slice(start, end).join('\n')
      }

      return {
        success: true,
        data: {
          content,
          path: filePath,
          size: stat.size,
          lines: content.split('\n').length
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '读取文件失败'
      }
    }
  }
}

/**
 * 写入/修改文件工具
 */
export const writeFileTool: AgentTool = {
  name: 'write_file',
  description: '写入或修改文件内容。如果文件不存在则创建，如果存在则覆盖。',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '要写入的文件路径'
      },
      content: {
        type: 'string',
        description: '要写入的内容'
      },
      encoding: {
        type: 'string',
        description: '文件编码，默认为 utf-8',
        default: 'utf-8'
      },
      createDirs: {
        type: 'boolean',
        description: '如果目录不存在是否自动创建，默认为 true',
        default: true
      }
    },
    required: ['path', 'content']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const filePath = args.path as string
      const content = args.content as string
      const encoding = (args.encoding as BufferEncoding) || 'utf-8'
      const createDirs = args.createDirs !== false

      // 如果需要，创建目录
      if (createDirs) {
        const dir = path.dirname(filePath)
        await fs.mkdir(dir, { recursive: true })
      }

      // 写入文件
      await fs.writeFile(filePath, content, { encoding })

      const stat = statSync(filePath)

      return {
        success: true,
        data: {
          path: filePath,
          size: stat.size,
          lines: content.split('\n').length
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '写入文件失败'
      }
    }
  }
}

/**
 * 追加文件内容工具
 */
export const appendFileTool: AgentTool = {
  name: 'append_file',
  description: '向文件末尾追加内容。如果文件不存在则创建。',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '要追加的文件路径'
      },
      content: {
        type: 'string',
        description: '要追加的内容'
      },
      encoding: {
        type: 'string',
        description: '文件编码，默认为 utf-8',
        default: 'utf-8'
      }
    },
    required: ['path', 'content']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const filePath = args.path as string
      const content = args.content as string
      const encoding = (args.encoding as BufferEncoding) || 'utf-8'

      // 创建目录（如果不存在）
      const dir = path.dirname(filePath)
      await fs.mkdir(dir, { recursive: true })

      // 追加内容
      await fs.appendFile(filePath, content, { encoding })

      const stat = statSync(filePath)

      return {
        success: true,
        data: {
          path: filePath,
          size: stat.size
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '追加文件失败'
      }
    }
  }
}

/**
 * 删除文件工具
 */
export const deleteFileTool: AgentTool = {
  name: 'delete_file',
  description: '删除指定的文件。',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '要删除的文件路径'
      }
    },
    required: ['path']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const filePath = args.path as string

      // 检查文件是否存在
      if (!existsSync(filePath)) {
        return {
          success: false,
          error: `文件不存在: ${filePath}`
        }
      }

      // 检查是否是文件
      const stat = statSync(filePath)
      if (!stat.isFile()) {
        return {
          success: false,
          error: `路径不是文件: ${filePath}`
        }
      }

      // 删除文件
      await fs.unlink(filePath)

      return {
        success: true,
        data: {
          path: filePath,
          deleted: true
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '删除文件失败'
      }
    }
  }
}

/**
 * 列出目录内容工具
 */
export const listDirectoryTool: AgentTool = {
  name: 'list_directory',
  description: '列出指定目录下的文件和子目录。',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '要列出的目录路径'
      },
      recursive: {
        type: 'boolean',
        description: '是否递归列出子目录，默认为 false',
        default: false
      },
      includeHidden: {
        type: 'boolean',
        description: '是否包含隐藏文件（以.开头的文件），默认为 false',
        default: false
      }
    },
    required: ['path']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const dirPath = args.path as string
      const recursive = args.recursive === true
      const includeHidden = args.includeHidden === true

      // 检查目录是否存在
      if (!existsSync(dirPath)) {
        return {
          success: false,
          error: `目录不存在: ${dirPath}`
        }
      }

      // 检查是否是目录
      const stat = statSync(dirPath)
      if (!stat.isDirectory()) {
        return {
          success: false,
          error: `路径不是目录: ${dirPath}`
        }
      }

      // 列出目录内容
      const entries = await listDir(dirPath, recursive, includeHidden)

      return {
        success: true,
        data: {
          path: dirPath,
          entries
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '列出目录失败'
      }
    }
  }
}

/**
 * 递归列出目录内容
 */
async function listDir(
  dirPath: string,
  recursive: boolean,
  includeHidden: boolean
): Promise<Array<{ name: string; path: string; type: 'file' | 'directory'; size?: number }>> {
  const entries: Array<{ name: string; path: string; type: 'file' | 'directory'; size?: number }> = []
  const items = await fs.readdir(dirPath)

  for (const item of items) {
    // 过滤隐藏文件
    if (!includeHidden && item.startsWith('.')) {
      continue
    }

    const fullPath = path.join(dirPath, item)
    const stat = statSync(fullPath)

    if (stat.isDirectory()) {
      entries.push({
        name: item,
        path: fullPath,
        type: 'directory'
      })

      // 递归列出子目录
      if (recursive) {
        const subEntries = await listDir(fullPath, recursive, includeHidden)
        entries.push(...subEntries)
      }
    } else if (stat.isFile()) {
      entries.push({
        name: item,
        path: fullPath,
        type: 'file',
        size: stat.size
      })
    }
  }

  return entries
}

/**
 * 创建目录工具
 */
export const createDirectoryTool: AgentTool = {
  name: 'create_directory',
  description: '创建目录。如果父目录不存在，会自动创建。',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '要创建的目录路径'
      }
    },
    required: ['path']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const dirPath = args.path as string

      // 创建目录
      await fs.mkdir(dirPath, { recursive: true })

      return {
        success: true,
        data: {
          path: dirPath,
          created: true
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '创建目录失败'
      }
    }
  }
}

/**
 * 文件搜索工具
 */
export const searchFilesTool: AgentTool = {
  name: 'search_files',
  description: '在指定目录中搜索文件。支持按文件名模式和内容搜索。',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '要搜索的目录路径'
      },
      pattern: {
        type: 'string',
        description: '文件名匹配模式（支持 * 和 ? 通配符）'
      },
      content: {
        type: 'string',
        description: '要搜索的文件内容（可选）'
      },
      recursive: {
        type: 'boolean',
        description: '是否递归搜索子目录，默认为 true',
        default: true
      },
      maxResults: {
        type: 'number',
        description: '最大结果数量，默认为 100',
        default: 100
      }
    },
    required: ['path']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const dirPath = args.path as string
      const pattern = args.pattern as string | undefined
      const content = args.content as string | undefined
      const recursive = args.recursive !== false
      const maxResults = (args.maxResults as number) || 100

      // 检查目录是否存在
      if (!existsSync(dirPath)) {
        return {
          success: false,
          error: `目录不存在: ${dirPath}`
        }
      }

      const results: Array<{
        path: string
        name: string
        size: number
        matches?: Array<{ line: number; content: string }>
      }> = []

      await searchDir(dirPath, pattern, content, recursive, maxResults, results)

      return {
        success: true,
        data: {
          path: dirPath,
          pattern,
          content,
          results,
          totalFound: results.length
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '搜索文件失败'
      }
    }
  }
}

/**
 * 递归搜索目录
 */
async function searchDir(
  dirPath: string,
  pattern: string | undefined,
  content: string | undefined,
  recursive: boolean,
  maxResults: number,
  results: Array<{
    path: string
    name: string
    size: number
    matches?: Array<{ line: number; content: string }>
  }>
): Promise<void> {
  if (results.length >= maxResults) return

  const items = await fs.readdir(dirPath)

  for (const item of items) {
    if (results.length >= maxResults) break

    const fullPath = path.join(dirPath, item)
    
    try {
      const stat = statSync(fullPath)

      if (stat.isDirectory()) {
        if (recursive) {
          await searchDir(fullPath, pattern, content, recursive, maxResults, results)
        }
      } else if (stat.isFile()) {
        // 检查文件名模式
        if (pattern && !matchPattern(item, pattern)) {
          continue
        }

        const result: {
          path: string
          name: string
          size: number
          matches?: Array<{ line: number; content: string }>
        } = {
          path: fullPath,
          name: item,
          size: stat.size
        }

        // 如果需要搜索内容
        if (content) {
          try {
            const fileContent = await fs.readFile(fullPath, 'utf-8')
            const lines = fileContent.split('\n')
            const matches: Array<{ line: number; content: string }> = []

            for (let i = 0; i < lines.length; i++) {
              if (lines[i].includes(content)) {
                matches.push({
                  line: i + 1,
                  content: lines[i].trim()
                })
              }
            }

            if (matches.length > 0) {
              result.matches = matches
              results.push(result)
            }
          } catch {
            // 忽略无法读取的文件（如二进制文件）
          }
        } else {
          results.push(result)
        }
      }
    } catch {
      // 忽略无法访问的文件
    }
  }
}

/**
 * 简单的通配符匹配
 */
function matchPattern(filename: string, pattern: string): boolean {
  const regex = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.')
  return new RegExp(`^${regex}$`, 'i').test(filename)
}

/**
 * 文件信息工具
 */
export const fileInfoTool: AgentTool = {
  name: 'file_info',
  description: '获取文件或目录的详细信息。',
  parameters: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: '文件或目录路径'
      }
    },
    required: ['path']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const filePath = args.path as string

      // 检查是否存在
      if (!existsSync(filePath)) {
        return {
          success: false,
          error: `路径不存在: ${filePath}`
        }
      }

      const stat = await fs.stat(filePath)

      return {
        success: true,
        data: {
          path: filePath,
          name: path.basename(filePath),
          type: stat.isDirectory() ? 'directory' : 'file',
          size: stat.size,
          created: stat.birthtime.toISOString(),
          modified: stat.mtime.toISOString(),
          accessed: stat.atime.toISOString(),
          permissions: stat.mode.toString(8).slice(-3)
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取文件信息失败'
      }
    }
  }
}

/**
 * 复制文件工具
 */
export const copyFileTool: AgentTool = {
  name: 'copy_file',
  description: '复制文件到新位置。',
  parameters: {
    type: 'object',
    properties: {
      source: {
        type: 'string',
        description: '源文件路径'
      },
      destination: {
        type: 'string',
        description: '目标文件路径'
      },
      overwrite: {
        type: 'boolean',
        description: '如果目标文件存在是否覆盖，默认为 false',
        default: false
      }
    },
    required: ['source', 'destination']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const source = args.source as string
      const destination = args.destination as string
      const overwrite = args.overwrite === true

      // 检查源文件
      if (!existsSync(source)) {
        return {
          success: false,
          error: `源文件不存在: ${source}`
        }
      }

      // 检查目标文件
      if (!overwrite && existsSync(destination)) {
        return {
          success: false,
          error: `目标文件已存在: ${destination}`
        }
      }

      // 创建目标目录
      const destDir = path.dirname(destination)
      await fs.mkdir(destDir, { recursive: true })

      // 复制文件
      await fs.copyFile(source, destination)

      return {
        success: true,
        data: {
          source,
          destination,
          copied: true
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '复制文件失败'
      }
    }
  }
}

/**
 * 移动/重命名文件工具
 */
export const moveFileTool: AgentTool = {
  name: 'move_file',
  description: '移动或重命名文件。',
  parameters: {
    type: 'object',
    properties: {
      source: {
        type: 'string',
        description: '源文件路径'
      },
      destination: {
        type: 'string',
        description: '目标文件路径'
      },
      overwrite: {
        type: 'boolean',
        description: '如果目标文件存在是否覆盖，默认为 false',
        default: false
      }
    },
    required: ['source', 'destination']
  },
  execute: async (args: Record<string, unknown>): Promise<FileOperationResult> => {
    try {
      const source = args.source as string
      const destination = args.destination as string
      const overwrite = args.overwrite === true

      // 检查源文件
      if (!existsSync(source)) {
        return {
          success: false,
          error: `源文件不存在: ${source}`
        }
      }

      // 检查目标文件
      if (!overwrite && existsSync(destination)) {
        return {
          success: false,
          error: `目标文件已存在: ${destination}`
        }
      }

      // 创建目标目录
      const destDir = path.dirname(destination)
      await fs.mkdir(destDir, { recursive: true })

      // 移动文件
      await fs.rename(source, destination)

      return {
        success: true,
        data: {
          source,
          destination,
          moved: true
        }
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '移动文件失败'
      }
    }
  }
}

/**
 * 获取所有文件工具
 */
export function getAllFileTools(): AgentTool[] {
  return [
    readFileTool,
    writeFileTool,
    appendFileTool,
    deleteFileTool,
    listDirectoryTool,
    createDirectoryTool,
    searchFilesTool,
    fileInfoTool,
    copyFileTool,
    moveFileTool
  ]
}

/**
 * 根据名称获取工具
 */
export function getFileToolByName(name: string): AgentTool | undefined {
  return getAllFileTools().find((tool) => tool.name === name)
}
