#!/usr/bin/env node
/**
 * Swedish Public Procurement MCP Server
 *
 * Provides access to Swedish procurement data from multiple sources:
 * - Upphandlingsmyndigheten: Website search, Q&A, LOV, Criteria
 * - TED (EU Tenders): Swedish EU-level procurement notices
 *
 * Supports both stdio (local) and HTTP (remote) transports.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import express from 'express';

import {
  searchWebsite,
  searchQuestions,
  searchLOV,
  searchCriteria,
  getCriteriaCategories,
  getAPIOverview,
  searchTED,
} from './handlers.js';

const SERVER_NAME = 'upphandlingsmyndigheten-mcp';
const SERVER_VERSION = '1.1.0';

function createServer() {
  const server = new Server(
    {
      name: SERVER_NAME,
      version: SERVER_VERSION,
    },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    }
  );

  // ============================================================================
  // TOOLS
  // ============================================================================

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'uhm_overview',
          description: 'Get an overview of all available Upphandlingsmyndigheten APIs and example queries',
          inputSchema: {
            type: 'object',
            properties: {},
          },
          annotations: {
            title: 'API Overview',
            readOnlyHint: true,
          },
        },
        {
          name: 'uhm_search_website',
          description: 'Search all content on upphandlingsmyndigheten.se - articles, guides, news about public procurement in Sweden',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Search query (Swedish recommended, e.g., "direktupphandling", "ramavtal", "LOU")',
              },
              pageSize: {
                type: 'integer',
                description: 'Number of results to return (default: 20, max: 100)',
                default: 20,
              },
              page: {
                type: 'integer',
                description: 'Page number for pagination (default: 1)',
                default: 1,
              },
            },
            required: ['query'],
          },
          annotations: {
            title: 'Search Website',
            readOnlyHint: true,
            openWorldHint: true,
          },
        },
        {
          name: 'uhm_search_questions',
          description: 'Search the Question Portal (Frågeportalen) - Q&A about public procurement answered by experts',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Search query (Swedish, e.g., "överprövning", "uteslutning", "upphandling")',
              },
              pageSize: {
                type: 'integer',
                description: 'Number of results to return (default: 20)',
                default: 20,
              },
            },
            required: ['query'],
          },
          annotations: {
            title: 'Search Questions',
            readOnlyHint: true,
          },
        },
        {
          name: 'uhm_search_lov',
          description: 'Search LOV (Freedom of Choice / Valfrihetssystem) announcements - find service opportunities in Swedish municipalities',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Search query (Swedish, e.g., "hemtjänst", "äldreboende", "daglig verksamhet")',
              },
              pageSize: {
                type: 'integer',
                description: 'Number of results to return (default: 20)',
                default: 20,
              },
              region: {
                type: 'string',
                description: 'Filter by region/municipality name (optional)',
              },
            },
            required: ['query'],
          },
          annotations: {
            title: 'Search LOV Systems',
            readOnlyHint: true,
          },
        },
        {
          name: 'uhm_search_criteria',
          description: 'Search sustainability criteria for public procurement - environmental and social requirements for products/services',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Search query (Swedish, e.g., "miljö", "fordon", "livsmedel", "städ")',
              },
              pageSize: {
                type: 'integer',
                description: 'Number of results to return (default: 20)',
                default: 20,
              },
              type: {
                type: 'string',
                enum: ['Kriterium', 'Kriteriegrupp', 'Produktgrupp'],
                description: 'Filter by type: Kriterium (individual criteria), Kriteriegrupp (criteria group), Produktgrupp (product group)',
              },
            },
            required: ['query'],
          },
          annotations: {
            title: 'Search Criteria',
            readOnlyHint: true,
          },
        },
        {
          name: 'uhm_get_criteria_categories',
          description: 'Get all available criteria categories - lists product/service areas with sustainability criteria counts',
          inputSchema: {
            type: 'object',
            properties: {},
          },
          annotations: {
            title: 'List Criteria Categories',
            readOnlyHint: true,
          },
        },
        {
          name: 'uhm_search_ted',
          description: 'Search TED (EU Tenders Electronic Daily) for Swedish procurement notices. Automatically filtered to Sweden only.',
          inputSchema: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'Additional search query using TED expert search syntax (optional). Swedish filter is automatic.',
              },
              limit: {
                type: 'integer',
                description: 'Number of results (default: 20, max: 100)',
                default: 20,
              },
              scope: {
                type: 'string',
                enum: ['ACTIVE', 'ARCHIVE', 'ALL'],
                description: 'Search scope: ACTIVE (current), ARCHIVE (historical), ALL (both). Default: ACTIVE',
                default: 'ACTIVE',
              },
            },
          },
          annotations: {
            title: 'Search TED (Swedish)',
            readOnlyHint: true,
            openWorldHint: true,
          },
        },
      ],
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;

    try {
      let result: any;

      switch (name) {
        case 'uhm_overview':
          result = await getAPIOverview();
          break;

        case 'uhm_search_website':
          result = await searchWebsite({
            query: (args as any).query,
            pageSize: (args as any).pageSize,
            page: (args as any).page,
          });
          break;

        case 'uhm_search_questions':
          result = await searchQuestions({
            query: (args as any).query,
            pageSize: (args as any).pageSize,
            page: (args as any).page,
          });
          break;

        case 'uhm_search_lov':
          result = await searchLOV({
            query: (args as any).query,
            pageSize: (args as any).pageSize,
            region: (args as any).region,
          });
          break;

        case 'uhm_search_criteria':
          result = await searchCriteria({
            query: (args as any).query,
            pageSize: (args as any).pageSize,
            type: (args as any).type,
          });
          break;

        case 'uhm_get_criteria_categories':
          result = await getCriteriaCategories();
          break;

        case 'uhm_search_ted':
          result = await searchTED({
            query: (args as any).query,
            limit: (args as any).limit,
            scope: (args as any).scope,
          });
          break;

        default:
          throw new Error(`Unknown tool: ${name}`);
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      return {
        content: [
          {
            type: 'text',
            text: `Error: ${message}`,
          },
        ],
        isError: true,
      };
    }
  });

  // ============================================================================
  // RESOURCES
  // ============================================================================

  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    return {
      resources: [
        {
          uri: 'uhm://overview',
          name: 'Upphandlingsmyndigheten API Overview',
          description: 'Overview of all available APIs and their capabilities',
          mimeType: 'application/json',
        },
        {
          uri: 'uhm://criteria/categories',
          name: 'Criteria Categories',
          description: 'All product/service categories with sustainability criteria',
          mimeType: 'application/json',
        },
      ],
    };
  });

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const { uri } = request.params;

    let content: any;

    switch (uri) {
      case 'uhm://overview':
        content = await getAPIOverview();
        break;

      case 'uhm://criteria/categories':
        content = await getCriteriaCategories();
        break;

      default:
        throw new Error(`Unknown resource: ${uri}`);
    }

    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(content, null, 2),
        },
      ],
    };
  });

  // ============================================================================
  // PROMPTS
  // ============================================================================

  server.setRequestHandler(ListPromptsRequestSchema, async () => {
    return {
      prompts: [
        {
          name: 'explore_procurement',
          description: 'Explore Swedish public procurement information',
          arguments: [
            {
              name: 'topic',
              description: 'Topic to explore (e.g., "direktupphandling", "LOU", "överprövning")',
              required: false,
            },
          ],
        },
        {
          name: 'find_lov_opportunities',
          description: 'Find business opportunities in Swedish Freedom of Choice systems',
          arguments: [
            {
              name: 'service_type',
              description: 'Type of service (e.g., "hemtjänst", "daglig verksamhet")',
              required: true,
            },
            {
              name: 'region',
              description: 'Region or municipality (optional)',
              required: false,
            },
          ],
        },
        {
          name: 'sustainability_criteria',
          description: 'Find sustainability criteria for a procurement category',
          arguments: [
            {
              name: 'category',
              description: 'Product/service category (e.g., "fordon", "livsmedel", "IT")',
              required: true,
            },
          ],
        },
      ],
    };
  });

  server.setRequestHandler(GetPromptRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    switch (name) {
      case 'explore_procurement':
        return {
          messages: [
            {
              role: 'user',
              content: {
                type: 'text',
                text: `Help me understand Swedish public procurement${args?.topic ? ` focusing on: ${args.topic}` : ''}.

Use the Upphandlingsmyndigheten tools to:
1. Search the website for relevant articles and guides
2. Search the Question Portal for expert Q&A
3. Provide a summary of the key information

Start by using uhm_search_website and uhm_search_questions with relevant queries.`,
              },
            },
          ],
        };

      case 'find_lov_opportunities':
        return {
          messages: [
            {
              role: 'user',
              content: {
                type: 'text',
                text: `Find business opportunities in Swedish Freedom of Choice (LOV) systems for: ${args?.service_type || 'hemtjänst'}${args?.region ? ` in ${args.region}` : ''}.

Use the uhm_search_lov tool to find active announcements. For each opportunity, provide:
- Municipality name
- Service description
- Last updated date
- Link to full announcement`,
              },
            },
          ],
        };

      case 'sustainability_criteria':
        return {
          messages: [
            {
              role: 'user',
              content: {
                type: 'text',
                text: `Find sustainability criteria for procurement of: ${args?.category || 'products'}

Use the uhm_search_criteria and uhm_get_criteria_categories tools to:
1. List available criteria in this category
2. Explain the types of requirements (environmental, social)
3. Provide direct links to the criteria

Start by searching for criteria related to "${args?.category || 'miljö'}".`,
              },
            },
          ],
        };

      default:
        throw new Error(`Unknown prompt: ${name}`);
    }
  });

  return server;
}

// ============================================================================
// HTTP TRANSPORT (for remote deployment)
// ============================================================================

// Tools definition for HTTP handler
function getToolsList() {
  return {
    tools: [
      {
        name: 'uhm_overview',
        description: 'Get an overview of all available Upphandlingsmyndigheten APIs and example queries',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'uhm_search_website',
        description: 'Search all content on upphandlingsmyndigheten.se - articles, guides, news about public procurement in Sweden',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query (Swedish recommended)' },
            pageSize: { type: 'integer', description: 'Number of results (default: 20)', default: 20 },
            page: { type: 'integer', description: 'Page number (default: 1)', default: 1 },
          },
          required: ['query'],
        },
      },
      {
        name: 'uhm_search_questions',
        description: 'Search the Question Portal (Frågeportalen) - Q&A about public procurement',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query (Swedish)' },
            pageSize: { type: 'integer', description: 'Number of results (default: 20)', default: 20 },
          },
          required: ['query'],
        },
      },
      {
        name: 'uhm_search_lov',
        description: 'Search LOV (Freedom of Choice) announcements - find service opportunities',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query (Swedish)' },
            pageSize: { type: 'integer', description: 'Number of results (default: 20)', default: 20 },
            region: { type: 'string', description: 'Filter by region/municipality (optional)' },
          },
          required: ['query'],
        },
      },
      {
        name: 'uhm_search_criteria',
        description: 'Search sustainability criteria for public procurement',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query (Swedish)' },
            pageSize: { type: 'integer', description: 'Number of results (default: 20)', default: 20 },
            type: { type: 'string', enum: ['Kriterium', 'Kriteriegrupp', 'Produktgrupp'], description: 'Filter by type' },
          },
          required: ['query'],
        },
      },
      {
        name: 'uhm_get_criteria_categories',
        description: 'Get all available criteria categories',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'uhm_search_ted',
        description: 'Search TED (EU Tenders) for Swedish procurement notices. Automatically filtered to Sweden.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Additional search query (optional)' },
            limit: { type: 'integer', description: 'Number of results (default: 20)', default: 20 },
            scope: { type: 'string', enum: ['ACTIVE', 'ARCHIVE', 'ALL'], description: 'Search scope', default: 'ACTIVE' },
          },
        },
      },
    ],
  };
}

// Handle tool calls for HTTP
async function handleToolCall(name: string, args: any) {
  let result: any;

  switch (name) {
    case 'uhm_overview':
      result = await getAPIOverview();
      break;
    case 'uhm_search_website':
      result = await searchWebsite({ query: args.query, pageSize: args.pageSize, page: args.page });
      break;
    case 'uhm_search_questions':
      result = await searchQuestions({ query: args.query, pageSize: args.pageSize, page: args.page });
      break;
    case 'uhm_search_lov':
      result = await searchLOV({ query: args.query, pageSize: args.pageSize, region: args.region });
      break;
    case 'uhm_search_criteria':
      result = await searchCriteria({ query: args.query, pageSize: args.pageSize, type: args.type });
      break;
    case 'uhm_get_criteria_categories':
      result = await getCriteriaCategories();
      break;
    case 'uhm_search_ted':
      result = await searchTED({ query: args.query, limit: args.limit, scope: args.scope });
      break;
    default:
      throw new Error(`Unknown tool: ${name}`);
  }

  return {
    content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
  };
}

async function startHTTPServer() {
  const app = express();
  app.use(express.json());

  // Health check endpoint
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', server: SERVER_NAME, version: SERVER_VERSION });
  });

  // Info endpoint
  app.get('/', (_req, res) => {
    res.json({
      name: SERVER_NAME,
      version: SERVER_VERSION,
      description: 'Swedish Public Procurement MCP - Upphandlingsmyndigheten APIs + TED EU Tenders (Swedish only)',
      endpoints: {
        mcp: 'POST /mcp',
        health: 'GET /health',
      },
      tools: [
        'uhm_overview',
        'uhm_search_website',
        'uhm_search_questions',
        'uhm_search_lov',
        'uhm_search_criteria',
        'uhm_get_criteria_categories',
        'uhm_search_ted',
      ],
    });
  });

  // MCP endpoint - handles JSON-RPC requests
  app.post('/mcp', async (req, res) => {
    try {
      const request = req.body;
      let result: any;

      switch (request.method) {
        case 'initialize':
          result = {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {}, resources: {}, prompts: {} },
            serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
          };
          break;

        case 'tools/list':
          result = getToolsList();
          break;

        case 'tools/call':
          result = await handleToolCall(request.params.name, request.params.arguments || {});
          break;

        case 'resources/list':
          result = {
            resources: [
              { uri: 'uhm://overview', name: 'API Overview', mimeType: 'application/json' },
              { uri: 'uhm://criteria/categories', name: 'Criteria Categories', mimeType: 'application/json' },
            ],
          };
          break;

        case 'resources/read':
          const uri = request.params.uri;
          let content: any;
          if (uri === 'uhm://overview') {
            content = await getAPIOverview();
          } else if (uri === 'uhm://criteria/categories') {
            content = await getCriteriaCategories();
          } else {
            throw new Error(`Unknown resource: ${uri}`);
          }
          result = { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(content, null, 2) }] };
          break;

        case 'prompts/list':
          result = {
            prompts: [
              { name: 'explore_procurement', description: 'Explore Swedish public procurement' },
              { name: 'find_lov_opportunities', description: 'Find LOV business opportunities' },
              { name: 'sustainability_criteria', description: 'Find sustainability criteria' },
            ],
          };
          break;

        default:
          result = { error: { code: -32601, message: `Method not found: ${request.method}` } };
      }

      res.json({ jsonrpc: '2.0', id: request.id, result });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({
        jsonrpc: '2.0',
        id: req.body?.id,
        error: { code: -32603, message },
      });
    }
  });

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`${SERVER_NAME} v${SERVER_VERSION} running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
  });
}

// ============================================================================
// STDIO TRANSPORT (for local Claude Desktop)
// ============================================================================

async function startStdioServer() {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`${SERVER_NAME} v${SERVER_VERSION} running on stdio`);
}

// ============================================================================
// MAIN
// ============================================================================

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--stdio') || args.includes('-s')) {
    await startStdioServer();
  } else {
    await startHTTPServer();
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
