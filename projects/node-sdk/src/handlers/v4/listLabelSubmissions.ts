import {
  FingerprintServerApiClient,
  LabelSubmissionSearch,
  LabelSubmissionStatus,
  ListLabelSubmissionsFilter,
} from '@fingerprint/node-sdk'

import { Handler, MusicianResponse } from '../../types'
import { getV4Region, parseNumberFromString, unwrapV4Error } from '../../utils'

interface QueryParams {
  api_key?: string
  region?: string
  status?: LabelSubmissionStatus | LabelSubmissionStatus[]
  limit?: string
  pagination_key?: string
}

export const listLabelSubmissions: Handler<QueryParams> = async (req, res) => {
  const { api_key = '', region = '', status, limit, pagination_key } = req.query

  let result: MusicianResponse<LabelSubmissionSearch>
  try {
    const filter: NonNullable<ListLabelSubmissionsFilter> = {}
    if (status !== undefined) {
      filter.status = Array.isArray(status) ? status : [status]
    }
    if (limit !== undefined) {
      filter.limit = parseNumberFromString(limit, 'limit')
    }
    if (pagination_key !== undefined) {
      filter.pagination_key = pagination_key
    }

    const client = new FingerprintServerApiClient({
      apiKey: api_key,
      region: getV4Region(region),
    })

    const response = await client.listLabelSubmissions(filter)
    result = {
      code: 200,
      originalResponse: response,
      parsedResponse: response,
    }
  } catch (error) {
    result = await unwrapV4Error<LabelSubmissionSearch>(error)
  }

  res.send(result)
}
