/**
 * OAuth2 Callback Server
 * Spins up a temporary local HTTP server to capture the Google OAuth redirect.
 * Port: 9876 → Redirect URI: http://localhost:9876/oauth2callback
 */

const http = require('http');
const { URL } = require('url');

const CALLBACK_PORT = 9876;
const REDIRECT_URI = `http://localhost:${CALLBACK_PORT}/oauth2callback`;

/**
 * Starts the callback server and returns a Promise that resolves
 * with the authorization code once the user completes OAuth.
 * @returns {Promise<string>} auth code
 */
function waitForOAuthCode() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const url = new URL(req.url, `http://localhost:${CALLBACK_PORT}`);

        if (url.pathname !== '/oauth2callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }

        const code  = url.searchParams.get('code');
        const error = url.searchParams.get('error');

        if (error) {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(buildPage('Authentication Cancelled', '❌', error, '#ff4444'));
          server.close();
          reject(new Error(`OAuth error: ${error}`));
          return;
        }

        if (!code) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end(buildPage('Error', '⚠️', 'No authorization code received.', '#ff8800'));
          server.close();
          reject(new Error('No auth code in callback'));
          return;
        }

        // Success — send a nice closure page
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(buildPage(
          'Connected!',
          '🍒',
          'Brainy is now connected to Google Chat.<br>You can close this tab.',
          '#ff6b9d'
        ));

        server.close();
        resolve(code);
      } catch (err) {
        res.writeHead(500);
        res.end('Internal error');
        server.close();
        reject(err);
      }
    });

    server.on('error', (err) => {
      reject(err);
    });

    server.listen(CALLBACK_PORT, '127.0.0.1', () => {
      console.log(`[Brainy Auth] Callback server listening on port ${CALLBACK_PORT}`);
    });
  });
}

function buildPage(title, icon, message, color) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title} — Brainy</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Inter', 'Segoe UI', sans-serif;
      background: #0d0a16;
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
    }
    .card {
      text-align: center;
      padding: 48px 56px;
      background: rgba(255,255,255,0.04);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 20px;
      max-width: 400px;
    }
    .icon { font-size: 56px; margin-bottom: 20px; }
    h1 { font-size: 24px; font-weight: 700; color: ${color}; margin-bottom: 12px; }
    p { font-size: 14px; color: rgba(255,255,255,0.55); line-height: 1.6; }
    .brand {
      margin-top: 32px;
      font-size: 11px;
      color: rgba(255,255,255,0.2);
      letter-spacing: 0.5px;
      text-transform: uppercase;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${icon}</div>
    <h1>${title}</h1>
    <p>${message}</p>
    <p class="brand">Brainy — AI Desktop Companion</p>
  </div>
</body>
</html>`;
}

module.exports = { waitForOAuthCode, REDIRECT_URI, CALLBACK_PORT };
