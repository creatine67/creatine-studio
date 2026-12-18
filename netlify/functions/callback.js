const crypto = require("node:crypto");

const origin = "https://resonant-florentine-3138b6.netlify.app";

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Set-Cookie": "oauth_state=; Path=/.netlify/functions/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"
  };

  const fail = (statusCode, body) => ({
    statusCode,
    headers,
    body
  });

  if (event.httpMethod !== "GET") {
    return fail(405, "Method not allowed");
  }

  const { code, state } = event.queryStringParameters || {};
  const cookie = event.headers.cookie || event.headers.Cookie || "";
  const savedState = cookie.match(/(?:^|;\s*)oauth_state=([a-f0-9]{64})(?:;|$)/)?.[1];

  if (!code || !state || !savedState ||
      !/^[a-f0-9]{64}$/.test(state) ||
      !crypto.timingSafeEqual(Buffer.from(state), Buffer.from(savedState))) {
    return fail(403, "Invalid OAuth state");
  }

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return fail(500, "OAuth configuration missing");
  }

  try {
    const response = await fetch(
      "https://github.com/login/oauth/access_token",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: origin + "/.netlify/functions/callback"
        })
      }
    );

    const data = await response.json();

    if (!response.ok || !data.access_token) {
      return fail(401, "GitHub authorization failed");
    }

    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: "Bearer " + data.access_token,
        Accept: "application/vnd.github+json",
        "User-Agent": "CREATINE-STUDIO"
      }
    });

    const user = await userResponse.json();

    if (!userResponse.ok || user.login !== "creatine67") {
      return fail(403, "Access denied");
    }

    const message = JSON.stringify(
      "authorization:github:success:" +
      JSON.stringify({
        token: data.access_token,
        provider: "github"
      })
    ).replace(/</g, "\\u003c");

    return {
      statusCode: 200,
      headers,
      body: `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body>
<p>GitHub 登录成功，正在返回管理后台。</p>
<script>
(function () {
  const origin = ${JSON.stringify(origin)};
  if (!window.opener) return;

  function receiveMessage(event) {
    if (event.origin !== origin ||
        event.source !== window.opener) return;

    window.opener.postMessage(${message}, origin);
    window.removeEventListener("message", receiveMessage);
  }

  window.addEventListener("message", receiveMessage);
  window.opener.postMessage("authorizing:github", origin);
})();
</script>
</body>
</html>`
    };
  } catch {
    return fail(500, "OAuth request failed");
  }
};
