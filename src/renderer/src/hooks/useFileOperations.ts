/**
 * 文件操作 Hook
 * 提供在 Renderer 中使用文件操作的便捷方法
 */

import { useState, useCallback } from 'react'
import type {
  FileInfo,
  DirectoryEntry,
  ReadFileResult,
  WriteFileResult,
  SearchFilesResult
} from '../../../shared/types'

interface UseFileOperationsReturn {
  // 状态
  isLoading: boolean
  error: string | null

  // 文件操作
  readFile: (
    path: string,
    options?: { encoding?: string; startLine?: number; endLine?: number }
  ) => Promise<ReadFileResult | null>

  writeFile: (
    path: string,
    content: string,
    options?: { encoding?: string; createDirs?: boolean }
  ) => Promise<WriteFileResult | null>

  appendFile: (
    path: string,
    content: string,
    options?: { encoding?: string }
  ) => Promise<{ path: string; size: number } | null>

  deleteFile: (path: string) => Promise<boolean>

  getFileInfo: (path: string) => Promise<FileInfo | null>

  copyFile: (source: string, destination: string, overwrite?: boolean) => Promise<boolean>

  moveFile: (source: string, destination: string, overwrite?: boolean) => Promise<boolean>

  // 目录操作
  listDirectory: (
    path: string,
    options?: { recursive?: boolean; includeHidden?: boolean }
  ) => Promise<DirectoryEntry[] | null>

  createDirectory: (path: string) => Promise<boolean>

  // 搜索
  searchFiles: (
    path: string,
    options?: {
      pattern?: string
      content?: string
      recursive?: boolean
      maxResults?: number
    }
  ) => Promise<SearchFilesResult | null>

  // 清除错误
  clearError: () => void
}

export function useFileOperations(): UseFileOperationsReturn {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  // 读取文件
  const readFile = useCallback(
    async (
      path: string,
      options?: { encoding?: string; startLine?: number; endLine?: number }
    ): Promise<ReadFileResult | null> => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await window.fileAPI.readFile({
          path,
          ...options
        })

        if (response.success && response.data) {
          return response.data
        } else {
          setError(response.error || '读取文件失败')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '读取文件失败'
        setError(errorMsg)
        return null
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  // 写入文件
  const writeFile = useCallback(
    async (
      path: string,
      content: string,
      options?: { encoding?: string; createDirs?: boolean }
    ): Promise<WriteFileResult | null> => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await window.fileAPI.writeFile({
          path,
          content,
          ...options
        })

        if (response.success && response.data) {
          return response.data
        } else {
          setError(response.error || '写入文件失败')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '写入文件失败'
        setError(errorMsg)
        return null
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  // 追加文件
  const appendFile = useCallback(
    async (
      path: string,
      content: string,
      options?: { encoding?: string }
    ): Promise<{ path: string; size: number } | null> => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await window.fileAPI.appendFile({
          path,
          content,
          ...options
        })

        if (response.success && response.data) {
          return response.data
        } else {
          setError(response.error || '追加文件失败')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '追加文件失败'
        setError(errorMsg)
        return null
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  // 删除文件
  const deleteFile = useCallback(async (path: string): Promise<boolean> => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await window.fileAPI.deleteFile({ path })

      if (response.success) {
        return true
      } else {
        setError(response.error || '删除文件失败')
        return false
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '删除文件失败'
      setError(errorMsg)
      return false
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 获取文件信息
  const getFileInfo = useCallback(async (path: string): Promise<FileInfo | null> => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await window.fileAPI.getFileInfo({ path })

      if (response.success && response.data) {
        return response.data
      } else {
        setError(response.error || '获取文件信息失败')
        return null
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '获取文件信息失败'
      setError(errorMsg)
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 复制文件
  const copyFile = useCallback(
    async (source: string, destination: string, overwrite = false): Promise<boolean> => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await window.fileAPI.copyFile({
          source,
          destination,
          overwrite
        })

        if (response.success) {
          return true
        } else {
          setError(response.error || '复制文件失败')
          return false
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '复制文件失败'
        setError(errorMsg)
        return false
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  // 移动文件
  const moveFile = useCallback(
    async (source: string, destination: string, overwrite = false): Promise<boolean> => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await window.fileAPI.moveFile({
          source,
          destination,
          overwrite
        })

        if (response.success) {
          return true
        } else {
          setError(response.error || '移动文件失败')
          return false
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '移动文件失败'
        setError(errorMsg)
        return false
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  // 列出目录
  const listDirectory = useCallback(
    async (
      path: string,
      options?: { recursive?: boolean; includeHidden?: boolean }
    ): Promise<DirectoryEntry[] | null> => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await window.fileAPI.listDirectory({
          path,
          ...options
        })

        if (response.success && response.data) {
          return response.data.entries
        } else {
          setError(response.error || '列出目录失败')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '列出目录失败'
        setError(errorMsg)
        return null
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  // 创建目录
  const createDirectory = useCallback(async (path: string): Promise<boolean> => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await window.fileAPI.createDirectory({ path })

      if (response.success) {
        return true
      } else {
        setError(response.error || '创建目录失败')
        return false
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '创建目录失败'
      setError(errorMsg)
      return false
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 搜索文件
  const searchFiles = useCallback(
    async (
      path: string,
      options?: {
        pattern?: string
        content?: string
        recursive?: boolean
        maxResults?: number
      }
    ): Promise<SearchFilesResult | null> => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await window.fileAPI.searchFiles({
          path,
          ...options
        })

        if (response.success && response.data) {
          return response.data
        } else {
          setError(response.error || '搜索文件失败')
          return null
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '搜索文件失败'
        setError(errorMsg)
        return null
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  return {
    isLoading,
    error,
    readFile,
    writeFile,
    appendFile,
    deleteFile,
    getFileInfo,
    copyFile,
    moveFile,
    listDirectory,
    createDirectory,
    searchFiles,
    clearError
  }
}
