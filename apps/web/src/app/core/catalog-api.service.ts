import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type {
  CategoryDetailResponse,
  CategorySummary,
  Difficulty,
  PaginatedResponse,
  ProjectDetail,
  ProjectListItem,
  ProjectSort,
  ToolOption,
} from '@tinker-index/contracts';
import { Observable, catchError, throwError } from 'rxjs';

import { API_BASE_URL } from './api-config';

export interface ProjectSearchParams {
  q?: string;
  category?: string | null;
  difficulty?: Difficulty | null;
  minCostCents?: number | null;
  maxCostCents?: number | null;
  maxMinutes?: number | null;
  tools?: string[];
  sort?: ProjectSort;
  page?: number;
  pageSize?: number;
}

export class CatalogApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'CatalogApiError';
    this.status = status;
  }
}

@Injectable({ providedIn: 'root' })
export class CatalogApiService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL);

  listProjects(pageSize = 6): Observable<PaginatedResponse<ProjectListItem>> {
    return this.http
      .get<PaginatedResponse<ProjectListItem>>(`${this.apiBaseUrl}/projects`, {
        params: {
          page: '1',
          pageSize: String(pageSize),
          sort: 'publishedAt_desc',
        },
      })
      .pipe(catchError((error: unknown) => this.handleError(error)));
  }

  searchProjects(params: ProjectSearchParams): Observable<PaginatedResponse<ProjectListItem>> {
    let httpParams = new HttpParams()
      .set('page', String(params.page ?? 1))
      .set('pageSize', String(params.pageSize ?? 12))
      .set('sort', params.sort ?? 'publishedAt_desc');

    const keyword = params.q?.trim();
    if (keyword) {
      httpParams = httpParams.set('q', keyword);
    }
    if (params.category) {
      httpParams = httpParams.set('category', params.category);
    }
    if (params.difficulty) {
      httpParams = httpParams.set('difficulty', params.difficulty);
    }
    if (params.minCostCents !== null && params.minCostCents !== undefined) {
      httpParams = httpParams.set('minCostCents', String(params.minCostCents));
    }
    if (params.maxCostCents !== null && params.maxCostCents !== undefined) {
      httpParams = httpParams.set('maxCostCents', String(params.maxCostCents));
    }
    if (params.maxMinutes !== null && params.maxMinutes !== undefined) {
      httpParams = httpParams.set('maxMinutes', String(params.maxMinutes));
    }
    if (params.tools && params.tools.length > 0) {
      httpParams = httpParams.set('tools', params.tools.join(','));
    }

    return this.http
      .get<PaginatedResponse<ProjectListItem>>(`${this.apiBaseUrl}/search`, {
        params: httpParams,
      })
      .pipe(catchError((error: unknown) => this.handleError(error)));
  }

  getProjectBySlug(slug: string): Observable<ProjectDetail> {
    return this.http
      .get<ProjectDetail>(`${this.apiBaseUrl}/projects/${encodeURIComponent(slug)}`)
      .pipe(catchError((error: unknown) => this.handleError(error)));
  }

  listCategories(): Observable<CategorySummary[]> {
    return this.http
      .get<CategorySummary[]>(`${this.apiBaseUrl}/categories`)
      .pipe(catchError((error: unknown) => this.handleError(error)));
  }

  getCategoryBySlug(slug: string, page = 1, pageSize = 12): Observable<CategoryDetailResponse> {
    return this.http
      .get<CategoryDetailResponse>(`${this.apiBaseUrl}/categories/${encodeURIComponent(slug)}`, {
        params: {
          page: String(page),
          pageSize: String(pageSize),
        },
      })
      .pipe(catchError((error: unknown) => this.handleError(error)));
  }

  listTools(): Observable<ToolOption[]> {
    return this.http
      .get<ToolOption[]>(`${this.apiBaseUrl}/tools`)
      .pipe(catchError((error: unknown) => this.handleError(error)));
  }

  private handleError(error: unknown): Observable<never> {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) {
        return throwError(
          () => new CatalogApiError('Unable to reach the catalog API. Is the API running?', 0),
        );
      }
      if (error.status === 404) {
        return throwError(() => new CatalogApiError('Catalog record not found (404).', 404));
      }
      return throwError(
        () => new CatalogApiError(`Catalog request failed (${error.status}).`, error.status),
      );
    }

    return throwError(() =>
      error instanceof Error
        ? new CatalogApiError(error.message, 500)
        : new CatalogApiError('Unexpected catalog error.', 500),
    );
  }
}
