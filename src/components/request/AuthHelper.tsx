import { useState } from 'react'
import { type AuthConfig, type AuthType } from '../../types/relayapi'
import { interpolateVariables } from '../../utils/variables'

export interface AuthHelperProps {
  value: AuthConfig
  onChange: (next: AuthConfig) => void
  useProxy?: boolean
  variables?: Record<string, string>
}

interface ProxyTokenResponse {
  status?: number
  statusText?: string
  bodyText?: string
  error?: string
}

const AuthHelper = ({
  value: auth,
  onChange,
  useProxy = false,
  variables = {},
}: AuthHelperProps) => {
  const [isFetchingToken, setIsFetchingToken] = useState(false)
  const [tokenError, setTokenError] = useState('')

  const updateAuth = (patch: Partial<AuthConfig>) => {
    onChange({ ...auth, ...patch })
  }

  const fetchOauthToken = async () => {
    setTokenError('')
    const urlInterp = interpolateVariables(auth.oauthTokenUrl, variables)
    const clientIdInterp = interpolateVariables(auth.oauthClientId, variables)
    const clientSecretInterp = interpolateVariables(auth.oauthClientSecret, variables)

    const resolvedUrl = urlInterp.result.trim()
    if (!resolvedUrl) {
      setTokenError('Token URL is required to fetch an OAuth2 token.')
      return
    }

    const unresolvedVars = Array.from(
      new Set([
        ...urlInterp.unresolved,
        ...clientIdInterp.unresolved,
        ...clientSecretInterp.unresolved,
      ])
    )
    if (unresolvedVars.length > 0) {
      setTokenError(`Unresolved variables: ${unresolvedVars.join(', ')}`)
      return
    }

    const formBody = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientIdInterp.result,
      client_secret: clientSecretInterp.result,
    })

    setIsFetchingToken(true)
    try {
      let rawText = ''
      let responseStatus = 0
      let responseStatusText = ''

      if (useProxy) {
        const proxyResp = await fetch('/api/proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: resolvedUrl,
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
              Accept: 'application/json',
            },
            body: formBody.toString(),
          }),
        })

        const proxyPayload = (await proxyResp.json()) as ProxyTokenResponse
        if (!proxyResp.ok) {
          throw new Error(proxyPayload.error || `Proxy error (${proxyResp.status})`)
        }

        responseStatus = proxyPayload.status ?? 0
        responseStatusText = proxyPayload.statusText ?? ''
        rawText = proxyPayload.bodyText ?? ''
      } else {
        const resp = await fetch(resolvedUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: formBody,
        })
        responseStatus = resp.status
        responseStatusText = resp.statusText
        rawText = await resp.text()
      }

      let parsedData: Record<string, unknown> = {}
      if (rawText) {
        try {
          parsedData = JSON.parse(rawText) as Record<string, unknown>
        } catch {
          if (responseStatus >= 400) {
            throw new Error(`Token endpoint returned HTTP ${responseStatus}: ${rawText}`)
          }
          throw new Error('Token endpoint did not return valid JSON.')
        }
      }

      if (responseStatus >= 400) {
        const errDetail =
          (typeof parsedData.error_description === 'string' && parsedData.error_description) ||
          (typeof parsedData.error === 'string' && parsedData.error) ||
          `HTTP ${responseStatus} ${responseStatusText}`.trim()
        throw new Error(errDetail)
      }

      const accessToken = parsedData.access_token
      if (typeof accessToken !== 'string' || !accessToken) {
        const errDetail =
          (typeof parsedData.error_description === 'string' && parsedData.error_description) ||
          (typeof parsedData.error === 'string' && parsedData.error) ||
          'Response did not include an access_token.'
        throw new Error(errDetail)
      }

      updateAuth({ oauthAccessToken: accessToken })
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : 'Failed to fetch OAuth2 token.')
    } finally {
      setIsFetchingToken(false)
    }
  }

  return (
    <div className="space-y-3">
      <select
        aria-label="Auth Type"
        value={auth.type}
        onChange={(e) => {
          setTokenError('')
          updateAuth({ type: e.target.value as AuthType })
        }}
        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md bg-white focus:outline-none focus:border-black"
      >
        <option value="none">None</option>
        <option value="basic">Basic Auth</option>
        <option value="bearer">Bearer Token</option>
        <option value="oauth2">OAuth2 (Client Credentials)</option>
      </select>

      {auth.type === 'basic' && (
        <div className="space-y-2">
          <input
            type="text"
            placeholder="Username"
            value={auth.basicUser}
            onChange={(e) => updateAuth({ basicUser: e.target.value })}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded font-mono focus:outline-none focus:border-black"
          />
          <input
            type="password"
            placeholder="Password"
            value={auth.basicPass}
            onChange={(e) => updateAuth({ basicPass: e.target.value })}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded font-mono focus:outline-none focus:border-black"
          />
        </div>
      )}

      {auth.type === 'bearer' && (
        <input
          type="text"
          placeholder="Bearer Token"
          value={auth.bearerToken}
          onChange={(e) => updateAuth({ bearerToken: e.target.value })}
          className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded font-mono focus:outline-none focus:border-black"
        />
      )}

      {auth.type === 'oauth2' && (
        <div className="space-y-2">
          <input
            type="url"
            placeholder="Token URL"
            value={auth.oauthTokenUrl}
            onChange={(e) => updateAuth({ oauthTokenUrl: e.target.value })}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded font-mono focus:outline-none focus:border-black"
          />
          <input
            type="text"
            placeholder="Client ID"
            value={auth.oauthClientId}
            onChange={(e) => updateAuth({ oauthClientId: e.target.value })}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded font-mono focus:outline-none focus:border-black"
          />
          <input
            type="password"
            placeholder="Client Secret"
            value={auth.oauthClientSecret}
            onChange={(e) => updateAuth({ oauthClientSecret: e.target.value })}
            className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded font-mono focus:outline-none focus:border-black"
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={fetchOauthToken}
              disabled={isFetchingToken}
              className="px-3 py-1.5 text-xs font-medium bg-[#ed1c24] text-white rounded hover:bg-red-700 disabled:opacity-50 transition"
            >
              {isFetchingToken ? 'Fetching Token...' : 'Get Token'}
            </button>
            {auth.oauthAccessToken && (
              <button
                type="button"
                onClick={() => updateAuth({ oauthAccessToken: null })}
                className="text-xs text-gray-500 hover:text-black underline"
              >
                Clear Token
              </button>
            )}
          </div>
          {tokenError && (
            <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
              {tokenError}
            </p>
          )}
          {auth.oauthAccessToken && (
            <p className="text-xs text-green-700 bg-green-50 border border-green-200 rounded px-2.5 py-1.5 truncate font-mono">
              Token: {auth.oauthAccessToken}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default AuthHelper
