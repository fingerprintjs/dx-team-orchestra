import { expect } from '@playwright/test'
import { LabelSubmissionLabel } from '@fingerprint/node-sdk'
import { testData } from '../../utils/testData'
import { test } from '../../utils/v4/playwright'
import { FingerprintV4Api } from '../../utils/v4/api'
import { JsonResponse } from '../../utils/http'
import { withRetry } from '../../utils/retry'

const { privateKey, region } = testData.credentials.maxFeaturesUS
const auth = { api_key: privateKey, region }

const DAY_MS = 24 * 60 * 60 * 1000

// Poll for up to 5 minutes: very recent events can't be labeled for a few minutes,
// and bulk submissions are processed asynchronously.
const FIVE_MINUTES = { retries: 31, waitMs: 10_000 }

const nonFraud = (state: boolean): LabelSubmissionLabel[] => [{ label: 'non_fraud', state }]

// IDs of events that don't exist. The API rejects the first suffix as invalid when labels are submitted. It accepts
// the second one, and a bulk submission reports the event as unknown once processed. The timestamps are recent, so
// the IDs aren't rejected for their age.
const invalidEventId = (daysAgo = 1) => `${Date.now() - daysAgo * DAY_MS}.AbCdEf`
const unknownEventId = () => `${Date.now() - DAY_MS}.GhIjKl`

const waitForCompletedSubmission = (api: FingerprintV4Api, source_id: string) =>
  withRetry(async () => {
    const { response, data } = await api.getLabelSubmission({ ...auth, source_id })

    expect(response.status(), JSON.stringify(data)).toBe(200)
    expect(data.status).toBe('completed')
    return data
  }, FIVE_MINUTES)

test.describe('Labels Suite', () => {
  test('labels an event and tracks its submissions', async ({ identify, sdkApi, assert }) => {
    test.setTimeout(15 * 60 * 1000)

    const { event_id } = await identify({
      auth: testData.credentials.maxFeaturesUS,
    })
    const fileName = `orchestra-${Date.now()}-${Math.random().toString(36).substring(2, 10)}.csv`

    let bulkSourceId: string
    let uploadSourceId: string

    await test.step('label an event', async () => {
      await withRetry(async () => {
        const { response, data } = await sdkApi.submitEventFraudLabels({
          ...auth,
          event_id,
          labels: nonFraud(true),
        })

        expect(response.status(), JSON.stringify(data)).toBe(200)
        expect(data).toMatchObject({ event_id, source_type: 'server_api', status: 'applied' })
      }, FIVE_MINUTES)
    })

    await test.step('submit the same label in bulk', async () => {
      const { response, data } = await sdkApi.submitBulkFraudLabels({
        ...auth,
        events: [{ event_id, labels: nonFraud(true) }],
      })

      expect(response.status(), JSON.stringify(data)).toBe(202)
      expect(data).toMatchObject({
        source_id: expect.stringMatching(/.+/),
        source_type: 'server_api',
        status: 'queued',
      })
      bulkSourceId = data.source_id

      const submission = await waitForCompletedSubmission(sdkApi, bulkSourceId)

      expect(submission, JSON.stringify(submission)).toMatchObject({
        source_id: bulkSourceId,
        source_type: 'server_api',
        total_applied: 0,
        total_unchanged: 1,
        total_rejected: 0,
      })
    })

    await test.step('match the completed submission with the API', async () => {
      await assert.thatResponsesMatch('getLabelSubmission', { ...auth, source_id: bulkSourceId })
    })

    await test.step('start an upload', async () => {
      const { response, data } = await sdkApi.startFraudLabelsUpload({ ...auth, file_name: fileName })

      expect(response.status(), JSON.stringify(data)).toBe(200)
      expect(data).toMatchObject({
        source_id: expect.stringMatching(/.+/),
        source_type: 'api_csv',
      })
      expect(new URL(data.upload_url).protocol).toBe('https:')
      expect(Object.keys(data.upload_headers)).not.toHaveLength(0)
      uploadSourceId = data.source_id
    })

    await test.step('look up the upload', async () => {
      const { response, data } = await sdkApi.getLabelSubmission({ ...auth, source_id: uploadSourceId })

      expect(response.status(), JSON.stringify(data)).toBe(200)
      expect(data).toMatchObject({
        source_id: uploadSourceId,
        source_type: 'api_csv',
        source_context: fileName,
        status: 'queued',
      })
    })

    await test.step('list submissions', async () => {
      const { response, data } = await sdkApi.listLabelSubmissions({ ...auth, limit: 2 })
      expect(response.status(), JSON.stringify(data)).toBe(200)
      expect(data.submissions).toHaveLength(2)

      const { data: allData } = await sdkApi.listLabelSubmissions({ ...auth, limit: 100 })
      expect(allData.submissions.map(({ source_id }) => source_id)).toEqual(
        expect.arrayContaining([bulkSourceId, uploadSourceId])
      )
    })

    await test.step('filter submissions by one status', async () => {
      const { response, data } = await sdkApi.listLabelSubmissions({ ...auth, status: ['completed'], limit: 100 })
      expect(response.status(), JSON.stringify(data)).toBe(200)

      expect(new Set(data.submissions.map(({ status }) => status))).toEqual(new Set(['completed']))
      expect(data.submissions.map(({ source_id }) => source_id)).toContain(bulkSourceId)
    })

    await test.step('filter submissions by two statuses', async () => {
      const { response, data } = await sdkApi.listLabelSubmissions({
        ...auth,
        status: ['completed', 'queued'],
        limit: 100,
      })
      expect(response.status(), JSON.stringify(data)).toBe(200)

      expect(data.submissions.map(({ source_id }) => source_id)).toEqual(
        expect.arrayContaining([bulkSourceId, uploadSourceId])
      )
      // An SDK that drops the filter gets submissions with other statuses too
      const statuses = data.submissions.map(({ status }) => status)
      expect(statuses.filter((status) => !['completed', 'queued'].includes(status))).toEqual([])
    })

    await test.step('paginate submissions', async () => {
      const { data: firstPage } = await sdkApi.listLabelSubmissions({ ...auth, limit: 1 })
      expect(firstPage.submissions).toHaveLength(1)
      expect(firstPage.pagination_key).toBeTruthy()

      const { data: secondPage } = await sdkApi.listLabelSubmissions({
        ...auth,
        limit: 1,
        pagination_key: firstPage.pagination_key,
      })
      expect(secondPage.submissions).toHaveLength(1)
      expect(secondPage.submissions[0].source_id).not.toBe(firstPage.submissions[0].source_id)
    })

    await test.step('remove the label', async () => {
      const { response, data } = await sdkApi.submitEventFraudLabels({
        ...auth,
        event_id,
        labels: nonFraud(false),
      })

      expect(response.status(), JSON.stringify(data)).toBe(200)
      expect(data).toMatchObject({ event_id, status: 'applied' })
    })
  })

  test('bulk with an unknown event_id - accepted, then rejected during processing', async ({ sdkApi, assert }) => {
    test.setTimeout(6 * 60 * 1000)

    const event_id = unknownEventId()
    const { response, data } = await sdkApi.submitBulkFraudLabels({
      ...auth,
      events: [{ event_id, labels: nonFraud(true) }],
    })
    expect(response.status(), JSON.stringify(data)).toBe(202)
    expect(data.status).toBe('queued')

    const submission = await waitForCompletedSubmission(sdkApi, data.source_id)
    expect(submission, JSON.stringify(submission)).toMatchObject({
      source_id: data.source_id,
      source_type: 'server_api',
      total_applied: 0,
      total_unchanged: 0,
      total_rejected: 1,
      errors: {
        [event_id]: [{ code: 'unknown_event_id', message: expect.stringMatching(/.+/) }],
      },
    })

    await assert.thatResponsesMatch('getLabelSubmission', { ...auth, source_id: data.source_id })
  })

  test.describe('422 errors', () => {
    const rejectedResponse = (eventIds: string[], code: unknown = expect.stringMatching(/.+/)) => ({
      error: expect.objectContaining({ code: 'label_submission_rejected' }),
      source_id: expect.stringMatching(/.+/),
      label_submission_errors: Object.fromEntries(
        eventIds.map((eventId) => [eventId, [expect.objectContaining({ code, message: expect.stringMatching(/.+/) })]])
      ),
    })

    test('invalid event_id - label submission rejected', async ({ assert }) => {
      const eventId = invalidEventId()

      await assert.thatResponseMatch({
        expectedStatusCode: 422,
        expectedResponse: rejectedResponse([eventId]),
        strict: false,
        callback: (api) => api.submitEventFraudLabels({ ...auth, event_id: eventId, labels: nonFraud(true) }),
      })
    })

    test('bulk with only invalid event_ids - label submission rejected', async ({ assert }) => {
      const eventIds = [invalidEventId(1), invalidEventId(2)]

      await assert.thatResponseMatch({
        expectedStatusCode: 422,
        expectedResponse: rejectedResponse(eventIds, 'invalid_event_id'),
        strict: false,
        callback: (api) =>
          api.submitBulkFraudLabels({
            ...auth,
            events: eventIds.map((event_id) => ({ event_id, labels: nonFraud(true) })),
          }),
      })
    })
  })

  test('unknown source_id - label submission not found', async ({ assert }) => {
    await assert.thatResponseMatch({
      expectedStatusCode: 404,
      expectedResponse: {
        error: {
          code: 'label_submission_not_found',
          message: 'label submission not found',
        },
      },
      callback: (api) => api.getLabelSubmission({ ...auth, source_id: '1662542583652.pLBzes' }),
    })
  })

  test.describe('400 errors', () => {
    test('limit above the maximum - invalid limit', async ({ assert }) => {
      await assert.thatResponseMatch({
        expectedStatusCode: 400,
        expectedResponse: {
          error: {
            code: 'request_cannot_be_parsed',
            message: 'invalid limit',
          },
        },
        callback: (api) => api.listLabelSubmissions({ ...auth, limit: 101 }),
      })
    })

    test('invalid file_name - request cannot be parsed', async ({ assert }) => {
      await assert.thatResponseMatch({
        expectedStatusCode: 400,
        // Some SDKs validate the name themselves, so the message differs between SDKs
        expectedResponse: { error: expect.objectContaining({ code: 'request_cannot_be_parsed' }) },
        strict: false,
        callback: (api) => api.startFraudLabelsUpload({ ...auth, file_name: 'invalid name.txt' }),
      })
    })
  })

  test.describe('403 errors', () => {
    type AuthParams = { api_key?: string; region?: string }
    const calls: Record<string, (api: FingerprintV4Api, params: AuthParams) => Promise<JsonResponse<unknown>>> = {
      submitEventFraudLabels: (api, params) =>
        api.submitEventFraudLabels({ ...params, event_id: invalidEventId(), labels: nonFraud(true) }),
      submitBulkFraudLabels: (api, params) =>
        api.submitBulkFraudLabels({
          ...params,
          events: [{ event_id: invalidEventId(), labels: nonFraud(true) }],
        }),
      startFraudLabelsUpload: (api, params) => api.startFraudLabelsUpload({ ...params, file_name: 'orchestra.csv' }),
      listLabelSubmissions: (api, params) => api.listLabelSubmissions(params),
      getLabelSubmission: (api, params) => api.getLabelSubmission({ ...params, source_id: '1662542583652.pLBzes' }),
    }

    for (const [method, call] of Object.entries(calls)) {
      test(`${method} without an API key - secret API key required`, async ({ assert }) => {
        await assert.thatResponseMatch({
          expectedStatusCode: 403,
          expectedResponse: {
            error: {
              code: 'secret_api_key_required',
              message: 'secret API key in header is missing or empty',
            },
          },
          callback: (api) => call(api, { region }),
        })
      })

      test(`${method} with an unknown API key - secret API key not found`, async ({ assert }) => {
        await assert.thatResponseMatch({
          expectedStatusCode: 403,
          expectedResponse: {
            error: {
              code: 'secret_api_key_not_found',
              message: 'no fingerprint workspace found for specified secret API key',
            },
          },
          callback: (api) =>
            call(api, {
              api_key: testData.credentials.invalid.privateKey,
              region: testData.credentials.invalid.region,
            }),
        })
      })
    }
  })
})
