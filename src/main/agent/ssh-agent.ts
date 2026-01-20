/**
 * SSH Agent - 远程 SSH 模式 AI Agent
 * 通过 SSH 隧道连接远程 AI 服务
 */

import type { ModelMessage } from 'ai'
import { BaseAgent } from './base-agent'
import type {
  AgentConfig,
  AgentMessage,
  SSHModeConfig,
  StreamEvent
} from '../../shared/types'

// SSH2 类型声明 (需要安装 ssh2 包)
interface SSHClient {
  connect(config: unknown): void
  forwardOut(
    srcHost: string,
    srcPort: number,
    dstHost: string,
    dstPort: number,
    callback: (err: Error | undefined, stream: unknown) => void
  ): void
  end(): void
  on(event: string, callback: (...args: unknown[]) => void): void
}

export class SSHAgent extends BaseAgent {
  private sshClient: SSHClient | null = null
  private modeConfig: SSHModeConfig
  private tunnelPort: number | null = null

  constructor(config: AgentConfig) {
    super(config)
    if (config.modeConfig.mode !== 'ssh') {
      throw new Error('SSHAgent requires ssh mode config')
    }
    this.modeConfig = config.modeConfig
  }

  async initialize(): Promise<void> {
    try {
      // 动态导入 ssh2 (需要在 package.json 中添加依赖)
      const { Client } = await import('ssh2')
      this.sshClient = new Client() as SSHClient

      await this.establishConnection()
      this._ready = true
      this._connected = true
      this.clearError()
      this.updateActivity()
    } catch (error) {
      this.setError(error instanceof Error ? error.message : 'Failed to initialize SSH agent')
      throw error
    }
  }

  private async establishConnection(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.sshClient) {
        reject(new Error('SSH client not initialized'))
        return
      }

      const { connection } = this.modeConfig

      this.sshClient.on('ready', () => {
        console.log('SSH connection established')
        resolve()
      })

      this.sshClient.on('error', (err: Error) => {
        console.error('SSH connection error:', err)
        reject(err)
      })

      // 构建认证配置
      const authConfig = this.buildAuthConfig()

      this.sshClient.connect({
        host: connection.host,
        port: connection.port,
        username: connection.username,
        ...authConfig
      })
    })
  }

  private buildAuthConfig(): Record<string, unknown> {
    const { auth } = this.modeConfig.connection

    switch (auth.type) {
      case 'password':
        return { password: auth.password }
      case 'privateKey':
        return {
          privateKey: auth.privateKey,
          passphrase: auth.passphrase
        }
      case 'agent':
        return { agent: process.env.SSH_AUTH_SOCK }
      default:
        throw new Error('Unknown SSH auth type')
    }
  }

  async dispose(): Promise<void> {
    if (this.sshClient) {
      this.sshClient.end()
      this.sshClient = null
    }
    this._ready = false
    this._connected = false
  }

  async chat(messages: ModelMessage[]): Promise<AgentMessage> {
    if (!this.sshClient || !this._connected) {
      throw new Error('SSH Agent not connected')
    }

    this.updateActivity()

    // 通过 SSH 隧道发送请求到远程服务
    const response = await this.sendRequest('/chat', {
      messages,
      systemPrompt: this.config.systemPrompt,
      maxTokens: this.config.maxTokens,
      temperature: this.config.temperature
    })

    return this.createMessage('assistant', response.content, {
      model: this.modeConfig.provider?.model,
      provider: this.modeConfig.provider?.provider,
      usage: response.usage
    })
  }

  async streamChat(
    messages: ModelMessage[],
    onEvent: (event: StreamEvent) => void
  ): Promise<void> {
    if (!this.sshClient || !this._connected) {
      throw new Error('SSH Agent not connected')
    }

    this.updateActivity()

    try {
      onEvent({ type: 'start', data: {} })

      // 通过 SSH 隧道建立流式连接
      await this.streamRequest(
        '/chat/stream',
        {
          messages,
          systemPrompt: this.config.systemPrompt,
          maxTokens: this.config.maxTokens,
          temperature: this.config.temperature
        },
        onEvent
      )
    } catch (error) {
      onEvent({
        type: 'error',
        data: {
          message: error instanceof Error ? error.message : 'Unknown error',
          code: 'SSH_STREAM_ERROR'
        }
      })
      throw error
    }
  }

  /**
   * 通过 SSH 隧道发送 HTTP 请求
   */
  private async sendRequest(path: string, body: unknown): Promise<{
    content: string
    usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
  }> {
    const { remoteHost, remotePort } = this.modeConfig.connection

    return new Promise((resolve, reject) => {
      if (!this.sshClient) {
        reject(new Error('SSH client not available'))
        return
      }

      // 通过 SSH 隧道转发请求
      this.sshClient.forwardOut(
        '127.0.0.1',
        0,
        remoteHost,
        remotePort,
        (err, stream) => {
          if (err) {
            reject(err)
            return
          }

          // 构建 HTTP 请求
          const requestBody = JSON.stringify(body)
          const request = [
            `POST ${path} HTTP/1.1`,
            `Host: ${remoteHost}:${remotePort}`,
            'Content-Type: application/json',
            `Content-Length: ${Buffer.byteLength(requestBody)}`,
            '',
            requestBody
          ].join('\r\n')

          let responseData = ''

          // 类型断言处理 stream
          const streamObj = stream as {
            on: (event: string, callback: (data: Buffer) => void) => void
            write: (data: string) => void
          }

          streamObj.on('data', (data: Buffer) => {
            responseData += data.toString()
          })

          streamObj.on('close' as string, () => {
            try {
              // 解析 HTTP 响应
              const bodyStart = responseData.indexOf('\r\n\r\n')
              if (bodyStart === -1) {
                reject(new Error('Invalid HTTP response'))
                return
              }
              const jsonBody = responseData.slice(bodyStart + 4)
              const parsed = JSON.parse(jsonBody)
              resolve(parsed)
            } catch (e) {
              reject(e)
            }
          })

          streamObj.write(request)
        }
      )
    })
  }

  /**
   * 通过 SSH 隧道建立流式连接
   */
  private async streamRequest(
    path: string,
    body: unknown,
    onEvent: (event: StreamEvent) => void
  ): Promise<void> {
    const { remoteHost, remotePort } = this.modeConfig.connection

    return new Promise((resolve, reject) => {
      if (!this.sshClient) {
        reject(new Error('SSH client not available'))
        return
      }

      this.sshClient.forwardOut(
        '127.0.0.1',
        0,
        remoteHost,
        remotePort,
        (err, stream) => {
          if (err) {
            reject(err)
            return
          }

          const requestBody = JSON.stringify(body)
          const request = [
            `POST ${path} HTTP/1.1`,
            `Host: ${remoteHost}:${remotePort}`,
            'Content-Type: application/json',
            'Accept: text/event-stream',
            `Content-Length: ${Buffer.byteLength(requestBody)}`,
            '',
            requestBody
          ].join('\r\n')

          let buffer = ''
          let headersParsed = false

          const streamObj = stream as {
            on: (event: string, callback: (data?: Buffer) => void) => void
            write: (data: string) => void
          }

          streamObj.on('data', (data: Buffer) => {
            buffer += data.toString()

            // 跳过 HTTP headers
            if (!headersParsed) {
              const headerEnd = buffer.indexOf('\r\n\r\n')
              if (headerEnd !== -1) {
                buffer = buffer.slice(headerEnd + 4)
                headersParsed = true
              } else {
                return
              }
            }

            // 解析 SSE 事件
            const lines = buffer.split('\n')
            buffer = lines.pop() || ''

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  const eventData = JSON.parse(line.slice(6))
                  onEvent(eventData)
                } catch {
                  // 忽略解析错误
                }
              }
            }
          })

          streamObj.on('close' as string, () => {
            resolve()
          })

          streamObj.write(request)
        }
      )
    })
  }
}
