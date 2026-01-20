/**
 * 配置面板组件
 */

import { useState } from 'react'
import { Button } from '../ui/button'
import { cn } from '../../lib/utils'
import type {
  AgentMode,
  AgentConfig,
  LocalModeConfig,
  SSHModeConfig,
  WebModeConfig,
  AIProvider
} from '../../../../shared/types'

interface ConfigPanelProps {
  mode: AgentMode
  onConnect: (config: AgentConfig) => void
  isConnecting: boolean
}

export function ConfigPanel({
  mode,
  onConnect,
  isConnecting
}: ConfigPanelProps): React.JSX.Element {
  // Local 模式配置
  const [provider, setProvider] = useState<AIProvider>('openai')
  const [model, setModel] = useState('gpt-4o')
  const [apiKey, setApiKey] = useState('')
  const [baseURL, setBaseURL] = useState('')

  // SSH 模式配置
  const [sshHost, setSshHost] = useState('')
  const [sshPort, setSshPort] = useState('22')
  const [sshUsername, setSshUsername] = useState('')
  const [sshPassword, setSshPassword] = useState('')
  const [remoteHost, setRemoteHost] = useState('localhost')
  const [remotePort, setRemotePort] = useState('8080')

  // Web 模式配置
  const [webEndpoint, setWebEndpoint] = useState('')
  const [webApiKey, setWebApiKey] = useState('')

  // 通用配置
  const [systemPrompt, setSystemPrompt] = useState('')

  const handleConnect = (): void => {
    let modeConfig: LocalModeConfig | SSHModeConfig | WebModeConfig

    switch (mode) {
      case 'local':
        modeConfig = {
          mode: 'local',
          provider: {
            provider,
            model,
            apiKey: apiKey || undefined,
            baseURL: baseURL || undefined
          }
        }
        break

      case 'ssh':
        modeConfig = {
          mode: 'ssh',
          connection: {
            host: sshHost,
            port: parseInt(sshPort, 10),
            username: sshUsername,
            auth: { type: 'password', password: sshPassword },
            remoteHost,
            remotePort: parseInt(remotePort, 10)
          }
        }
        break

      case 'web':
        modeConfig = {
          mode: 'web',
          endpoint: webEndpoint,
          headers: webApiKey ? { Authorization: `Bearer ${webApiKey}` } : undefined
        }
        break
    }

    const config: AgentConfig = {
      id: crypto.randomUUID(),
      name: `${mode}-agent`,
      modeConfig,
      systemPrompt: systemPrompt || undefined
    }

    onConnect(config)
  }

  const inputClass = cn(
    'w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600',
    'bg-white dark:bg-gray-800 text-sm',
    'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent'
  )

  const labelClass = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1'

  return (
    <div className="p-4 space-y-4 border-t border-gray-200 dark:border-gray-700">
      {/* Local 模式配置 */}
      {mode === 'local' && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Provider</label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as AIProvider)}
                className={inputClass}
              >
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="google">Google</option>
                <option value="ollama">Ollama (本地)</option>
                <option value="custom">自定义</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Model</label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="gpt-4o"
                className={inputClass}
              />
            </div>
          </div>

          {provider !== 'ollama' && (
            <div>
              <label className={labelClass}>API Key</label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className={inputClass}
              />
            </div>
          )}

          {(provider === 'ollama' || provider === 'custom') && (
            <div>
              <label className={labelClass}>Base URL</label>
              <input
                type="text"
                value={baseURL}
                onChange={(e) => setBaseURL(e.target.value)}
                placeholder={
                  provider === 'ollama' ? 'http://localhost:11434/v1' : 'https://api.example.com/v1'
                }
                className={inputClass}
              />
            </div>
          )}
        </>
      )}

      {/* SSH 模式配置 */}
      {mode === 'ssh' && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>SSH Host</label>
              <input
                type="text"
                value={sshHost}
                onChange={(e) => setSshHost(e.target.value)}
                placeholder="192.168.1.100"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>SSH Port</label>
              <input
                type="text"
                value={sshPort}
                onChange={(e) => setSshPort(e.target.value)}
                placeholder="22"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Username</label>
              <input
                type="text"
                value={sshUsername}
                onChange={(e) => setSshUsername(e.target.value)}
                placeholder="user"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Password</label>
              <input
                type="password"
                value={sshPassword}
                onChange={(e) => setSshPassword(e.target.value)}
                placeholder="••••••••"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Remote Host</label>
              <input
                type="text"
                value={remoteHost}
                onChange={(e) => setRemoteHost(e.target.value)}
                placeholder="localhost"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Remote Port</label>
              <input
                type="text"
                value={remotePort}
                onChange={(e) => setRemotePort(e.target.value)}
                placeholder="8080"
                className={inputClass}
              />
            </div>
          </div>
        </>
      )}

      {/* Web 模式配置 */}
      {mode === 'web' && (
        <>
          <div>
            <label className={labelClass}>API Endpoint</label>
            <input
              type="text"
              value={webEndpoint}
              onChange={(e) => setWebEndpoint(e.target.value)}
              placeholder="https://api.example.com"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>API Key (可选)</label>
            <input
              type="password"
              value={webApiKey}
              onChange={(e) => setWebApiKey(e.target.value)}
              placeholder="Bearer token..."
              className={inputClass}
            />
          </div>
        </>
      )}

      {/* 通用配置 */}
      <div>
        <label className={labelClass}>System Prompt (可选)</label>
        <textarea
          value={systemPrompt}
          onChange={(e) => setSystemPrompt(e.target.value)}
          placeholder="你是一个有帮助的 AI 助手..."
          rows={2}
          className={cn(inputClass, 'resize-none')}
        />
      </div>

      <Button onClick={handleConnect} disabled={isConnecting} className="w-full">
        {isConnecting ? '连接中...' : '连接'}
      </Button>
    </div>
  )
}
