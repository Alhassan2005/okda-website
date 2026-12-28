// Adds the visit counter, the optional lead form and the discount wheel to
// every HTML page,
// so the existing pages stay byte-for-byte unchanged.
class InjectScript {
  element(el) {
    el.append('\n<script src="/v.js" defer></script>\n<script src="/wheel.js" defer></script>\n', { html: true });
  }
}

export async function onRequest(context) {
  const response = await context.next();
  try {
    if (response.status !== 200) return response;
    const type = response.headers.get('content-type') || '';
    if (!type.includes('text/html')) return response;
    return new HTMLRewriter().on('body', new InjectScript()).transform(response);
  } catch (e) {
    return response;
  }
}
