import express from 'express'

import { deleteVisitorData as deleteVisitorDataV3 } from './handlers/v3/deleteVisitorData'
import { getEvent as getEventV3 } from './handlers/v3/getEvent'
import { getRelatedVisitors as getRelatedVisitorsV3 } from './handlers/v3/getRelatedVisitors'
import { getVisits as getVisitsV3 } from './handlers/v3/getVisits'
import { searchEvents as searchEventsV3 } from './handlers/v3/searchEvents'
import { unseal as unsealV3 } from './handlers/v3/unseal'
import { updateEvent as updateEventV3 } from './handlers/v3/updateEvent'
import { deleteVisitorData as deleteVisitorDataV4 } from './handlers/v4/deleteVisitorData'
import { getEvent as getEventV4 } from './handlers/v4/getEvent'
import { getLabelSubmission as getLabelSubmissionV4 } from './handlers/v4/getLabelSubmission'
import { listLabelSubmissions as listLabelSubmissionsV4 } from './handlers/v4/listLabelSubmissions'
import { searchEvents as searchEventsV4 } from './handlers/v4/searchEvents'
import { startFraudLabelsUpload as startFraudLabelsUploadV4 } from './handlers/v4/startFraudLabelsUpload'
import { submitBulkFraudLabels as submitBulkFraudLabelsV4 } from './handlers/v4/submitBulkFraudLabels'
import { submitEventFraudLabels as submitEventFraudLabelsV4 } from './handlers/v4/submitEventFraudLabels'
import { unseal as unsealV4 } from './handlers/v4/unseal'
import { updateEvent as updateEventV4 } from './handlers/v4/updateEvent'

const app = express()
app.disable('x-powered-by')

app.use(express.json())

const port = 3002

app.get('/getEvents', getEventV3)
app.get('/searchEvents', searchEventsV3)
app.get('/updateEvent', updateEventV3)
app.get('/getVisits', getVisitsV3)
app.get('/deleteVisitorData', deleteVisitorDataV3)
app.get('/getRelatedVisitors', getRelatedVisitorsV3)
app.post('/unseal', unsealV3)

app.get('/v4/getEvent', getEventV4)
app.get('/v4/searchEvents', searchEventsV4)
app.get('/v4/updateEvent', updateEventV4)
app.get('/v4/deleteVisitorData', deleteVisitorDataV4)
app.post('/v4/unseal', unsealV4)
app.post('/v4/submitEventFraudLabels', submitEventFraudLabelsV4)
app.post('/v4/submitBulkFraudLabels', submitBulkFraudLabelsV4)
app.post('/v4/startFraudLabelsUpload', startFraudLabelsUploadV4)
app.get('/v4/listLabelSubmissions', listLabelSubmissionsV4)
app.get('/v4/getLabelSubmission', getLabelSubmissionV4)

app.listen(port, () => {
  console.log(`[server]: Server is running at http://localhost:${port}`)
})
