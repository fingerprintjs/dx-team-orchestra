package com.example.java_sdk.v4;

import com.fingerprint.v4.api.FingerprintApi;
import com.fingerprint.v4.model.*;
import com.fingerprint.v4.sdk.ApiClient;
import com.fingerprint.v4.sdk.ApiException;
import com.fingerprint.v4.sdk.ApiResponse;
import com.fingerprint.v4.sdk.Configuration;
import com.fingerprint.v4.sdk.LabelSubmissionRejectedException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController("LabelsControllerV4")
@RequestMapping("/v4")
public class LabelsController {
    record SubmitEventFraudLabelsBody(
            String api_key, String region, String event_id, List<LabelSubmissionLabel> labels) {}

    record SubmitBulkFraudLabelsBody(String api_key, String region, List<LabelSubmissionBulkEvent> events) {}

    record StartFraudLabelsUploadBody(String api_key, String region, String file_name) {}

    @FunctionalInterface
    private interface ApiCall<T> {
        ApiResponse<T> execute(FingerprintApi api) throws ApiException;
    }

    @PostMapping("/submitEventFraudLabels")
    public ResponseEntity<MusicianResponse> submitEventFraudLabels(@RequestBody SubmitEventFraudLabelsBody body) {
        final LabelSubmissionEventRequest request =
                new LabelSubmissionEventRequest().eventId(body.event_id()).labels(body.labels());
        return call(body.api_key(), body.region(), api -> api.submitEventFraudLabelsWithHttpInfo(request));
    }

    @PostMapping("/submitBulkFraudLabels")
    public ResponseEntity<MusicianResponse> submitBulkFraudLabels(@RequestBody SubmitBulkFraudLabelsBody body) {
        final LabelSubmissionBulkRequest request = new LabelSubmissionBulkRequest().events(body.events());
        return call(body.api_key(), body.region(), api -> api.submitBulkFraudLabelsWithHttpInfo(request));
    }

    @PostMapping("/startFraudLabelsUpload")
    public ResponseEntity<MusicianResponse> startFraudLabelsUpload(@RequestBody StartFraudLabelsUploadBody body) {
        final LabelSubmissionUploadRequest request = new LabelSubmissionUploadRequest().fileName(body.file_name());
        return call(body.api_key(), body.region(), api -> api.startFraudLabelsUploadWithHttpInfo(request));
    }

    @GetMapping("/listLabelSubmissions")
    public ResponseEntity<MusicianResponse> listLabelSubmissions(
            @RequestParam(required = false) String api_key,
            @RequestParam(required = false) String region,
            @RequestParam(required = false) List<String> status,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) String pagination_key) {
        final FingerprintApi.ListLabelSubmissionsOptionalParams params =
                new FingerprintApi.ListLabelSubmissionsOptionalParams()
                        .setLimit(limit)
                        .setPaginationKey(pagination_key);
        if (status != null) {
            params.setStatus(status.stream().map(LabelSubmissionStatus::fromValue).toList());
        }
        return call(api_key, region, api -> api.listLabelSubmissionsWithHttpInfo(params));
    }

    @GetMapping("/getLabelSubmission")
    public ResponseEntity<MusicianResponse> getLabelSubmission(
            @RequestParam(required = false) String api_key,
            @RequestParam(required = false) String region,
            @RequestParam(required = false, defaultValue = "") String source_id) {
        return call(api_key, region, api -> api.getLabelSubmissionWithHttpInfo(source_id));
    }

    private static <T> ResponseEntity<MusicianResponse> call(String apiKey, String region, ApiCall<T> apiCall) {
        final ApiClient client =
                Configuration.getDefaultApiClient(apiKey == null ? "" : apiKey, Utils.getRegion(region));
        try {
            final ApiResponse<T> response = apiCall.execute(new FingerprintApi(client));
            return ResponseEntity.ok(new MusicianResponse(response.getStatusCode(), response.getData(), response.getData()));
        } catch (LabelSubmissionRejectedException e) {
            return ResponseEntity.ok(
                    new MusicianResponse(e.getCode(), e.getMessage(), e.getLabelSubmissionRejectedError()));
        } catch (ApiException e) {
            // Without the SDK's typed error, return no body, so that the tests fail
            if (e.getCode() == 422) {
                return ResponseEntity.ok(new MusicianResponse(e.getCode(), e.getMessage(), null));
            }
            return ResponseEntity.ok(new MusicianResponse(e));
        }
    }
}
