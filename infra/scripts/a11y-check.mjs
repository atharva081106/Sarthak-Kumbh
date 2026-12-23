import assert from 'node:assert/strict';

const WEB = process.env.WEB_URL || 'http://localhost:3000';
const ROUTES = ['/', '/destinations', '/snan-schedule', '/explore', '/transport', '/services', '/assistant', '/account', '/privacy'];

async function run() {
  for (const route of ROUTES) {
    const res = await fetch(`${WEB}${route}`);
    assert.equal(res.status, 200, `${route} returned ${res.status}`);
    const html = await res.text();

    assert.match(html, /<html[^>]+lang="en"/i, `${route} missing <html lang>`);
    assert.match(html, /<title>[^<]+<\/title>/i, `${route} missing <title>`);
    assert.match(html, /<main[\s>]/i, `${route} missing <main> landmark`);

    // Ensure every <img> tag has a non-empty alt attribute
    const imgs = [...html.matchAll(/<img\b[^>]*>/gi)];
    for (const m of imgs) {
      assert.match(m[0], /alt="[^"]+"/i, `${route} has <img> without alt text: ${m[0]}`);
    }
  }
  console.log(`Accessibility & semantic check passed for ${ROUTES.length} routes.`);
}

run().catch((err) => {
  console.error('Accessibility check failed:', err);
  process.exit(1);
});
