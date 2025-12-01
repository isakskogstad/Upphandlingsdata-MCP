# Upphandlingsmyndigheten MCP Server

MCP (Model Context Protocol) server providing access to Swedish National Agency for Public Procurement (Upphandlingsmyndigheten) open data APIs.

## Features

- **Website Search** - Search all content on upphandlingsmyndigheten.se
- **Question Portal** - Q&A about public procurement from experts
- **LOV Search** - Freedom of Choice (Valfrihetssystem) announcements
- **Criteria Search** - Sustainability criteria for procurement
- **Criteria Categories** - Product/service categories with criteria

## Installation

### Local (Claude Desktop)

```bash
npm install
npm run build
```

Add to Claude Desktop config (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "upphandlingsmyndigheten": {
      "command": "node",
      "args": ["/path/to/upphandlingsmyndigheten-mcp/dist/index.js", "--stdio"]
    }
  }
}
```

### Remote (HTTP)

Deploy to Render, Railway, or any Node.js host:

```bash
npm install
npm run build
npm start
```

The server runs on port 3000 by default (configurable via `PORT` env var).

## API Endpoints (HTTP mode)

- `GET /` - Server info
- `GET /health` - Health check
- `POST /mcp` - MCP JSON-RPC endpoint

## Tools

| Tool | Description |
|------|-------------|
| `uhm_overview` | Get overview of all available APIs |
| `uhm_search_website` | Search website content |
| `uhm_search_questions` | Search Q&A portal |
| `uhm_search_lov` | Search LOV announcements |
| `uhm_search_criteria` | Search sustainability criteria |
| `uhm_get_criteria_categories` | List all criteria categories |

## Usage Tips

- Use **Swedish search terms** for best results
- Example queries: "direktupphandling", "ramavtal", "LOU", "hemtjänst"

## License

MIT
