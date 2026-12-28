const CACHE_NAME = "creatorearn-shell-v2";
const APP_ASSETS = [
    "./index.html",
    "./style.css",
    "./script.js",
    "./pwa.js",
    "./manifest.webmanifest",
    "./icon.svg",
    "./icon-192.png",
    "./icon-512.png",
    "./apple-touch-icon.png"
];

self.addEventListener("install", function(event) {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(function(cache) {
                return cache.addAll(APP_ASSETS);
            })
            .then(function() {
                return self.skipWaiting();
            })
    );
});

self.addEventListener("activate", function(event) {
    event.waitUntil(
        caches.keys().then(function(keys) {
            return Promise.all(keys.map(function(key) {
                if (key.startsWith("creatorearn-shell-") && key !== CACHE_NAME) {
                    return caches.delete(key);
                }
            }));
        }).then(function() {
            return self.clients.claim();
        })
    );
});

self.addEventListener("fetch", function(event) {
    const request = event.request;
    const url = new URL(request.url);

    if (request.method !== "GET" || url.origin !== self.location.origin ||
        url.pathname.startsWith("/api/")) {
        return;
    }

    if (request.mode === "navigate") {
        event.respondWith(
            fetch(request).catch(function() {
                return caches.match("./index.html");
            })
        );
        return;
    }

    const assetPaths = APP_ASSETS.map(function(asset) {
        return new URL(asset, self.location.href).pathname;
    });

    if (!assetPaths.includes(url.pathname)) return;

    event.respondWith(
        fetch(request).then(function(response) {
            if (response.ok) {
                const copy = response.clone();
                caches.open(CACHE_NAME).then(function(cache) {
                    cache.put(request, copy);
                });
            }
            return response;
        }).catch(function() {
            return caches.match(request).then(function(cached) {
                return cached || Response.error();
            });
        })
    );
});

self.addEventListener("push", function(event) {
    let data = {};

    try {
        data = event.data ? event.data.json() : {};
    } catch (error) {
        data = {};
    }

    const title = data.title || "CreatorEarn";
    const options = {
        body: data.body || "You have a new CreatorEarn update.",
        icon: data.icon || "./icon-192.png",
        badge: data.badge || "./icon-192.png",
        data: data.url || "./index.html",
        tag: data.tag || "creatorearn-update"
    };

    event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", function(event) {
    event.notification.close();
    const targetUrl = event.notification.data || "./index.html";

    event.waitUntil(
        clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(windowClients) {
            for (let i = 0; i < windowClients.length; i++) {
                const client = windowClients[i];
                if ("focus" in client) {
                    return client.focus().then(function(focusedClient) {
                        if (focusedClient && "navigate" in focusedClient) {
                            return focusedClient.navigate(targetUrl);
                        }
                    });
                }
            }

            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
        })
    );
});