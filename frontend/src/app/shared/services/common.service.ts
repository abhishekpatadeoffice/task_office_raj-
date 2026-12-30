import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class CommonService {
  baseUrl = environment._url;

  constructor(private http: HttpClient) {}

  // GET API
  getData(endpoint: string, idOrParams?: any, paramsObj?: any) {
    let url = `${this.baseUrl}/${endpoint}`;
    let params = paramsObj;

    // If the 2nd argument is an object (and not null/undefined), treat it as params
    if (idOrParams && typeof idOrParams === 'object') {
      params = idOrParams;
    }
    // Otherwise, if it's a string or number, treat it as an ID path parameter
    else if (
      idOrParams !== undefined &&
      idOrParams !== null &&
      idOrParams !== ''
    ) {
      url = `${url}/${idOrParams}`;
    }

    return this.http.get(url, { params });
  }

  // GET API specifically for Blob / File downloads (PDFs, Images, Excel, etc.)
  getBlobData(endpoint: string, id?: string | number, params?: any) {
    let url = `${this.baseUrl}/${endpoint}`;

    if (id !== undefined && id !== null && id !== '') {
      url = `${url}/${id}`;
    }

    return this.http.get(url, {
      params,
      responseType: 'blob',
    });
  }

  // GET API with params in URL
  postDataWithParam(endpoint: string, id: string, data: any = {}) {
    return this.http.post(`${this.baseUrl}/${endpoint}/${id}`, data);
  }

  postDataWithParams(endpoint: string, params: any, data: any = {}) {
    return this.http.post(`${this.baseUrl}/${endpoint}`, data, { params });
  }

  // POST API
  postData(endpoint: string, data: any, options?: any) {
    return this.http.post(`${this.baseUrl}/${endpoint}`, data, options);
  }

  // PUT API
  updateData(endpoint: string, data: any) {
    return this.http.put(`${this.baseUrl}/${endpoint}`, data);
  }

  putDataWithParam(endpoint: string, id: string, data: any) {
    return this.http.put(`${this.baseUrl}/${endpoint}/${id}`, data);
  }

  patchData(endpoint: string, data: any) {
    return this.http.patch(`${this.baseUrl}/${endpoint}`, data);
  }

  // DELETE API
  deleteData(endpoint: string) {
    return this.http.delete(`${this.baseUrl}/${endpoint}`);
  }

  // ================================================================
  // Application Usage Dashboard (Admin role only) — see
  // features/application-usage/application-usage.component.ts.
  // Thin named wrappers around postData() so the component never talks
  // to HttpClient directly, matching this service's existing pattern.
  // ================================================================
  getAppUsageDashboard(payload: any) {
    return this.postData('api/dashboard/getAppUsageDashboard', payload);
  }

  getActiveSessions(payload: any) {
    return this.postData('api/dashboard/getActiveSessions', payload);
  }

  getUserUsageDetail(payload: any) {
    return this.postData('api/dashboard/getUserUsageDetail', payload);
  }
}
