/**
 * API Handlers for Upphandlingsmyndigheten MCP Server
 * Makes REAL HTTP calls to the Swedish National Agency for Public Procurement APIs
 */

import type {
  WebsiteSearchResponse,
  QuestionSearchResponse,
  LOVSearchResponse,
  CriteriaSearchResponse,
  CriteriaFilterResponse,
  TEDSearchResponse,
  TEDSearchParams,
} from './types.js';

// ============================================================================
// CONSTANTS
// ============================================================================

const BASE_URL = 'https://www.upphandlingsmyndigheten.se';
const TED_API_URL = 'https://api.ted.europa.eu';

const DEFAULT_HEADERS = {
  'Accept': 'application/json',
  'User-Agent': 'MCP-Server/1.1 (Upphandlingsmyndigheten)',
};

/** Request timeout in milliseconds (30 seconds) */
const REQUEST_TIMEOUT_MS = 30000;

/** Default page size for search results */
const DEFAULT_PAGE_SIZE = 20;

/** Maximum page size allowed */
const MAX_PAGE_SIZE = 100;

/** Default page number */
const DEFAULT_PAGE = 1;

// ============================================================================
// VALIDATION
// ============================================================================

/**
 * Validation error for invalid inputs
 */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/**
 * API error for upstream API failures
 */
export class APIError extends Error {
  constructor(
    public statusCode: number,
    public statusText: string,
    message: string
  ) {
    super(message);
    this.name = 'APIError';
  }
}

/**
 * Validate search input parameters
 */
function validateSearchInput(args: {
  query: string;
  pageSize?: number;
  page?: number;
}): { query: string; pageSize: number; page: number } {
  // Validate query
  if (!args.query || typeof args.query !== 'string') {
    throw new ValidationError('Query is required and must be a string');
  }

  const query = args.query.trim();
  if (query.length === 0) {
    throw new ValidationError('Query cannot be empty');
  }

  if (query.length > 500) {
    throw new ValidationError('Query too long: maximum 500 characters');
  }

  // Validate pageSize
  let pageSize = DEFAULT_PAGE_SIZE;
  if (args.pageSize !== undefined) {
    if (!Number.isInteger(args.pageSize) || args.pageSize < 1) {
      throw new ValidationError('pageSize must be a positive integer');
    }
    pageSize = Math.min(args.pageSize, MAX_PAGE_SIZE);
  }

  // Validate page
  let page = DEFAULT_PAGE;
  if (args.page !== undefined) {
    if (!Number.isInteger(args.page) || args.page < 1) {
      throw new ValidationError('page must be a positive integer');
    }
    page = args.page;
  }

  return { query, pageSize, page };
}

/**
 * Validate TED search parameters
 */
function validateTEDInput(args: TEDSearchParams): {
  query?: string;
  limit: number;
  scope: 'ACTIVE' | 'ARCHIVE' | 'ALL';
} {
  // Validate query if provided
  let query: string | undefined;
  if (args.query !== undefined) {
    if (typeof args.query !== 'string') {
      throw new ValidationError('Query must be a string');
    }
    query = args.query.trim();
    if (query.length > 1000) {
      throw new ValidationError('Query too long: maximum 1000 characters');
    }
    if (query.length === 0) {
      query = undefined;
    }
  }

  // Validate limit
  let limit = DEFAULT_PAGE_SIZE;
  if (args.limit !== undefined) {
    if (!Number.isInteger(args.limit) || args.limit < 1) {
      throw new ValidationError('limit must be a positive integer');
    }
    limit = Math.min(args.limit, MAX_PAGE_SIZE);
  }

  // Validate scope
  const validScopes: Array<'ACTIVE' | 'ARCHIVE' | 'ALL'> = ['ACTIVE', 'ARCHIVE', 'ALL'];
  let scope: 'ACTIVE' | 'ARCHIVE' | 'ALL' = 'ACTIVE';
  if (args.scope !== undefined) {
    if (!validScopes.includes(args.scope)) {
      throw new ValidationError(`Invalid scope: must be one of ${validScopes.join(', ')}`);
    }
    scope = args.scope;
  }

  return { query, limit, scope };
}

// ============================================================================
// API FETCHING WITH TIMEOUT
// ============================================================================

/**
 * Creates a fetch request with timeout using AbortController
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new APIError(408, 'Request Timeout', `Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Generic API fetch function with timeout and error handling
 */
async function fetchAPI<T>(endpoint: string, params?: Record<string, string | number>): Promise<T> {
  const url = new URL(endpoint, BASE_URL);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const response = await fetchWithTimeout(url.toString(), {
    method: 'GET',
    headers: DEFAULT_HEADERS,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new APIError(
      response.status,
      response.statusText,
      `API request failed: ${response.status} ${response.statusText}${errorText ? ` - ${errorText.slice(0, 200)}` : ''}`
    );
  }

  return response.json();
}

// ============================================================================
// HANDLER FUNCTIONS
// ============================================================================

/**
 * Search the entire Upphandlingsmyndigheten website
 * Searches articles, guides, news, and all content
 */
export async function searchWebsite(args: {
  query: string;
  pageSize?: number;
  page?: number;
}): Promise<WebsiteSearchResponse> {
  const { query, pageSize, page } = validateSearchInput(args);

  return fetchAPI<WebsiteSearchResponse>('/api/sv/upphandlingsmyndigheten/search', {
    query,
    pageSize,
    page,
  });
}

/**
 * Search the Question Portal (Frågeportalen)
 * Contains Q&A about public procurement from experts
 */
export async function searchQuestions(args: {
  query: string;
  pageSize?: number;
  page?: number;
}): Promise<QuestionSearchResponse> {
  const { query, pageSize, page } = validateSearchInput(args);

  return fetchAPI<QuestionSearchResponse>('/api/sv/questionportal/autocomplete', {
    query,
    pageSize,
    page,
  });
}

/**
 * Search LOV (Freedom of Choice Systems / Valfrihetssystem)
 * Find announcements for services under the Freedom of Choice Act
 */
export async function searchLOV(args: {
  query: string;
  pageSize?: number;
  region?: string;
}): Promise<LOVSearchResponse> {
  const { query, pageSize } = validateSearchInput({
    query: args.query,
    pageSize: args.pageSize,
  });

  const params: Record<string, string | number> = { query, pageSize };

  // Validate and add region if provided
  if (args.region !== undefined) {
    if (typeof args.region !== 'string') {
      throw new ValidationError('region must be a string');
    }
    const region = args.region.trim();
    if (region.length > 0 && region.length <= 100) {
      params.region = region;
    }
  }

  return fetchAPI<LOVSearchResponse>('/api/sv/hitta-lov/search', params);
}

/**
 * Search sustainability criteria for public procurement
 * Find environmental and social criteria for different product/service categories
 */
export async function searchCriteria(args: {
  query: string;
  pageSize?: number;
  type?: 'Kriterium' | 'Kriteriegrupp' | 'Produktgrupp';
}): Promise<CriteriaSearchResponse> {
  const { query, pageSize } = validateSearchInput({
    query: args.query,
    pageSize: args.pageSize,
  });

  const params: Record<string, string | number> = { query, pageSize };

  // Validate type if provided
  if (args.type !== undefined) {
    const validTypes = ['Kriterium', 'Kriteriegrupp', 'Produktgrupp'];
    if (!validTypes.includes(args.type)) {
      throw new ValidationError(`Invalid type: must be one of ${validTypes.join(', ')}`);
    }
    params['ModelName'] = args.type;
  }

  return fetchAPI<CriteriaSearchResponse>(
    '/api/sv/upphandlingsmyndigheten/criteriaservice/search',
    params
  );
}

/**
 * Get available criteria categories and filters
 * Lists all product/service categories with their criteria counts
 */
export async function getCriteriaCategories(): Promise<CriteriaFilterResponse> {
  return fetchAPI<CriteriaFilterResponse>(
    '/api/sv/upphandlingsmyndigheten/criteriaservice/filter'
  );
}

/**
 * TED Search result type
 */
export interface TEDSearchResult {
  query: string;
  scope: string;
  totalCount: number;
  returnedCount: number;
  notices: Array<{
    publicationNumber: string;
    publicationDate: string | null;
    title: string | null;
    buyerName: string | null;
    noticeType: string | null;
    contractNature: string | null;
    deadline: string | null;
    estimatedValue: number | null;
    tedUrl: string;
    xmlUrl: string | null;
  }>;
}

/**
 * Search TED (Tenders Electronic Daily) for Swedish procurement notices
 * Automatically filters to Swedish notices only (CY=SWE)
 */
export async function searchTED(args: TEDSearchParams): Promise<TEDSearchResult> {
  const { query: userQuery, limit, scope } = validateTEDInput(args);

  // Build query - always include Sweden filter
  let query = 'CY=SWE';
  if (userQuery) {
    // If user query contains '=' it's an expert query, otherwise use freetext FT=
    const formattedQuery = userQuery.includes('=') ? userQuery : `FT=${userQuery}`;
    query = `(${query}) AND (${formattedQuery})`;
  }

  // TED API fields - using valid v3 field names
  const fields = [
    'ND',  // Notice document number
    'publication-number',
    'publication-date',
    'notice-title',
    'buyer-name',
    'CY',  // Country
  ];

  const requestBody = { query, fields, limit, scope };

  const response = await fetchWithTimeout(`${TED_API_URL}/v3/notices/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': 'MCP-Server/1.1 (Swedish-Procurement)',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new APIError(
      response.status,
      response.statusText,
      `TED API request failed: ${response.status} - ${errorText.slice(0, 500)}`
    );
  }

  const data: TEDSearchResponse = await response.json();

  // Transform to cleaner format with safe property access
  const notices = (data.notices || []).map((notice) => {
    const pubNum = notice['publication-number'] || notice.ND || 'unknown';
    return {
      publicationNumber: pubNum,
      publicationDate: notice['publication-date']?.split('+')[0] ?? null,
      title: notice['notice-title']?.['swe']?.[0] ?? notice['notice-title']?.['eng']?.[0] ?? null,
      buyerName: notice['buyer-name']?.['swe']?.[0] ?? notice['buyer-name']?.['eng']?.[0] ?? null,
      noticeType: notice['notice-type']?.[0] ?? null,
      contractNature: notice['contract-nature']?.[0] ?? null,
      deadline: notice['deadline'] ?? null,
      estimatedValue: notice['estimated-value'] ?? null,
      tedUrl: `https://ted.europa.eu/sv/notice/${pubNum}`,
      xmlUrl: notice.links?.xml?.['MUL'] ?? null,
    };
  });

  return {
    query,
    scope,
    totalCount: data.totalNoticeCount || notices.length,
    returnedCount: notices.length,
    notices,
  };
}

/**
 * API Overview response type
 */
export interface APIOverviewResult {
  description: string;
  availableAPIs: Array<{
    name: string;
    description: string;
    endpoint: string;
  }>;
  exampleQueries: string[];
}

/**
 * Get overview statistics about the APIs
 */
export async function getAPIOverview(): Promise<APIOverviewResult> {
  return {
    description: 'Swedish Public Procurement MCP Server - combines Upphandlingsmyndigheten open data APIs with TED (EU Tenders) for comprehensive Swedish procurement information.',
    availableAPIs: [
      {
        name: 'Website Search',
        description: 'Search all content on upphandlingsmyndigheten.se including articles, guides, and news',
        endpoint: '/api/sv/upphandlingsmyndigheten/search',
      },
      {
        name: 'Question Portal',
        description: 'Search Q&A about public procurement answered by experts (Frågeportalen)',
        endpoint: '/api/sv/questionportal/autocomplete',
      },
      {
        name: 'LOV Search',
        description: 'Search Freedom of Choice systems (valfrihetssystem) announcements',
        endpoint: '/api/sv/hitta-lov/search',
      },
      {
        name: 'Criteria Search',
        description: 'Search sustainability criteria for public procurement',
        endpoint: '/api/sv/upphandlingsmyndigheten/criteriaservice/search',
      },
      {
        name: 'Criteria Categories',
        description: 'List all product/service categories with sustainability criteria',
        endpoint: '/api/sv/upphandlingsmyndigheten/criteriaservice/filter',
      },
      {
        name: 'TED Search (Swedish)',
        description: 'Search EU procurement notices for Sweden (TED - Tenders Electronic Daily)',
        endpoint: 'https://api.ted.europa.eu/v3/notices/search',
      },
    ],
    exampleQueries: [
      'Search for "direktupphandling" (direct procurement) in questions',
      'Find LOV announcements for "hemtjänst" (home care) in Stockholm',
      'Search sustainability criteria for "fordon" (vehicles)',
      'Get all criteria categories available',
      'Search TED for Swedish IT procurement notices',
      'Find active Swedish construction tenders in TED',
    ],
  };
}
