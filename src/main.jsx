import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || 'https://bonyquvaqgwqrsaznjwf.supabase.co').replace(/\/+$/, '')
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || ''
const foodhubApiUrl = `${supabaseUrl}/functions/v1/foodhub-api`
const browserFetch = window.fetch.bind(window)

window.fetch = (resource, init = {}) => {
  if (typeof resource !== 'string' || !resource.startsWith('/api/')) {
    return browserFetch(resource, init)
  }
  const headers = new Headers(init.headers)
  if (supabasePublishableKey) headers.set('apikey', supabasePublishableKey)
  const sessionToken = sessionStorage.getItem('foodhub_session_token')
  if (sessionToken) headers.set('authorization', `Bearer ${sessionToken}`)
  return browserFetch(`${foodhubApiUrl}${resource}`, {
    ...init,
    headers,
    credentials: 'omit',
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
