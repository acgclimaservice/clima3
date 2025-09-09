// Service Worker per Trello Tecnici PWA
const CACHE_NAME = 'trello-lorenzo-v2.0.0';
const STATIC_CACHE_NAME = 'trello-lorenzo-static-v2.0.0';
const API_CACHE_NAME = 'trello-lorenzo-api-v2.0.0';

// File da cachare per offline
const STATIC_FILES = [
    './',
    './index.html',
    './manifest.json',
    './favicon.ico'
];

// Installa Service Worker
self.addEventListener('install', event => {
    console.log('SW: Installing Service Worker');
    
    event.waitUntil(
        caches.open(STATIC_CACHE_NAME)
            .then(cache => {
                console.log('SW: Caching static files');
                return cache.addAll(STATIC_FILES);
            })
            .then(() => {
                console.log('SW: Installation complete');
                return self.skipWaiting();
            })
    );
});

// Attiva Service Worker
self.addEventListener('activate', event => {
    console.log('SW: Activating Service Worker');
    
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== STATIC_CACHE_NAME && 
                        cacheName !== API_CACHE_NAME &&
                        cacheName !== CACHE_NAME) {
                        console.log('SW: Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => {
            console.log('SW: Activation complete');
            return self.clients.claim();
        })
    );
});

// Intercetta requests (strategia Cache First per static, Network First per API)
self.addEventListener('fetch', event => {
    const url = new URL(event.request.url);
    
    // API Trello - Network First (sempre dati freschi quando online)
    if (url.hostname === 'api.trello.com') {
        event.respondWith(
            fetch(event.request)
                .then(response => {
                    // Se online, aggiorna cache API
                    const responseClone = response.clone();
                    caches.open(API_CACHE_NAME).then(cache => {
                        cache.put(event.request, responseClone);
                    });
                    return response;
                })
                .catch(() => {
                    // Se offline, usa cache API
                    console.log('SW: Offline - serving from API cache');
                    return caches.match(event.request);
                })
        );
        return;
    }
    
    // File statici - Cache First (velocità massima)
    if (STATIC_FILES.some(file => event.request.url.endsWith(file))) {
        event.respondWith(
            caches.match(event.request).then(response => {
                return response || fetch(event.request);
            })
        );
        return;
    }
    
    // Tutti gli altri - Network First
    event.respondWith(
        fetch(event.request).catch(() => {
            return caches.match(event.request);
        })
    );
});

// Background sync (per future implementazioni)
self.addEventListener('sync', event => {
    console.log('SW: Background sync:', event.tag);
    
    if (event.tag === 'trello-sync') {
        event.waitUntil(
            // Qui potremo implementare sync in background
            console.log('SW: Background Trello sync requested')
        );
    }
});

// Push notifications (per future implementazioni)
self.addEventListener('push', event => {
    console.log('SW: Push received:', event);
    
    const options = {
        body: event.data ? event.data.text() : 'Nuovi interventi disponibili',
        icon: './icon-192x192.png',
        badge: './icon-72x72.png',
        vibrate: [100, 50, 100],
        data: {
            dateOfArrival: Date.now(),
            primaryKey: 1
        },
        actions: [
            {
                action: 'explore',
                title: 'Apri App',
                icon: './icon-192x192.png'
            },
            {
                action: 'close',
                title: 'Chiudi'
            }
        ]
    };
    
    event.waitUntil(
        self.registration.showNotification('Interventi Lorenzo', options)
    );
});

// Click su notifica
self.addEventListener('notificationclick', event => {
    console.log('SW: Notification clicked');
    
    event.notification.close();
    
    if (event.action === 'explore') {
        event.waitUntil(
            clients.openWindow('./')
        );
    }
});

console.log('SW: Service Worker loaded successfully');