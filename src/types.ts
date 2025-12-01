/**
 * Types for Upphandlingsmyndigheten MCP Server
 */

// Common search result structure
export interface SearchResult {
  documentId: string;
  url: string;
  heading: string;
  excerpt: string | null;
  modelType: string;
  breadcrumbs?: {
    breadcrumbs: Array<{
      url: string;
      text: string;
      isActive: boolean;
    }>;
  };
  categories?: string[];
  score?: number;
}

// Website search response
export interface WebsiteSearchResponse {
  query: string;
  fetch: number;
  offset: number;
  page: number;
  size: number;
  numberOfHits: number;
  filterGroups: any[];
  results: SearchResult[];
  sorting?: any;
}

// Question portal result
export interface QuestionResult {
  numberOfComments?: number;
  documentId: string;
  url: string;
  heading: string;
  excerpt: string;
  modelType: string;
  categories: string[];
}

// Question portal search response
export interface QuestionSearchResponse {
  query: string;
  fetch: number;
  offset: number;
  page: number;
  size: number;
  numberOfHits: number;
  filterGroups: any[];
  results: QuestionResult[];
  sorting?: any;
}

// LOV (Freedom of Choice) result
export interface LOVResult {
  url: string;
  heading: string;
  excerpt: string;
  businessAreas: string[];
  regionName: string;
  updated: string;
  modelType: string;
}

// LOV search response
export interface LOVSearchResponse {
  query: string;
  fetch: number;
  offset: number;
  numberOfHits: number;
  results: LOVResult[];
  aggregations: Array<{
    selectedBuckets: number;
    buckets: Array<{
      count: number;
      term: string;
      name: string;
    }>;
  }>;
}

// Criteria search result
export interface CriteriaResult {
  documentId: string;
  url: string;
  heading: string;
  excerpt: string;
  modelType: string;
  breadcrumbs?: {
    breadcrumbs: Array<{
      url: string;
      text: string;
      isActive: boolean;
    }>;
  };
  categories?: string[];
}

// Criteria search response
export interface CriteriaSearchResponse {
  query: string;
  fetch: number;
  offset: number;
  page: number;
  size: number;
  numberOfHits: number;
  filterGroups: Array<{
    groupName: string;
    selectedBuckets: number;
    aggregations: Array<{
      selectedBuckets: number;
      buckets: Array<{
        count: number;
        term: string;
      }>;
      type: string;
      aggregatorType: string;
      path: string;
      name: string;
    }>;
  }>;
  results: CriteriaResult[];
}

// Criteria filter category
export interface CriteriaCategory {
  heading: string;
  isOpen: boolean;
  items: Array<{
    text: string;
    url: string;
    count: number;
  }>;
}

// Criteria filter response
export interface CriteriaFilterResponse {
  id: string | null;
  openCategoryLabel: string;
  closeCategoryLabel: string;
  noItemsText: string;
  categories: CriteriaCategory[];
}

// ============================================================================
// TED (Tenders Electronic Daily) Types - Swedish procurement only
// ============================================================================

// TED notice from search results
export interface TEDNotice {
  ND: string;
  'publication-number': string;
  'publication-date'?: string;
  'notice-title'?: Record<string, string[]>;
  'buyer-name'?: Record<string, string[]>;
  'notice-type'?: string[];
  'contract-nature'?: string[];
  'procedure-type'?: string[];
  'estimated-value'?: number;
  'deadline'?: string;
  'place-of-performance'?: string[];
  CY?: string[];
  links?: {
    xml?: Record<string, string>;
    pdf?: Record<string, string>;
    html?: Record<string, string>;
  };
}

// TED search response
export interface TEDSearchResponse {
  notices: TEDNotice[];
  totalNoticeCount?: number;
  iterationNextToken?: string;
}

// TED search parameters
export interface TEDSearchParams {
  query?: string;
  limit?: number;
  page?: number;
  scope?: 'ACTIVE' | 'ARCHIVE' | 'ALL';
  sortField?: string;
  sortOrder?: 'ASC' | 'DESC';
}
