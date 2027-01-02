import React from 'react'
import ReactDOM from 'react-dom/client'
import '@/src/styles/fonts.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/ibm-plex-mono/latin-600.css'
import '@/src/styles/globals.css'
import { RouterProvider } from 'react-router-dom'
import { router } from '@/src/app/App'

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)
