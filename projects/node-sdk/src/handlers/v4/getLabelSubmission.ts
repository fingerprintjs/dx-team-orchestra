import { FingerprintServerApiClient, LabelSubmission } from '@fingerprint/node-sdk'

import { Handler, MusicianResponse } from '../../types'
import { getV4Region, unwrapV4Error } from '../../utils'

interface QueryParams {
  api_key?: string
  region?: string
  source_id?: string
}

export const getLabelSubmission: Handler<QueryParams> = async (req, res) => {
  const { api_key = '', region = '', source_id = '' } = req.query

  let result: MusicianResponse<LabelSubmission>
  try {
    const client = new FingerprintServerApiClient({
      apiKey: api_key,
      region: getV4Region(region),
    })

    const response = await client.getLabelSubmission(source_id)
    result = {
      code: 200,
      originalResponse: response,
      parsedResponse: response,
    }
  } catch (error) {
    result = await unwrapV4Error<LabelSubmission>(error)
  }

  res.send(result)
}
