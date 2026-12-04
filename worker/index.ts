// Cloudflare Worker for dev-cf, test and prod. The built site (dist/) is served as static assets;
// this script only runs for /media/* (see run_worker_first in wrangler.jsonc) and serves those
// files from the environment's R2 bucket, the same paths the AWS dev site serves from S3.

interface Env {
  ASSETS: Fetcher;
  MEDIA: R2Bucket;
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/media/')) return env.ASSETS.fetch(request);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    }

    // R2 keys mirror the URL: /media/audio/x.mp3 -> media/audio/x.mp3
    const key = decodeURIComponent(url.pathname.slice(1));
    const object = await env.MEDIA.get(key, { range: request.headers, onlyIf: request.headers });
    if (!object) return new Response('Not found', { status: 404 });

    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    headers.set('accept-ranges', 'bytes'); // audio and video seek with range requests
    headers.set('cache-control', 'public, max-age=86400');

    if (!('body' in object)) return new Response(null, { status: 304, headers }); // If-None-Match hit

    const range = object.range as { offset?: number; length?: number } | undefined;
    if (request.headers.has('range') && range && range.offset !== undefined) {
      const end = range.offset + (range.length ?? object.size - range.offset) - 1;
      headers.set('content-range', `bytes ${range.offset}-${end}/${object.size}`);
      return new Response(request.method === 'HEAD' ? null : object.body, { status: 206, headers });
    }
    return new Response(request.method === 'HEAD' ? null : object.body, { headers });
  },
} satisfies ExportedHandler<Env>;
