// Hosted photo measurement is on-device. No paid image provider is bound.
export function onRequestGet() {
  return Response.json({ configured: false }, {
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
