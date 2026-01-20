/**
 * 聊天输入组件
 */

import { useCallback, KeyboardEvent } from 'react'
import { Button } from '../ui/button'
import { cn } from '../../lib/utils'

interface ChatInputProps {
  value: string
  onChange: (value: string) => void
  onSend: () => void
  disabled?: boolean
  placeholder?: string
}

export function ChatInput({
  value,
  onChange,
  onSend,
  disabled = false,
  placeholder = '输入消息...'
}: ChatInputProps): React.JSX.Element {
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        if (value.trim() && !disabled) {
          onSend()
        }
      }
    },
    [value, disabled, onSend]
  )

  return (
    <div className="flex items-end gap-2 p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        rows={1}
        className={cn(
          'flex-1 resize-none rounded-xl border border-gray-300 dark:border-gray-600',
          'bg-gray-50 dark:bg-gray-800 px-4 py-3 text-sm',
          'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          'min-h-[44px] max-h-[200px]'
        )}
        style={{
          height: 'auto',
          minHeight: '44px'
        }}
      />
      <Button
        onClick={onSend}
        disabled={disabled || !value.trim()}
        className="h-11 px-6 rounded-xl"
      >
        发送
      </Button>
    </div>
  )
}
