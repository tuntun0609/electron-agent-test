/**
 * AI Provider 工厂
 * 根据配置创建对应的 AI SDK provider
 */

import type { LanguageModel } from 'ai'
import type { ProviderConfig } from '../../../shared/types'

/**
 * 创建 AI Provider
 * 支持 OpenAI, Anthropic, Google, Ollama 等
 */
export function createProvider(config: ProviderConfig): LanguageModel {
  const { provider, model, apiKey, baseURL, options } = config

  switch (provider) {
    case 'openai': {
      // 动态导入 OpenAI provider
      const { createOpenAI } = require('@ai-sdk/openai')
      const openai = createOpenAI({
        apiKey,
        baseURL,
        ...options
      })
      return openai(model)
    }

    case 'anthropic': {
      const { createAnthropic } = require('@ai-sdk/anthropic')
      const anthropic = createAnthropic({
        apiKey,
        baseURL,
        ...options
      })
      return anthropic(model)
    }

    case 'google': {
      const { createGoogleGenerativeAI } = require('@ai-sdk/google')
      const google = createGoogleGenerativeAI({
        apiKey,
        baseURL,
        ...options
      })
      return google(model)
    }

    case 'ollama': {
      // Ollama 使用 OpenAI 兼容接口
      const { createOpenAI } = require('@ai-sdk/openai')
      const ollama = createOpenAI({
        baseURL: baseURL || 'http://localhost:11434/v1',
        apiKey: 'ollama', // Ollama 不需要真实 API key
        ...options
      })
      return ollama(model)
    }

    case 'custom': {
      // 自定义 provider - 使用 OpenAI 兼容接口
      if (!baseURL) {
        throw new Error('Custom provider requires baseURL')
      }
      const { createOpenAI } = require('@ai-sdk/openai')
      const custom = createOpenAI({
        baseURL,
        apiKey: apiKey || 'custom',
        ...options
      })
      return custom(model)
    }

    default:
      throw new Error(`Unsupported provider: ${provider}`)
  }
}

/**
 * 验证 Provider 配置
 */
export function validateProviderConfig(config: ProviderConfig): { valid: boolean; error?: string } {
  const { provider, model, apiKey, baseURL } = config

  if (!model) {
    return { valid: false, error: 'Model is required' }
  }

  switch (provider) {
    case 'openai':
    case 'anthropic':
    case 'google':
      if (!apiKey) {
        return { valid: false, error: `API key is required for ${provider}` }
      }
      break

    case 'custom':
      if (!baseURL) {
        return { valid: false, error: 'Base URL is required for custom provider' }
      }
      break

    case 'ollama':
      // Ollama 不需要 API key
      break

    default:
      return { valid: false, error: `Unknown provider: ${provider}` }
  }

  return { valid: true }
}
