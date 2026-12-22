import {
  FingerprintServerApiClient,
  LabelSubmissionEventRequest,
  LabelSubmissionEventResult,
} from '@fingerprint/node-sdk'

import { Handler, MusicianResponse } from '../../types'
import { getV4Region, unwrapV4Error } from '../../utils'

type RequestBody = LabelSubmissionEventRequest & {
  api_key?: string
  region?: string
}

export const submitEventFraudLabels: Handler<{}, RequestBody> = async (req, res) => {
  const { api_key = '', region = '', event_id, labels } = req.body

  let result: MusicianResponse<LabelSubmissionEventResult>
  try {
    const client = new FingerprintServerApiClient({
      apiKey: api_key,
      region: getV4Region(region),
    })

    const response = await client.submitEventFraudLabels({ event_id, labels })
    result = {
      code: 200,
      originalResponse: response,
      parsedResponse: response,
    }
  } catch (error) {
    result = await unwrapV4Error<LabelSubmissionEventResult>(error)
  }

  res.send(result)
}
