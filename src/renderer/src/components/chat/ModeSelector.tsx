/**
 * 模式选择器组件
 */

import { cn } from '../../lib/utils'
import type { AgentMode } from '../../../../shared/types'

interface ModeSelectorProps {
  currentMode: AgentMode
  onModeChange: (mode: AgentMode) => void
  disabled?: boolean
}

const modes: Array<{
  id: AgentMode
  name: string
  description: string
  icon: string
}> = [
  {
    id: 'local',
    name: 'Local App',
    description: '本地运行 AI 模型',
    icon: '💻'
  },
  {
    id: 'ssh',
    name: 'Remote SSH',
    description: '通过 SSH 连接远程服务',
    icon: '🔐'
  },
  {
    id: 'web',
    name: 'Web API',
    description: '连接 Web API 服务',
    icon: '🌐'
  }
]

export function ModeSelector({
  currentMode,
  onModeChange,
  disabled = false
}: ModeSelectorProps): React.JSX.Element {
  return (
    <div className="flex gap-2 p-2">
      {modes.map((mode) => (
        <button
          key={mode.id}
          onClick={() => onModeChange(mode.id)}
          disabled={disabled}
          className={cn(
            'flex-1 flex flex-col items-center gap-1 p-3 rounded-xl transition-all',
            'border-2',
            currentMode === mode.id
              ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
              : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600',
            disabled && 'opacity-50 cursor-not-allowed'
          )}
        >
          <span className="text-2xl">{mode.icon}</span>
          <span className="text-sm font-medium">{mode.name}</span>
          <span className="text-xs text-gray-500 dark:text-gray-400">{mode.description}</span>
        </button>
      ))}
    </div>
  )
}
