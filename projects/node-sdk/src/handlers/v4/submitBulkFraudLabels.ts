import {
  FingerprintServerApiClient,
  LabelSubmissionBulkRequest,
  LabelSubmissionBulkResult,
} from '@fingerprint/node-sdk'

import { Handler, MusicianResponse } from '../../types'
import { getV4Region, unwrapV4Error } from '../../utils'

type RequestBody = LabelSubmissionBulkRequest & {
  api_key?: string
  region?: string
}

export const submitBulkFraudLabels: Handler<{}, RequestBody> = async (req, res) => {
  const { api_key = '', region = '', events } = req.body

  let result: MusicianResponse<LabelSubmissionBulkResult>
  try {
    const client = new FingerprintServerApiClient({
      apiKey: api_key,
      region: getV4Region(region),
    })

    const response = await client.submitBulkFraudLabels({ events })
    result = {
      code: 202,
      originalResponse: response,
      parsedResponse: response,
    }
  } catch (error) {
    result = await unwrapV4Error<LabelSubmissionBulkResult>(error)
  }

  res.send(result)
}
