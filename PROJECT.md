# Upphandlingsmyndigheten MCP Server

## Overview

MCP server providing access to Swedish National Agency for Public Procurement (Upphandlingsmyndigheten) open data APIs.

## Tech Stack

- TypeScript
- Node.js
- MCP SDK (@modelcontextprotocol/sdk)
- Express (for HTTP transport)

## Project Structure

```
upphandlingsmyndigheten-mcp/
├── src/
│   ├── index.ts        # Main server (stdio)
│   ├── handlers.ts     # API call handlers
│   └── types.ts        # TypeScript types
├── dist/               # Compiled output
└── package.json
```

## APIs Integrated

1. **Website Search** - Search all website content
2. **Question Portal** - Q&A from procurement experts
3. **LOV Search** - Freedom of Choice system announcements
4. **Criteria Search** - Sustainability criteria
5. **Criteria Categories** - Product/service categories

## Installation

- **Local**: Runs with stdio transport for Claude Desktop / Code / other MCP clients

## Settings

- Build: `npm run build`
- Start (HTTP): `npm start` (PORT=3000)
- Start (stdio): `node dist/index.js --stdio`

## Notes

- All APIs are public and freely available
- Swedish language queries recommended for best results
