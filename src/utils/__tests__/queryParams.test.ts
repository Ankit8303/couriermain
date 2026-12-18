import { describe, expect, it } from 'vitest'
import type { KeyValueRow } from '../../types/relayapi'
import {
  mergeUrlWithParams,
  parseQueryParamsFromUrl,
  syncParamsFromUrlChange,
} from '../queryParams'

describe('parseQueryParamsFromUrl', () => {
  it('parses query parameters, decodes values, and strips #hash', () => {
    const rows = parseQueryParamsFromUrl(
      'https://api.example.com/search?q=hello%20world&name=Jane+Doe&flag#results'
    )

    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatchObject({ key: 'q', value: 'hello world', enabled: true })
    expect(rows[1]).toMatchObject({ key: 'name', value: 'Jane Doe', enabled: true })
    expect(rows[2]).toMatchObject({ key: 'flag', value: '', enabled: true })
    expect(rows[0].id).toBeTruthy()
  })

  it('preserves {{var}} placeholders without corrupting them', () => {
    const rows = parseQueryParamsFromUrl(
      'https://{{host}}/items?token={{ apiToken }}&filter={{prefix}}%20active#top'
    )

    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ key: 'token', value: '{{ apiToken }}', enabled: true })
    expect(rows[1]).toMatchObject({ key: 'filter', value: '{{prefix}} active', enabled: true })
  })

  it('returns an empty array when URL has no query string', () => {
    expect(parseQueryParamsFromUrl('https://api.example.com/users')).toEqual([])
    expect(parseQueryParamsFromUrl('https://api.example.com/users?#hash')).toEqual([])
  })
})

describe('mergeUrlWithParams', () => {
  it('preserves https://{{host}}/path and {{var}} placeholders literally without encoding braces', () => {
    const params: KeyValueRow[] = [
      { id: '1', key: 'token', value: '{{apiToken}}', enabled: true },
      { id: '2', key: '{{keyName}}', value: 'hello world', enabled: true },
    ]

    const merged = mergeUrlWithParams('https://{{host}}/path?old=1#section', params)

    expect(merged).toBe(
      'https://{{host}}/path?token={{apiToken}}&{{keyName}}=hello%20world#section'
    )
  })

  it('excludes disabled and empty-key rows and removes ? when no enabled rows remain', () => {
    const params: KeyValueRow[] = [
      { id: '1', key: 'disabled', value: '1', enabled: false },
      { id: '2', key: '   ', value: '2', enabled: true },
    ]

    const merged = mergeUrlWithParams('https://api.example.com/items?a=1#frag', params)

    expect(merged).toBe('https://api.example.com/items#frag')
  })

  it('removes ? cleanly when no enabled rows and no hash exist', () => {
    const merged = mergeUrlWithParams('https://api.example.com/items?a=1', [
      { id: '1', key: 'a', value: '1', enabled: false },
    ])

    expect(merged).toBe('https://api.example.com/items')
  })
})

describe('syncParamsFromUrlChange', () => {
  it('reuses enabled row IDs by index and preserves disabled rows', () => {
    const prevParams: KeyValueRow[] = [
      { id: 'enabled-1', key: 'old1', value: 'v1', enabled: true },
      { id: 'disabled-1', key: 'hidden', value: 'secret', enabled: false },
      { id: 'enabled-2', key: 'old2', value: 'v2', enabled: true },
    ]

    const synced = syncParamsFromUrlChange(
      'https://api.example.com?a=1&b=2&c=3',
      prevParams
    )

    expect(synced).toHaveLength(4)
    expect(synced[0]).toEqual({ id: 'enabled-1', key: 'a', value: '1', enabled: true })
    expect(synced[1]).toEqual({ id: 'enabled-2', key: 'b', value: '2', enabled: true })
    expect(synced[2]).toMatchObject({ key: 'c', value: '3', enabled: true })
    expect(synced[2].id).not.toBe('enabled-1')
    expect(synced[2].id).not.toBe('enabled-2')
    expect(synced[3]).toEqual({
      id: 'disabled-1',
      key: 'hidden',
      value: 'secret',
      enabled: false,
    })
  })

  it('returns 1 empty row when URL has no params and there are no disabled rows', () => {
    const prevParams: KeyValueRow[] = [
      { id: 'enabled-1', key: 'a', value: '1', enabled: true },
    ]

    const synced = syncParamsFromUrlChange('https://api.example.com', prevParams)

    expect(synced).toHaveLength(1)
    expect(synced[0]).toMatchObject({ key: '', value: '', enabled: true })
    expect(synced[0].id).toBeTruthy()
  })
})
