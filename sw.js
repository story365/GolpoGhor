const CACHE_NAME = "golpoghor-cache-v0.0.1";
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./logo.jpg"
];

// Install: স্ট্যাটিক অ্যাসেট ক্যাশ করুন
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn("Some static assets failed to cache:", err);
      });
    })
  );
});

// Activate: পুরোনো ক্যাশ মুছে ফেলুন এবং ক্লায়েন্ট নিয়ন্ত্রণ নিন
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// পেজ থেকে skipWaiting বার্তা পেলে নতুন ভার্সন সক্রিয় করুন
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Fetch: শুধু GET রিকোয়েস্ট হ্যান্ডেল করুন; Firebase/API কল নেটওয়ার্কে যেতে দিন
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // ক্রস-অরিজিন বা Firebase রিকোয়েস্ট সরাসরি নেটওয়ার্কে পাঠান
  if (url.origin !== self.location.origin) return;

  // HTML নেভিগেশনের জন্য Network-First, অফলাইনে ক্যাশ fallback
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // স্ট্যাটিক ফাইলের জন্য Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
