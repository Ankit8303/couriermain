import type { AuthConfig } from '../types/relayapi'
import { interpolateVariables } from './variables'

export type AuthHeader = Record<string, string>

export function encodeBase64Utf8(value: string): string {
  if (typeof TextEncoder !== 'undefined') {
    const bytes = new TextEncoder().encode(value)
    let binary = ''
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i])
    }
    return btoa(binary)
  }
  return btoa(unescape(encodeURIComponent(value)))
}

export function buildAuthHeader(
  auth: AuthConfig,
  vars: Record<string, string>
): { header: AuthHeader; unresolved: string[] } {
  const header: AuthHeader = {}
  const unresolvedSet = new Set<string>()

  if (auth.type === 'basic') {
    const userInterp = interpolateVariables(auth.basicUser, vars)
    const passInterp = interpolateVariables(auth.basicPass, vars)
    if (userInterp.result || passInterp.result) {
      for (const name of userInterp.unresolved) unresolvedSet.add(name)
      for (const name of passInterp.unresolved) unresolvedSet.add(name)
      header.Authorization = `Basic ${encodeBase64Utf8(
        `${userInterp.result}:${passInterp.result}`
      )}`
    }
  } else if (auth.type === 'bearer') {
    const tokenInterp = interpolateVariables(auth.bearerToken, vars)
    if (tokenInterp.result) {
      for (const name of tokenInterp.unresolved) unresolvedSet.add(name)
      header.Authorization = `Bearer ${tokenInterp.result}`
    }
  } else if (auth.type === 'oauth2' && auth.oauthAccessToken) {
    const tokenInterp = interpolateVariables(auth.oauthAccessToken, vars)
    if (tokenInterp.result) {
      for (const name of tokenInterp.unresolved) unresolvedSet.add(name)
      header.Authorization = `Bearer ${tokenInterp.result}`
    }
  }

  return {
    header,
    unresolved: Array.from(unresolvedSet),
  }
}
