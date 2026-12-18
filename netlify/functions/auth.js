const crypto = require("node:crypto");

exports.handler = async (event) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const origin = "https://resonant-florentine-3138b6.netlify.app";

  if (event.httpMethod !== "GET") {
    return { statusCode: 405, body: "Method not allowed" };
  }

  if (!clientId) {
    return { statusCode: 500, body: "OAuth configuration missing" };
  }

  const state = crypto.randomBytes(32).toString("hex");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: origin + "/.netlify/functions/callback",
    scope: "public_repo",
    state: state
  });

  return {
    statusCode: 302,
    headers: {
      Location: "https://github.com/login/oauth/authorize?" + params.toString(),
      "Set-Cookie": "oauth_state=" + state + "; Path=/.netlify/functions/; HttpOnly; Secure; SameSite=Lax; Max-Age=600",
      "Cache-Control": "no-store"
    },
    body: ""
  };
};
