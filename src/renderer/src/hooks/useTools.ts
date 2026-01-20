/**
 * 工具操作 Hook
 * 提供在 Renderer 中使用 Agent 工具的便捷方法
 */

import { useState, useCallback, useEffect } from 'react'

interface ToolInfo {
  name: string
  description: string
  parameters: Record<string, unknown>
}

interface UseToolsReturn {
  // 状态
  tools: ToolInfo[]
  isLoading: boolean
  error: string | null

  // 操作
  refreshTools: () => Promise<void>
  executeTool: (name: string, args: Record<string, unknown>) => Promise<unknown>
  getToolSchemas: () => Promise<ToolInfo[]>

  // 清除错误
  clearError: () => void
}

export function useTools(): UseToolsReturn {
  const [tools, setTools] = useState<ToolInfo[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  // 刷新工具列表
  const refreshTools = useCallback(async (): Promise<void> => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await window.toolAPI.listTools()

      if (response.success && response.data) {
        setTools(response.data)
      } else {
        setError(response.error || '获取工具列表失败')
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '获取工具列表失败'
      setError(errorMsg)
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 执行工具
  const executeTool = useCallback(
    async (name: string, args: Record<string, unknown>): Promise<unknown> => {
      setIsLoading(true)
      setError(null)

      try {
        const response = await window.toolAPI.executeTool(name, args)

        if (response.success) {
          return response.data
        } else {
          setError(response.error || '执行工具失败')
          throw new Error(response.error || '执行工具失败')
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : '执行工具失败'
        setError(errorMsg)
        throw err
      } finally {
        setIsLoading(false)
      }
    },
    []
  )

  // 获取工具 Schema
  const getToolSchemas = useCallback(async (): Promise<ToolInfo[]> => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await window.toolAPI.getToolSchemas()

      if (response.success && response.data) {
        return response.data
      } else {
        setError(response.error || '获取工具 Schema 失败')
        return []
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : '获取工具 Schema 失败'
      setError(errorMsg)
      return []
    } finally {
      setIsLoading(false)
    }
  }, [])

  // 初始化时加载工具列表
  useEffect(() => {
    refreshTools()
  }, [refreshTools])

  return {
    tools,
    isLoading,
    error,
    refreshTools,
    executeTool,
    getToolSchemas,
    clearError
  }
}
