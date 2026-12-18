import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { handleNodeProxyRequest } from './server/proxyCore'

function relayApiProxyPlugin(): Plugin {
  return {
    name: 'relayapi-proxy',
    configureServer(server) {
      server.middlewares.use('/api/proxy', (req, res, next) => {
        const path = req.url?.split('?')[0] ?? '/'
        if (path !== '/' && path !== '') {
          next()
          return
        }
        void handleNodeProxyRequest(req, res, true)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), relayApiProxyPlugin()],
})
