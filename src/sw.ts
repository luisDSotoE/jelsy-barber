/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: any }

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

self.addEventListener('push', (e: any) => {
  let d: any = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    d = { body: e.data ? e.data.text() : '' }
  }

  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean; actions?: { action: string; title: string }[] } = {
    body: d.body || 'Tienes una actualización de tu cita.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: d.tag || 'jelsy-barber',
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url: d.url || '/' },
    actions: [{ action: 'open', title: 'Ver detalles' }],
  }

  e.waitUntil(self.registration.showNotification(d.title || 'Jelsy Barber', options))
})

self.addEventListener('notificationclick', (e: any) => {
  e.notification.close()
  const targetUrl = new URL(e.notification.data?.url || '/', self.location.origin).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.navigate(targetUrl).then((c) => c?.focus())
        }
      }
      return self.clients.openWindow(targetUrl)
    })
  )
})

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e: any) => e.waitUntil(self.clients.claim()))
