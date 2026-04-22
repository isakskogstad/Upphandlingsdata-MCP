#!/usr/bin/env node
/**
 * Swedish Public Procurement MCP Server v1.2.0
 *
 * Provides access to Swedish procurement data from multiple sources:
 * - Upphandlingsmyndigheten: Website search, Q&A, LOV, Criteria
 * - TED (EU Tenders): Swedish EU-level procurement notices
 *
 * Runs over stdio (local MCP client integration).
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  CallToolResult,
} from "@modelcontextprotocol/sdk/types.js";
import express from "express";

import {
  searchWebsite,
  searchQuestions,
  searchLOV,
  searchCriteria,
  getCriteriaCategories,
  getAPIOverview,
  searchTED,
  ValidationError,
  APIError,
} from "./handlers.js";

// ============================================================================
// CONSTANTS
// ============================================================================

const SERVER_NAME = "upphandlingsmyndigheten-mcp";
const SERVER_VERSION = "1.2.0";

/** Maximum request body size in bytes (10KB) */
const MAX_REQUEST_SIZE = "10kb";

// ============================================================================
// TOOL ARGUMENT TYPES
// ============================================================================

interface WebsiteSearchArgs {
  query: string;
  pageSize?: number;
  page?: number;
}

interface QuestionSearchArgs {
  query: string;
  pageSize?: number;
  page?: number;
}

interface LOVSearchArgs {
  query: string;
  pageSize?: number;
  region?: string;
}

interface CriteriaSearchArgs {
  query: string;
  pageSize?: number;
  type?: "Kriterium" | "Kriteriegrupp" | "Produktgrupp";
}

interface TEDSearchArgs {
  query?: string;
  limit?: number;
  scope?: "ACTIVE" | "ARCHIVE" | "ALL";
}

type ToolArgs =
  | WebsiteSearchArgs
  | QuestionSearchArgs
  | LOVSearchArgs
  | CriteriaSearchArgs
  | TEDSearchArgs
  | Record<string, never>;

// ============================================================================
// SHARED TOOL DEFINITIONS (DRY - used by both stdio and HTTP)
// ============================================================================

const TOOLS_SCHEMA = [
  {
    name: "uhm_overview",
    description:
      "Get an overview of all available Upphandlingsmyndigheten APIs and example queries",
    inputSchema: {
      type: "object" as const,
      properties: {},
    },
    annotations: {
      title: "API Overview",
      readOnlyHint: true,
    },
  },
  {
    name: "uhm_search_website",
    description:
      "Search all content on upphandlingsmyndigheten.se - articles, guides, news about public procurement in Sweden",
    inputSchema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description:
            'Search query (Swedish recommended, e.g., "direktupphandling", "ramavtal", "LOU")',
        },
        pageSize: {
          type: "integer",
          description: "Number of results to return (default: 20, max: 100)",
          default: 20,
        },
        page: {
          type: "integer",
          description: "Page number for pagination (default: 1)",
          default: 1,
        },
      },
      required: ["query"],
    },
    annotations: {
      title: "Search Website",
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  {
    name: "uhm_search_questions",
    description:
      "Search the Question Portal (Frågeportalen) - Q&A about public procurement answered by experts",
    inputSchema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description:
            'Search query (Swedish, e.g., "överprövning", "uteslutning", "upphandling")',
        },
        pageSize: {
          type: "integer",
          description: "Number of results to return (default: 20)",
          default: 20,
        },
        page: {
          type: "integer",
          description: "Page number for pagination (default: 1)",
          default: 1,
        },
      },
      required: ["query"],
    },
    annotations: {
      title: "Search Questions",
      readOnlyHint: true,
    },
  },
  {
    name: "uhm_search_lov",
    description:
      "Search LOV (Freedom of Choice / Valfrihetssystem) announcements - find service opportunities in Swedish municipalities",
    inputSchema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description:
            'Search query (Swedish, e.g., "hemtjänst", "äldreboende", "daglig verksamhet")',
        },
        pageSize: {
          type: "integer",
          description: "Number of results to return (default: 20)",
          default: 20,
        },
        region: {
          type: "string",
          description: "Filter by region/municipality name (optional)",
        },
      },
      required: ["query"],
    },
    annotations: {
      title: "Search LOV Systems",
      readOnlyHint: true,
    },
  },
  {
    name: "uhm_search_criteria",
    description:
      "Search sustainability criteria for public procurement - environmental and social requirements for products/services",
    inputSchema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description:
            'Search query (Swedish, e.g., "miljö", "fordon", "livsmedel", "städ")',
        },
        pageSize: {
          type: "integer",
          description: "Number of results to return (default: 20)",
          default: 20,
        },
        type: {
          type: "string",
          enum: ["Kriterium", "Kriteriegrupp", "Produktgrupp"],
          description:
            "Filter by type: Kriterium (individual criteria), Kriteriegrupp (criteria group), Produktgrupp (product group)",
        },
      },
      required: ["query"],
    },
    annotations: {
      title: "Search Criteria",
      readOnlyHint: true,
    },
  },
  {
    name: "uhm_get_criteria_categories",
    description:
      "Get all available criteria categories - lists product/service areas with sustainability criteria counts",
    inputSchema: {
      type: "object" as const,
      properties: {},
    },
    annotations: {
      title: "List Criteria Categories",
      readOnlyHint: true,
    },
  },
  {
    name: "uhm_search_ted",
    description:
      "Search TED (EU Tenders Electronic Daily) for Swedish procurement notices. Automatically filtered to Sweden only.",
    inputSchema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description:
            "Search query - freetext or TED expert syntax (optional). Swedish filter is automatic.",
        },
        limit: {
          type: "integer",
          description: "Number of results (default: 20, max: 100)",
          default: 20,
        },
        scope: {
          type: "string",
          enum: ["ACTIVE", "ARCHIVE", "ALL"],
          description:
            "Search scope: ACTIVE (current), ARCHIVE (historical), ALL (both). Default: ACTIVE",
          default: "ACTIVE",
        },
      },
    },
    annotations: {
      title: "Search TED (Swedish)",
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
];

// ============================================================================
// SHARED TOOL EXECUTION (DRY - used by both stdio and HTTP)
// ============================================================================

/**
 * Execute a tool call and return the result
 */
async function executeToolCall(
  name: string,
  args: ToolArgs,
): Promise<CallToolResult> {
  try {
    let result: unknown;

    switch (name) {
      case "uhm_overview":
        result = await getAPIOverview();
        break;

      case "uhm_search_website": {
        const typedArgs = args as WebsiteSearchArgs;
        result = await searchWebsite({
          query: typedArgs.query,
          pageSize: typedArgs.pageSize,
          page: typedArgs.page,
        });
        break;
      }

      case "uhm_search_questions": {
        const typedArgs = args as QuestionSearchArgs;
        result = await searchQuestions({
          query: typedArgs.query,
          pageSize: typedArgs.pageSize,
          page: typedArgs.page,
        });
        break;
      }

      case "uhm_search_lov": {
        const typedArgs = args as LOVSearchArgs;
        result = await searchLOV({
          query: typedArgs.query,
          pageSize: typedArgs.pageSize,
          region: typedArgs.region,
        });
        break;
      }

      case "uhm_search_criteria": {
        const typedArgs = args as CriteriaSearchArgs;
        result = await searchCriteria({
          query: typedArgs.query,
          pageSize: typedArgs.pageSize,
          type: typedArgs.type,
        });
        break;
      }

      case "uhm_get_criteria_categories":
        result = await getCriteriaCategories();
        break;

      case "uhm_search_ted": {
        const typedArgs = args as TEDSearchArgs;
        result = await searchTED({
          query: typedArgs.query,
          limit: typedArgs.limit,
          scope: typedArgs.scope,
        });
        break;
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  } catch (error) {
    // Determine error type and message
    let errorMessage: string;
    let errorType = "Error";

    if (error instanceof ValidationError) {
      errorType = "ValidationError";
      errorMessage = error.message;
    } else if (error instanceof APIError) {
      errorType = "APIError";
      // Sanitize API error messages (remove sensitive URLs)
      errorMessage = error.message.replace(/https?:\/\/[^\s]+/g, "[API_URL]");
    } else if (error instanceof Error) {
      errorMessage = error.message;
    } else {
      errorMessage = "An unexpected error occurred";
    }

    return {
      content: [{ type: "text", text: `${errorType}: ${errorMessage}` }],
      isError: true,
    };
  }
}

// ============================================================================
// STDIO SERVER (for local Claude Desktop)
// ============================================================================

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
    },
  );

  // Tools handler
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS_SCHEMA,
  }));

  // Tool call handler
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;
    return executeToolCall(name, args as ToolArgs);
  });

  // Resources handler
  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
      {
        uri: "uhm://overview",
        name: "Upphandlingsmyndigheten API Overview",
        description: "Overview of all available APIs and their capabilities",
        mimeType: "application/json",
      },
      {
        uri: "uhm://criteria/categories",
        name: "Criteria Categories",
        description:
          "All product/service categories with sustainability criteria",
        mimeType: "application/json",
      },
    ],
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const { uri } = request.params;

    let content: unknown;

    switch (uri) {
      case "uhm://overview":
        content = await getAPIOverview();
        break;
      case "uhm://criteria/categories":
        content = await getCriteriaCategories();
        break;
      default:
        throw new Error(`Unknown resource: ${uri}`);
    }

    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(content, null, 2),
        },
      ],
    };
  });

  // Prompts handler
  server.setRequestHandler(ListPromptsRequestSchema, async () => ({
    prompts: [
      {
        name: "explore_procurement",
        description: "Explore Swedish public procurement information",
        arguments: [
          {
            name: "topic",
            description:
              'Topic to explore (e.g., "direktupphandling", "LOU", "överprövning")',
            required: false,
          },
        ],
      },
      {
        name: "find_lov_opportunities",
        description:
          "Find business opportunities in Swedish Freedom of Choice systems",
        arguments: [
          {
            name: "service_type",
            description:
              'Type of service (e.g., "hemtjänst", "daglig verksamhet")',
            required: true,
          },
          {
            name: "region",
            description: "Region or municipality (optional)",
            required: false,
          },
        ],
      },
      {
        name: "sustainability_criteria",
        description: "Find sustainability criteria for a procurement category",
        arguments: [
          {
            name: "category",
            description:
              'Product/service category (e.g., "fordon", "livsmedel", "IT")',
            required: true,
          },
        ],
      },
    ],
  }));

  server.setRequestHandler(GetPromptRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    switch (name) {
      case "explore_procurement":
        return {
          messages: [
            {
              role: "user",
              content: {
                type: "text",
                text: `Help me understand Swedish public procurement${args?.topic ? ` focusing on: ${args.topic}` : ""}.

Use the Upphandlingsmyndigheten tools to:
1. Search the website for relevant articles and guides
2. Search the Question Portal for expert Q&A
3. Provide a summary of the key information

Start by using uhm_search_website and uhm_search_questions with relevant queries.`,
              },
            },
          ],
        };

      case "find_lov_opportunities":
        return {
          messages: [
            {
              role: "user",
              content: {
                type: "text",
                text: `Find business opportunities in Swedish Freedom of Choice (LOV) systems for: ${args?.service_type || "hemtjänst"}${args?.region ? ` in ${args.region}` : ""}.

Use the uhm_search_lov tool to find active announcements. For each opportunity, provide:
- Municipality name
- Service description
- Last updated date
- Link to full announcement`,
              },
            },
          ],
        };

      case "sustainability_criteria":
        return {
          messages: [
            {
              role: "user",
              content: {
                type: "text",
                text: `Find sustainability criteria for procurement of: ${args?.category || "products"}

Use the uhm_search_criteria and uhm_get_criteria_categories tools to:
1. List available criteria in this category
2. Explain the types of requirements (environmental, social)
3. Provide direct links to the criteria

Start by searching for criteria related to "${args?.category || "miljö"}".`,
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
// HTTP SERVER (optional local HTTP transport)
// ============================================================================

interface JSONRPCRequest {
  jsonrpc: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface JSONRPCResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

/**
 * Create a JSON-RPC success response
 */
function jsonRpcSuccess(
  id: string | number | null,
  result: unknown,
): JSONRPCResponse {
  return { jsonrpc: "2.0", id, result };
}

/**
 * Create a JSON-RPC error response
 */
function jsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown,
): JSONRPCResponse {
  return {
    jsonrpc: "2.0",
    id,
    error: { code, message, ...(data !== undefined ? { data } : {}) },
  };
}

async function startHTTPServer() {
  const app = express();

  // Middleware
  app.use(express.json({ limit: MAX_REQUEST_SIZE }));

  // CORS middleware
  app.use((_req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, X-API-Key");
    if (_req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });

  // Health check endpoint
  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      server: SERVER_NAME,
      version: SERVER_VERSION,
      timestamp: new Date().toISOString(),
    });
  });

  // Info endpoint
  app.get("/", (_req, res) => {
    res.json({
      name: SERVER_NAME,
      version: SERVER_VERSION,
      description:
        "Swedish Public Procurement MCP - Upphandlingsmyndigheten APIs + TED EU Tenders (Swedish only)",
      endpoints: {
        mcp: "POST /mcp",
        health: "GET /health",
      },
      tools: TOOLS_SCHEMA.map((t) => t.name),
    });
  });

  // MCP endpoint - handles JSON-RPC requests
  app.post("/mcp", async (req, res) => {
    const request = req.body as JSONRPCRequest;
    const requestId = request?.id ?? null;

    // Validate JSON-RPC request structure
    if (
      !request ||
      request.jsonrpc !== "2.0" ||
      typeof request.method !== "string"
    ) {
      return res
        .status(400)
        .json(
          jsonRpcError(
            requestId,
            -32600,
            "Invalid Request: Missing jsonrpc or method",
          ),
        );
    }

    try {
      let result: unknown;

      switch (request.method) {
        case "initialize":
          result = {
            protocolVersion: "2024-11-05",
            capabilities: { tools: {}, resources: {}, prompts: {} },
            serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
          };
          break;

        case "tools/list":
          result = { tools: TOOLS_SCHEMA };
          break;

        case "tools/call": {
          const params = request.params as
            | { name: string; arguments?: ToolArgs }
            | undefined;
          if (!params?.name) {
            return res.json(
              jsonRpcError(
                requestId,
                -32602,
                "Invalid params: missing tool name",
              ),
            );
          }
          result = await executeToolCall(params.name, params.arguments || {});
          break;
        }

        case "resources/list":
          result = {
            resources: [
              {
                uri: "uhm://overview",
                name: "API Overview",
                mimeType: "application/json",
              },
              {
                uri: "uhm://criteria/categories",
                name: "Criteria Categories",
                mimeType: "application/json",
              },
            ],
          };
          break;

        case "resources/read": {
          const params = request.params as { uri: string } | undefined;
          const uri = params?.uri;
          let content: unknown;
          if (uri === "uhm://overview") {
            content = await getAPIOverview();
          } else if (uri === "uhm://criteria/categories") {
            content = await getCriteriaCategories();
          } else {
            return res.json(
              jsonRpcError(requestId, -32602, `Unknown resource: ${uri}`),
            );
          }
          result = {
            contents: [
              {
                uri,
                mimeType: "application/json",
                text: JSON.stringify(content, null, 2),
              },
            ],
          };
          break;
        }

        case "prompts/list":
          result = {
            prompts: [
              {
                name: "explore_procurement",
                description: "Explore Swedish public procurement",
              },
              {
                name: "find_lov_opportunities",
                description: "Find LOV business opportunities",
              },
              {
                name: "sustainability_criteria",
                description: "Find sustainability criteria",
              },
            ],
          };
          break;

        default:
          return res.json(
            jsonRpcError(
              requestId,
              -32601,
              `Method not found: ${request.method}`,
            ),
          );
      }

      res.json(jsonRpcSuccess(requestId, result));
    } catch (error) {
      // Determine appropriate error code
      let code = -32603; // Internal error
      let message: string;
      let data: unknown;

      if (error instanceof ValidationError) {
        code = -32602; // Invalid params
        message = error.message;
      } else if (error instanceof APIError) {
        code = -32000; // Server error (custom)
        message = `Upstream API error: ${error.statusCode}`;
        data = { statusCode: error.statusCode };
      } else if (error instanceof Error) {
        message = error.message;
      } else {
        message = "An unexpected error occurred";
      }

      res.json(jsonRpcError(requestId, code, message, data));
    }
  });

  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  if (isNaN(PORT) || PORT < 1 || PORT > 65535) {
    console.error(`Invalid PORT: ${process.env.PORT}`);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`${SERVER_NAME} v${SERVER_VERSION} running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
    console.log(`MCP endpoint: http://localhost:${PORT}/mcp`);
  });

  // Graceful shutdown
  const shutdown = () => {
    console.log("\nShutting down gracefully...");
    server.close(() => {
      console.log("Server closed");
      process.exit(0);
    });

    // Force shutdown after 10s
    setTimeout(() => {
      console.error("Forced shutdown");
      process.exit(1);
    }, 10000);
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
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

  if (args.includes("--http")) {
    await startHTTPServer();
  } else {
    await startStdioServer();
  }
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
