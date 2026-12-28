// Minimal stand-in for an ESP/WLED-style controller. It implements the HTTP endpoints
// that LoveLightsApp calls, so the Playwright suite can run without hardware.
import http from 'node:http';

const port = Number(process.env.PORT ?? 8081);

const networks = [
  { ssid: 'HomeNetwork', rssi: -48, bssid: '00:11:22:33:44:55' },
  { ssid: 'GuestNetwork', rssi: -71, bssid: '00:11:22:33:44:66' },
];

const CONTROL_PAGE = `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>LoveLights Control</title></head>
  <body>
    <h1>LoveLights</h1>
    <label for="brightness">Brightness</label>
    <input id="brightness" type="range" min="0" max="255" value="128">
  </body>
</html>`;

let lastSettings = null;

const send = (res, status, body, contentType = 'application/json') => {
  res.writeHead(status, { 'Content-Type': contentType });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host}`);

  if (req.method === 'GET' && url.pathname === '/json/info') {
    return send(res, 200, { name: 'LoveLights Mock', ver: 'mock' });
  }

  if (req.method === 'GET' && url.pathname === '/json/net') {
    return send(res, 200, { networks });
  }

  if (req.method === 'POST' && url.pathname === '/settings/wifi') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      lastSettings = Object.fromEntries(new URLSearchParams(body));
      send(res, 200, 'OK', 'text/plain');
    });
    return;
  }

  // Mock-only endpoint so tests can inspect what the device received.
  if (req.method === 'GET' && url.pathname === '/__mock__/last-settings') {
    return send(res, 200, lastSettings ?? {});
  }

  if (req.method === 'GET' && url.pathname === '/' && url.searchParams.has('sliders')) {
    return send(res, 200, CONTROL_PAGE, 'text/html');
  }

  send(res, 404, { error: 'not found' });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Mock LoveLights device listening on http://127.0.0.1:${port}`);
});
