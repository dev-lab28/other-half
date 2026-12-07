export async function onRequestPost(context) {
  try {
    const body = await context.request.json();
    if (!body.frames || !Array.isArray(body.frames) || body.frames.length !== 4) {
      return new Response(JSON.stringify({ error: 'Invalid frames payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const id = crypto.randomUUID().replace(/-/g, '').slice(0, 10);

    // Store in Cloudflare KV namespace named "SESSIONS" for 7 days (604800 seconds)
    await context.env.SESSIONS.put(id, JSON.stringify({ frames: body.frames }), {
      expirationTtl: 604800
    });

    return new Response(JSON.stringify({ id }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Failed to save session' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const id = url.searchParams.get('id');

  if (!id) {
    return new Response(JSON.stringify({ error: 'Missing id' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const data = await context.env.SESSIONS.get(id);
  if (!data) {
    return new Response(JSON.stringify({ error: 'Session not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  return new Response(data, {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}
