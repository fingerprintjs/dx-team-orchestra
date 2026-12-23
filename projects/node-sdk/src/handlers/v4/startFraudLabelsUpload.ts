import {
  FingerprintServerApiClient,
  LabelSubmissionUploadRequest,
  LabelSubmissionUploadDestination,
} from '@fingerprint/node-sdk'

import { Handler, MusicianResponse } from '../../types'
import { getV4Region, unwrapV4Error } from '../../utils'

type RequestBody = LabelSubmissionUploadRequest & {
  api_key?: string
  region?: string
}

export const startFraudLabelsUpload: Handler<{}, RequestBody> = async (req, res) => {
  const { api_key = '', region = '', file_name } = req.body

  let result: MusicianResponse<LabelSubmissionUploadDestination>
  try {
    const client = new FingerprintServerApiClient({
      apiKey: api_key,
      region: getV4Region(region),
    })

    const response = await client.startFraudLabelsUpload({ file_name })
    result = {
      code: 200,
      originalResponse: response,
      parsedResponse: response,
    }
  } catch (error) {
    result = await unwrapV4Error<LabelSubmissionUploadDestination>(error)
  }

  res.send(result)
}
