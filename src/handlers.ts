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
} from './types.js';

const BASE_URL = 'https://www.upphandlingsmyndigheten.se';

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
    description: 'Upphandlingsmyndigheten (Swedish National Agency for Public Procurement) provides open data APIs for public procurement information in Sweden.',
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
    ],
    exampleQueries: [
      'Search for "direktupphandling" (direct procurement) in questions',
      'Find LOV announcements for "hemtjänst" (home care) in Stockholm',
      'Search sustainability criteria for "fordon" (vehicles)',
      'Get all criteria categories available',
    ],
  };
}
