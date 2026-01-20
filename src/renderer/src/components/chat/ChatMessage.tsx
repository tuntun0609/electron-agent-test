/**
 * 聊天消息组件
 */

import { cn } from '../../lib/utils'
import type { ChatMessage as ChatMessageType } from '../../hooks'

interface ChatMessageProps {
  message: ChatMessageType
}

export function ChatMessage({ message }: ChatMessageProps): React.JSX.Element {
  const isUser = message.role === 'user'
  const isStreaming = message.isStreaming

  return (
    <div className={cn('flex w-full mb-4', isUser ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[80%] rounded-2xl px-4 py-3',
          isUser
            ? 'bg-blue-600 text-white'
            : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100',
          isStreaming && 'animate-pulse'
        )}
      >
        <div className="whitespace-pre-wrap break-words text-sm">
          {message.content}
          {isStreaming && <span className="inline-block w-2 h-4 ml-1 bg-current animate-blink" />}
        </div>
        <div className={cn('text-xs mt-1 opacity-60', isUser ? 'text-right' : 'text-left')}>
          {new Date(message.timestamp).toLocaleTimeString()}
        </div>
      </div>
    </div>
  )
}
