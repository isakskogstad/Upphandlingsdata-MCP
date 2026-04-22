# Upphandlingsmyndigheten MCP Server

MCP (Model Context Protocol) server providing access to Swedish public procurement data, combining Upphandlingsmyndigheten APIs with TED (EU Tenders Electronic Daily).

## Features

### Upphandlingsmyndigheten APIs

- **Website Search** - Search all content on upphandlingsmyndigheten.se
- **Question Portal** - Q&A about public procurement from experts
- **LOV Search** - Freedom of Choice (Valfrihetssystem) announcements
- **Criteria Search** - Sustainability criteria for procurement
- **Criteria Categories** - Product/service categories with criteria

### TED (EU Procurement)

- **TED Search** - Search EU procurement notices (Swedish only)
- Automatically filters to Swedish notices (CY=SWE)
- Supports freetext and expert query syntax
- Access to 24,000+ Swedish procurement notices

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

## Tools

| Tool                          | Description                                      |
| ----------------------------- | ------------------------------------------------ |
| `uhm_overview`                | Get overview of all available APIs               |
| `uhm_search_website`          | Search website content                           |
| `uhm_search_questions`        | Search Q&A portal                                |
| `uhm_search_lov`              | Search LOV announcements                         |
| `uhm_search_criteria`         | Search sustainability criteria                   |
| `uhm_get_criteria_categories` | List all criteria categories                     |
| `uhm_search_ted`              | Search TED EU procurement notices (Swedish only) |

## Usage Tips

- Use **Swedish search terms** for best results
- Example queries: "direktupphandling", "ramavtal", "LOU", "hemtjänst"

### TED Search Examples

```json
// Basic search - returns all Swedish notices
{ "limit": 10 }

// Freetext search
{ "query": "IT", "limit": 10 }

// Expert query syntax
{ "query": "TD=works", "limit": 10 }

// Search archived notices
{ "query": "bygg", "scope": "ARCHIVE", "limit": 10 }
```

**Scope options:** `ACTIVE` (default), `ARCHIVE`, `ALL`

## License

MIT
