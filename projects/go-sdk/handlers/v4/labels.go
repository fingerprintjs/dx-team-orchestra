package handlersv4

import (
	"encoding/json"
	"go-sdk/fingerprintv4"
	"go-sdk/response"
	"net/http"
	"strconv"

	"github.com/fingerprintjs/go-sdk/v8"
)

// The request bodies are decoded into the types below rather than the SDK models. The SDK models keep
// unknown fields in AdditionalProperties and send them to the API, which would include `api_key`.

type labelsAuth struct {
	ApiKey string `json:"api_key"`
	Region string `json:"region"`
}

type labelBody struct {
	Label string `json:"label"`
	State bool   `json:"state"`
}

type eventLabelsBody struct {
	EventID string      `json:"event_id"`
	Labels  []labelBody `json:"labels"`
}

type submitEventFraudLabelsBody struct {
	labelsAuth
	eventLabelsBody
}

type submitBulkFraudLabelsBody struct {
	labelsAuth
	Events []eventLabelsBody `json:"events"`
}

type startFraudLabelsUploadBody struct {
	labelsAuth
	FileName string `json:"file_name"`
}

func toSDKLabels(labels []labelBody) []fingerprint.LabelSubmissionLabel {
	result := make([]fingerprint.LabelSubmissionLabel, len(labels))
	for i, label := range labels {
		result[i] = fingerprint.LabelSubmissionLabel{Label: label.Label, State: label.State}
	}
	return result
}

func SubmitEventFraudLabels(w http.ResponseWriter, r *http.Request) {
	var body submitEventFraudLabelsBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	client := fingerprintv4.Init(body.ApiKey, body.Region)
	writeLabelsResponse(w, fingerprintv4.ProcessResponse(client.SubmitEventFraudLabels(r.Context(), fingerprint.LabelSubmissionEventRequest{
		EventID: body.EventID,
		Labels:  toSDKLabels(body.Labels),
	})))
}

func SubmitBulkFraudLabels(w http.ResponseWriter, r *http.Request) {
	var body submitBulkFraudLabelsBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	events := make([]fingerprint.LabelSubmissionBulkEvent, len(body.Events))
	for i, event := range body.Events {
		events[i] = fingerprint.LabelSubmissionBulkEvent{EventID: event.EventID, Labels: toSDKLabels(event.Labels)}
	}

	client := fingerprintv4.Init(body.ApiKey, body.Region)
	writeLabelsResponse(w, fingerprintv4.ProcessResponse(client.SubmitBulkFraudLabels(r.Context(), fingerprint.LabelSubmissionBulkRequest{
		Events: events,
	})))
}

func StartFraudLabelsUpload(w http.ResponseWriter, r *http.Request) {
	var body startFraudLabelsUploadBody
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	client := fingerprintv4.Init(body.ApiKey, body.Region)
	writeLabelsResponse(w, fingerprintv4.ProcessResponse(client.StartFraudLabelsUpload(r.Context(), fingerprint.LabelSubmissionUploadRequest{
		FileName: body.FileName,
	})))
}

func ListLabelSubmissions(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()

	listReq := fingerprint.NewListLabelSubmissionsRequest()
	if status := query["status"]; len(status) > 0 {
		listReq = listReq.Status(convertStrSlice[fingerprint.LabelSubmissionStatus](status))
	}
	if query.Has("limit") {
		// Send the limit even if it can't be parsed, so that the API validates it. ParseInt caps out-of-range values.
		limit, _ := strconv.ParseInt(query.Get("limit"), 10, 32)
		listReq = listReq.Limit(int32(limit))
	}
	if paginationKey := query.Get("pagination_key"); paginationKey != "" {
		listReq = listReq.PaginationKey(paginationKey)
	}

	client := fingerprintv4.Init(query.Get("api_key"), query.Get("region"))
	writeLabelsResponse(w, fingerprintv4.ProcessResponse(client.ListLabelSubmissions(r.Context(), listReq)))
}

func GetLabelSubmission(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()

	client := fingerprintv4.Init(query.Get("api_key"), query.Get("region"))
	writeLabelsResponse(w, fingerprintv4.ProcessResponse(client.GetLabelSubmission(r.Context(), query.Get("source_id"))))
}

func writeLabelsResponse(w http.ResponseWriter, resp response.MusicianResponse) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(200)
	json.NewEncoder(w).Encode(resp)
}
