package fingerprintv4

import (
	"fmt"
	"go-sdk/response"
	"net/http"

	"github.com/fingerprintjs/go-sdk/v8"
)

func Init(apiKey string, region string) *fingerprint.Client {
	client := fingerprint.New(fingerprint.WithAPIKey(apiKey), fingerprint.WithRegion(fingerprint.Region(region)), fingerprint.WithDebug(true))
	return client
}

func ProcessResponse(data interface{}, httpRes *http.Response, err error) response.MusicianResponse {
	// Check this before AsErrorResponse, which keeps only the `error` field of a rejected label submission
	if rejectedErr, ok := fingerprint.AsLabelSubmissionRejectedError(err); ok {
		return response.MusicianResponse{
			Code:             httpRes.StatusCode,
			OriginalResponse: fmt.Sprintf("%v", httpRes),
			ParsedResponse:   rejectedErr,
		}
	}

	if fpErr, ok := fingerprint.AsErrorResponse(err); ok {
		return response.MusicianResponse{
			Code:             httpRes.StatusCode,
			OriginalResponse: fmt.Sprintf("%v", httpRes),
			ParsedResponse:   fpErr,
		}
	}

	return response.MusicianResponse{
		Code:             httpRes.StatusCode,
		OriginalResponse: fmt.Sprintf("%v", httpRes),
		ParsedResponse:   data,
	}
}
