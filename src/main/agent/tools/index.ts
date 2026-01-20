/**
 * Agent 工具模块导出
 */

export * from './file-tools'

// 导入所有工具
import { getAllFileTools, getFileToolByName } from './file-tools'
import type { AgentTool } from '../../../shared/types'

/**
 * 工具注册表
 */
const toolRegistry = new Map<string, AgentTool>()

/**
 * 初始化工具注册表
 */
export function initializeTools(): void {
  // 注册文件工具
  for (const tool of getAllFileTools()) {
    toolRegistry.set(tool.name, tool)
  }
}

/**
 * 获取所有已注册的工具
 */
export function getAllTools(): AgentTool[] {
  return Array.from(toolRegistry.values())
}

/**
 * 根据名称获取工具
 */
export function getToolByName(name: string): AgentTool | undefined {
  return toolRegistry.get(name) || getFileToolByName(name)
}

/**
 * 执行工具
 */
export async function executeTool(
  name: string,
  args: Record<string, unknown>
): Promise<{ success: boolean; data?: unknown; error?: string }> {
  const tool = getToolByName(name)
  
  if (!tool) {
    return {
      success: false,
      error: `工具不存在: ${name}`
    }
  }

  try {
    const result = await tool.execute(args)
    return result as { success: boolean; data?: unknown; error?: string }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '执行工具失败'
    }
  }
}

/**
 * 获取工具的 JSON Schema 定义（用于 AI SDK）
 */
export function getToolSchemas(): Array<{
  name: string
  description: string
  parameters: Record<string, unknown>
}> {
  return getAllTools().map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters
  }))
}

// 初始化
initializeTools()
