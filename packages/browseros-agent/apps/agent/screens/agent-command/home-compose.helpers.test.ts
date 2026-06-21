import { describe, expect, it } from 'bun:test'
import type { Provider } from '@/components/chat/chatComponentTypes'
import {
  resolveHomeLlmRoutingMode,
  routeHomeSend,
} from './home-compose.helpers'

const llm: Provider = {
  id: 'browseros',
  name: 'BrowserOS',
  type: 'browseros',
  kind: 'llm',
}
const acp: Provider = {
  id: 'agent-1',
  name: 'Review bot',
  type: 'acp',
  kind: 'acp',
  agentId: 'agent-1',
}
const ollama: Provider = {
  id: 'ollama-local',
  name: 'Ollama',
  type: 'ollama',
  kind: 'llm',
}

describe('routeHomeSend', () => {
  it('routes an LLM provider to the in-tab provider chat', () => {
    expect(routeHomeSend(llm, 'hello')).toEqual({
      kind: 'llm',
      providerId: 'browseros',
      path: '/home/chat?q=hello&mode=chat',
    })
  })

  it('routes a named agent to its harness conversation', () => {
    expect(
      routeHomeSend(acp, 'do a thing', {
        agentSessionId: '00000000-0000-4000-8000-000000000001',
      }),
    ).toEqual({
      kind: 'acp',
      agentId: 'agent-1',
      path: '/home/agents/agent-1/sessions/00000000-0000-4000-8000-000000000001?q=do%20a%20thing',
    })
  })

  it('encodes special characters in the query', () => {
    expect(routeHomeSend(llm, 'a & b?')?.path).toBe(
      '/home/chat?q=a%20%26%20b%3F&mode=chat',
    )
  })

  it('includes selected tab ids for LLM chat handoff', () => {
    expect(
      routeHomeSend(llm, 'summarize these', {
        selectedTabs: [
          { id: 11 } as chrome.tabs.Tab,
          { url: 'https://browseros.com' } as chrome.tabs.Tab,
          { id: 12 } as chrome.tabs.Tab,
        ],
      })?.path,
    ).toBe('/home/chat?q=summarize%20these&mode=chat&tabs=11,12')
  })

  it('defaults the Ollama provider to agent mode', () => {
    expect(routeHomeSend(ollama, 'browse for me')).toEqual({
      kind: 'llm',
      providerId: 'ollama-local',
      path: '/home/chat?q=browse%20for%20me&mode=agent',
    })
  })

  it('passes agent mode through for Ollama with selected tabs', () => {
    expect(
      routeHomeSend(ollama, 'summarize these', {
        selectedTabs: [{ id: 7 } as chrome.tabs.Tab],
      })?.path,
    ).toBe('/home/chat?q=summarize%20these&mode=agent&tabs=7')
  })

  it('honours an explicit mode override for a non-ollama provider', () => {
    expect(routeHomeSend(llm, 'browse for me', { mode: 'agent' })?.path).toBe(
      '/home/chat?q=browse%20for%20me&mode=agent',
    )
  })

  it('honours an explicit chat override for the Ollama provider', () => {
    expect(
      routeHomeSend(ollama, 'just read this', { mode: 'chat' })?.path,
    ).toBe('/home/chat?q=just%20read%20this&mode=chat')
  })

  it('returns null for an empty prompt', () => {
    expect(routeHomeSend(llm, '   ')).toBeNull()
  })

  it('returns null for a malformed acp target with no agentId', () => {
    const acpNoId: Provider = {
      id: 'agent-x',
      name: 'Broken',
      type: 'acp',
      kind: 'acp',
    }
    expect(
      routeHomeSend(acpNoId, 'hello', {
        agentSessionId: '00000000-0000-4000-8000-000000000001',
      }),
    ).toBeNull()
  })

  it('returns null for an acp target without a session id', () => {
    expect(routeHomeSend(acp, 'hello')).toBeNull()
  })
})

describe('resolveHomeLlmRoutingMode', () => {
  it('waits for capability initialization before falling back', () => {
    expect(
      resolveHomeLlmRoutingMode({
        capabilitiesLoading: true,
        supportsInlineChat: false,
      }),
    ).toBe('wait')
  })

  it('uses inline chat when capability checks pass', () => {
    expect(
      resolveHomeLlmRoutingMode({
        capabilitiesLoading: false,
        supportsInlineChat: true,
      }),
    ).toBe('inline-chat')
  })

  it('falls back after capability checks finish unsupported', () => {
    expect(
      resolveHomeLlmRoutingMode({
        capabilitiesLoading: false,
        supportsInlineChat: false,
      }),
    ).toBe('sidepanel')
  })
})
