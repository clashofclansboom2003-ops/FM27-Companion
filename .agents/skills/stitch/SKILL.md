---
description: 'REQUIRED whenever the user mentions "Google Stitch" OR asks anything to do with UI design, redesigning, styling, layout changes, themes, or visual updates to the website.'
---

# Google Stitch MCP fallback

Use this only when the Google Stitch MCP tools are not loaded in the session. The endpoint is `https://stitch.googleapis.com/mcp`.

Keep the API key in the `STITCH_API_KEY` environment variable. Never put the key itself in a command, file, URL, or output. If the variable is missing, ask the user to configure it in the environment before making a request.

Call the endpoint with `curl` using JSON-RPC over HTTP. Pass the key as the `X-Goog-Api-Key` header through curl's header option, and use a quoted shell expansion so the value is supplied from the environment:

```sh
curl --silent --show-error --fail-with-body \
  -H 'Content-Type: application/json' \
  -H "X-Goog-Api-Key: $STITCH_API_KEY" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"codex-curl-fallback","version":"1.0"}}}' \
  'https://stitch.googleapis.com/mcp'
```

Use the protocol version and initialization fields required by the current MCP specification if the endpoint reports that the example version is unsupported. After initialization, send `notifications/initialized`, then use `tools/list` to discover available tools. Invoke a discovered tool with `tools/call` and its exact tool name and argument schema. Keep the JSON-RPC request ID unique per request. For example, once a tool and its schema are known:

```sh
curl --silent --show-error --fail-with-body \
  -H 'Content-Type: application/json' \
  -H "X-Goog-Api-Key: $STITCH_API_KEY" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' \
  'https://stitch.googleapis.com/mcp'
```

If the server requires a persistent MCP session, preserve and return its session header on subsequent requests, as required by the response. Do not print or log the API key. Do not claim a request succeeded unless the JSON-RPC response confirms it.
