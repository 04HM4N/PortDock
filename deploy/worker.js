// Static asset worker for PortDeck: serves the built SPA and falls back to
// index.html for client-side routes such as /#/play/<id>.
export default {
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (response.status !== 404) return response;

    const url = new URL(request.url);
    if (url.pathname.includes(".")) return response;

    const fallback = new URL("/index.html", url);
    return env.ASSETS.fetch(new Request(fallback.toString(), request));
  },
};
