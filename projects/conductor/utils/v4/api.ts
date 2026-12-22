import { APIRequestContext } from '@playwright/test'
import testData from '../testData'
import { jsonRequest, JsonResponse } from '../http'
import { MusicianResponse } from '../musician'
import {
  Event,
  EventUpdate,
  LabelSubmission,
  LabelSubmissionBulkRequest,
  LabelSubmissionBulkResult,
  LabelSubmissionEventRequest,
  LabelSubmissionEventResult,
  LabelSubmissionSearch,
  LabelSubmissionUploadDestination,
  LabelSubmissionUploadRequest,
  ListLabelSubmissionsFilter,
  SearchEventsFilter,
  SearchEventsResponse,
} from '@fingerprint/node-sdk'

export type UpdateEventParams = EventUpdate & {
  api_key?: string
  region?: string

  event_id: string
}

export type UnsealParams = {
  sealedData: string
  keys: { key: string; algorithm: string }[]
}

export type DeleteVisitorParams = {
  api_key?: string
  region?: string
  visitor_id?: string
}

export type SearchEventsParams = SearchEventsFilter & {
  api_key?: string
  region?: string
  start_date_time?: string
  end_date_time?: string
}

export type GetEventsParams = { api_key: string; region: string; event_id: string }

type AuthParams = {
  api_key?: string
  region?: string
}

export type SubmitEventFraudLabelsParams = AuthParams & LabelSubmissionEventRequest

export type SubmitBulkFraudLabelsParams = AuthParams & LabelSubmissionBulkRequest

export type StartFraudLabelsUploadParams = AuthParams & LabelSubmissionUploadRequest

export type ListLabelSubmissionsParams = AuthParams & NonNullable<ListLabelSubmissionsFilter>

export type GetLabelSubmissionParams = AuthParams & { source_id: string }

export type ExtractFingerprintV4ApiReturnType<Method extends keyof FingerprintV4Api> =
  FingerprintV4Api[Method] extends (...args: any[]) => Promise<JsonResponse<infer Data>> ? Data : never

export interface FingerprintV4Api {
  getEvent(params: GetEventsParams): Promise<JsonResponse<Event>>

  updateEvent(params: UpdateEventParams): Promise<JsonResponse<unknown>>

  searchEvents(params: SearchEventsParams): Promise<JsonResponse<SearchEventsResponse>>

  deleteVisitor(params: DeleteVisitorParams): Promise<JsonResponse<unknown>>

  submitEventFraudLabels(params: SubmitEventFraudLabelsParams): Promise<JsonResponse<LabelSubmissionEventResult>>

  submitBulkFraudLabels(params: SubmitBulkFraudLabelsParams): Promise<JsonResponse<LabelSubmissionBulkResult>>

  startFraudLabelsUpload(params: StartFraudLabelsUploadParams): Promise<JsonResponse<LabelSubmissionUploadDestination>>

  listLabelSubmissions(params: ListLabelSubmissionsParams): Promise<JsonResponse<LabelSubmissionSearch>>

  getLabelSubmission(params: GetLabelSubmissionParams): Promise<JsonResponse<LabelSubmission>>
}

export class SdkFingerprintV4Api implements FingerprintV4Api {
  constructor(private request: APIRequestContext) {}

  async getEvent(params: GetEventsParams): Promise<JsonResponse<Event>> {
    return this.doRequest<Event>('/v4/getEvent', params)
  }

  async deleteVisitor(params: DeleteVisitorParams): Promise<JsonResponse<unknown>> {
    return this.doRequest<unknown>('/v4/deleteVisitorData', params)
  }

  async searchEvents(params: SearchEventsParams): Promise<JsonResponse<SearchEventsResponse>> {
    return this.doRequest('/v4/searchEvents', params)
  }

  async updateEvent({ tags, ...params }: UpdateEventParams): Promise<JsonResponse<void>> {
    const requestParams = {
      ...params,
    } as Omit<UpdateEventParams, 'tags'> & { tags?: string }

    if (tags) {
      requestParams.tags = JSON.stringify(tags)
    }

    return this.doRequest<void>('/v4/updateEvent', requestParams)
  }

  async unseal(params: UnsealParams) {
    return this.doRequest<Event>('/v4/unseal', params, 'post')
  }

  async submitEventFraudLabels(
    params: SubmitEventFraudLabelsParams
  ): Promise<JsonResponse<LabelSubmissionEventResult>> {
    return this.doRequest('/v4/submitEventFraudLabels', params, 'post')
  }

  async submitBulkFraudLabels(params: SubmitBulkFraudLabelsParams): Promise<JsonResponse<LabelSubmissionBulkResult>> {
    return this.doRequest('/v4/submitBulkFraudLabels', params, 'post')
  }

  async startFraudLabelsUpload(
    params: StartFraudLabelsUploadParams
  ): Promise<JsonResponse<LabelSubmissionUploadDestination>> {
    return this.doRequest('/v4/startFraudLabelsUpload', params, 'post')
  }

  async listLabelSubmissions(params: ListLabelSubmissionsParams): Promise<JsonResponse<LabelSubmissionSearch>> {
    return this.doRequest('/v4/listLabelSubmissions', params)
  }

  async getLabelSubmission(params: GetLabelSubmissionParams): Promise<JsonResponse<LabelSubmission>> {
    return this.doRequest('/v4/getLabelSubmission', params)
  }

  private async doRequest<T>(path: string, params: any, method: 'post' | 'get' = 'get'): Promise<JsonResponse<T>> {
    const url = `${testData.config.baseURL}${path}`
    const resp = await jsonRequest<MusicianResponse>({
      request: this.request,
      url,
      params,
      method,
    })

    Object.assign(resp.response, {
      status: () => resp.data.code,
    })

    return {
      ...resp,
      data: resp.data.parsedResponse as T,
    }
  }
}

export class RealFingerprintV4Api implements FingerprintV4Api {
  constructor(private request: APIRequestContext) {}

  private get baseURL() {
    return `${testData.config.apiUrl}/v4`
  }

  async updateEvent({ event_id, api_key, region, ...data }: UpdateEventParams): Promise<JsonResponse<void>> {
    return await jsonRequest<void>({
      request: this.request,
      url: `${this.baseURL}/events/${event_id}`,
      params: data,
      method: 'patch',
      headers: {
        Authorization: `Bearer ${api_key}`,
        'content-type': 'application/json',
      },
    })
  }

  async searchEvents({ api_key, region, ...params }: SearchEventsParams): Promise<JsonResponse<SearchEventsResponse>> {
    return await jsonRequest<SearchEventsResponse>({
      request: this.request,
      url: `${this.baseURL}/events`,
      params,
      headers: {
        Authorization: `Bearer ${api_key}`,
        'content-type': 'application/json',
      },
    })
  }

  async deleteVisitor({ api_key, region, ...params }: DeleteVisitorParams): Promise<JsonResponse<unknown>> {
    return await jsonRequest<void>({
      request: this.request,
      method: 'delete',
      url: `${this.baseURL}/visitors/${params.visitor_id}`,
      headers: {
        Authorization: `Bearer ${api_key}`,
        'content-type': 'application/json',
      },
    })
  }

  async getEvent(params: GetEventsParams) {
    return await jsonRequest({
      request: this.request,
      url: `${this.baseURL}/events/${params.event_id}`,
      headers: {
        Authorization: `Bearer ${params.api_key}`,
        'content-type': 'application/json',
      },
    })
  }

  async submitEventFraudLabels({
    api_key,
    region,
    ...params
  }: SubmitEventFraudLabelsParams): Promise<JsonResponse<LabelSubmissionEventResult>> {
    return await jsonRequest<LabelSubmissionEventResult>({
      request: this.request,
      url: `${this.baseURL}/labels`,
      params,
      method: 'post',
      headers: {
        Authorization: `Bearer ${api_key}`,
        'content-type': 'application/json',
      },
    })
  }

  async submitBulkFraudLabels({
    api_key,
    region,
    ...params
  }: SubmitBulkFraudLabelsParams): Promise<JsonResponse<LabelSubmissionBulkResult>> {
    return await jsonRequest<LabelSubmissionBulkResult>({
      request: this.request,
      url: `${this.baseURL}/labels/bulk`,
      params,
      method: 'post',
      headers: {
        Authorization: `Bearer ${api_key}`,
        'content-type': 'application/json',
      },
    })
  }

  async startFraudLabelsUpload({
    api_key,
    region,
    ...params
  }: StartFraudLabelsUploadParams): Promise<JsonResponse<LabelSubmissionUploadDestination>> {
    return await jsonRequest<LabelSubmissionUploadDestination>({
      request: this.request,
      url: `${this.baseURL}/labels/upload`,
      params,
      method: 'post',
      headers: {
        Authorization: `Bearer ${api_key}`,
        'content-type': 'application/json',
      },
    })
  }

  async listLabelSubmissions({
    api_key,
    region,
    ...params
  }: ListLabelSubmissionsParams): Promise<JsonResponse<LabelSubmissionSearch>> {
    return await jsonRequest<LabelSubmissionSearch>({
      request: this.request,
      url: `${this.baseURL}/label-submissions`,
      params,
      headers: {
        Authorization: `Bearer ${api_key}`,
        'content-type': 'application/json',
      },
    })
  }

  async getLabelSubmission({ api_key, source_id }: GetLabelSubmissionParams): Promise<JsonResponse<LabelSubmission>> {
    return await jsonRequest<LabelSubmission>({
      request: this.request,
      url: `${this.baseURL}/label-submissions/${source_id}`,
      headers: {
        Authorization: `Bearer ${api_key}`,
        'content-type': 'application/json',
      },
    })
  }
}
