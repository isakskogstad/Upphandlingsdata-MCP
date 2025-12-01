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

const BASE_URL = 'https://www.upphandlingsmyndigheten.se';
const TED_API_URL = 'https://api.ted.europa.eu';

const DEFAULT_HEADERS = {
  'Accept': 'application/json',
  'User-Agent': 'MCP-Server/1.0 (Upphandlingsmyndigheten)',
};

/**
 * Generic API fetch function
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

  const response = await fetch(url.toString(), {
    method: 'GET',
    headers: DEFAULT_HEADERS,
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Search the entire Upphandlingsmyndigheten website
 * Searches articles, guides, news, and all content
 */
export async function searchWebsite(args: {
  query: string;
  pageSize?: number;
  page?: number;
}): Promise<WebsiteSearchResponse> {
  const result = await fetchAPI<WebsiteSearchResponse>('/api/sv/upphandlingsmyndigheten/search', {
    query: args.query,
    pageSize: args.pageSize || 20,
    page: args.page || 1,
  });

  return result;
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
  const result = await fetchAPI<QuestionSearchResponse>('/api/sv/questionportal/autocomplete', {
    query: args.query,
    pageSize: args.pageSize || 20,
    page: args.page || 1,
  });

  return result;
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
  const params: Record<string, string | number> = {
    query: args.query,
    pageSize: args.pageSize || 20,
  };

  if (args.region) {
    params.region = args.region;
  }

  const result = await fetchAPI<LOVSearchResponse>('/api/sv/hitta-lov/search', params);

  return result;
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
  const params: Record<string, string | number> = {
    query: args.query,
    pageSize: args.pageSize || 20,
  };

  if (args.type) {
    params['ModelName'] = args.type;
  }

  const result = await fetchAPI<CriteriaSearchResponse>(
    '/api/sv/upphandlingsmyndigheten/criteriaservice/search',
    params
  );

  return result;
}

/**
 * Get available criteria categories and filters
 * Lists all product/service categories with their criteria counts
 */
export async function getCriteriaCategories(): Promise<CriteriaFilterResponse> {
  const result = await fetchAPI<CriteriaFilterResponse>(
    '/api/sv/upphandlingsmyndigheten/criteriaservice/filter'
  );

  return result;
}

/**
 * Search TED (Tenders Electronic Daily) for Swedish procurement notices
 * Automatically filters to Swedish notices only (CY=SWE)
 */
export async function searchTED(args: TEDSearchParams): Promise<{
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
}> {
  // Build query - always include Sweden filter
  let query = 'CY=SWE';
  if (args.query) {
    // If user query contains '=' it's an expert query, otherwise use freetext FT=
    const userQuery = args.query.includes('=') ? args.query : `FT=${args.query}`;
    query = `(${query}) AND (${userQuery})`;
  }

  const scope = args.scope || 'ACTIVE';
  const limit = Math.min(args.limit || 20, 100);

  // TED API fields - using valid v3 field names
  const fields = [
    'ND',  // Notice document number
    'publication-number',
    'publication-date',
    'notice-title',
    'buyer-name',
    'CY',  // Country
  ];

  const requestBody = {
    query,
    fields,
    limit,
    scope,
  };

  const response = await fetch(`${TED_API_URL}/v3/notices/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': 'MCP-Server/1.0 (Swedish-Procurement)',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`TED API request failed: ${response.status} - ${errorText}`);
  }

  const data: TEDSearchResponse = await response.json();

  // Transform to cleaner format
  const notices = (data.notices || []).map((notice) => {
    const pubNum = notice['publication-number'] || notice.ND;
    return {
      publicationNumber: pubNum,
      publicationDate: notice['publication-date']?.split('+')[0] || null,
      title: notice['notice-title']?.['swe']?.[0] || notice['notice-title']?.['eng']?.[0] || null,
      buyerName: notice['buyer-name']?.['swe']?.[0] || notice['buyer-name']?.['eng']?.[0] || null,
      noticeType: notice['notice-type']?.[0] || null,
      contractNature: notice['contract-nature']?.[0] || null,
      deadline: notice['deadline'] || null,
      estimatedValue: notice['estimated-value'] || null,
      tedUrl: `https://ted.europa.eu/sv/notice/${pubNum}`,
      xmlUrl: notice.links?.xml?.['MUL'] || null,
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
 * Get overview statistics about the APIs
 */
export async function getAPIOverview(): Promise<{
  description: string;
  availableAPIs: Array<{
    name: string;
    description: string;
    endpoint: string;
  }>;
  exampleQueries: string[];
}> {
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
