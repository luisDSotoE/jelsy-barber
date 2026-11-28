/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: any }

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

self.addEventListener('push', (e: any) => {
  const d = e.data ? e.data.json() : {}
  e.waitUntil(
    self.registration.showNotification(d.title || 'Jelsy Barber', {
      body: d.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: d.url || '/' },
    })
  )
})

self.addEventListener('notificationclick', (e: any) => {
  e.notification.close()
  e.waitUntil(self.clients.openWindow(e.notification.data?.url || '/'))
})

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e: any) => e.waitUntil(self.clients.claim()))
