using System.Net;
using Microsoft.AspNetCore.Mvc;
using Fingerprint.ServerSdk.Api;
using Fingerprint.ServerSdk.Client;
using Fingerprint.ServerSdk.Model;
using dotnet_sdk.Models;

namespace dotnet_sdk.Controllers.V4;

[ApiController]
[Route("v4")]
public class LabelsController(FingerprintV4Factory factory) : ControllerBase
{
    [HttpPost("submitEventFraudLabels")]
    public Task<IActionResult> SubmitEventFraudLabels([FromBody] SubmitEventFraudLabelsBody body) =>
        Call(body.ApiKey, body.Region, async api =>
        {
            var apiResponse = await api.SubmitEventFraudLabelsAsync(
                new LabelSubmissionEventRequest(body.EventId, ToSdkLabels(body.Labels)));

            return (apiResponse, apiResponse.TryOk(out var data) ? data : null);
        });

    [HttpPost("submitBulkFraudLabels")]
    public Task<IActionResult> SubmitBulkFraudLabels([FromBody] SubmitBulkFraudLabelsBody body) =>
        Call(body.ApiKey, body.Region, async api =>
        {
            var events = body.Events
                .Select(e => new LabelSubmissionBulkEvent(e.EventId, ToSdkLabels(e.Labels)))
                .ToList();
            var apiResponse = await api.SubmitBulkFraudLabelsAsync(new LabelSubmissionBulkRequest(events));

            // A bulk submission is queued, so it succeeds with 202 rather than 200
            return (apiResponse, apiResponse.TryAccepted(out var data) ? data : null);
        });

    [HttpPost("startFraudLabelsUpload")]
    public Task<IActionResult> StartFraudLabelsUpload([FromBody] StartFraudLabelsUploadBody body) =>
        Call(body.ApiKey, body.Region, async api =>
        {
            var apiResponse = await api.StartFraudLabelsUploadAsync(new LabelSubmissionUploadRequest(body.FileName));

            return (apiResponse, apiResponse.TryOk(out var data) ? data : null);
        });

    [HttpGet("listLabelSubmissions")]
    public Task<IActionResult> ListLabelSubmissions(
        [FromQuery(Name = "api_key")] string? apiKey,
        [FromQuery(Name = "region")] string? region,
        [FromQuery(Name = "status")] List<string>? status,
        [FromQuery(Name = "limit")] int? limit,
        [FromQuery(Name = "pagination_key")] string? paginationKey) =>
        Call(apiKey, region, async api =>
        {
            Option<List<LabelSubmissionStatus>> statusOption = default;
            if (status is { Count: > 0 })
            {
                // To prevent internal error, just response like Server API error
                try { statusOption = new(status.Select(LabelSubmissionStatusValueConverter.FromString).ToList()); }
                catch { throw new ApiException("Invalid status filter", HttpStatusCode.BadRequest, "{\"error\":{\"code\":\"request_cannot_be_parsed\",\"message\":\"invalid status\"}}"); }
            }

            var apiResponse = await api.ListLabelSubmissionsAsync(
                statusOption,
                limit.HasValue ? new Option<int>(limit.Value) : default,
                paginationKey != null ? new Option<string>(paginationKey) : default);

            return (apiResponse, apiResponse.TryOk(out var data) ? data : null);
        });

    [HttpGet("getLabelSubmission")]
    public Task<IActionResult> GetLabelSubmission(
        [FromQuery(Name = "api_key")] string? apiKey,
        [FromQuery(Name = "region")] string? region,
        [FromQuery(Name = "source_id")] string? sourceId) =>
        Call(apiKey, region, async api =>
        {
            var apiResponse = await api.GetLabelSubmissionAsync(sourceId ?? "");

            return (apiResponse, apiResponse.TryOk(out var data) ? data : null);
        });

    private async Task<IActionResult> Call(
        string? apiKey, string? region, Func<IFingerprintApi, Task<(IApiResponse Response, object? Data)>> apiCall)
    {
        try
        {
            var (response, data) = await apiCall(factory.CreateApi(apiKey, region));

            // Return only the SDK's typed error, so that the tests fail if the SDK can't deserialize it
            if (response.StatusCode == HttpStatusCode.UnprocessableEntity
                && response is IUnprocessableContent<LabelSubmissionRejectedError> rejected)
            {
                return Ok(new MusicianResponse<object?>(
                    response.StatusCode, response.RawContent, rejected.TryUnprocessableContent(out var error) ? error : null));
            }

            return Ok(new MusicianResponse<object>(
                response.StatusCode, response.RawContent, data ?? Utils.ParseRawContent(response.RawContent)));
        }
        // SDK rejects a missing API key without sending a request
        catch (ArgumentException e) when (string.IsNullOrEmpty(apiKey))
        {
            return Ok(new MusicianResponse<object>(HttpStatusCode.Forbidden, e.Message, new { error = new { code = "secret_api_key_required", message = "secret API key in header is missing or empty" } }));
        }
        // SDK rejects an empty ID without sending a request
        catch (ArgumentException e) when (e.ParamName == "sourceId")
        {
            return Ok(new MusicianResponse<object>(HttpStatusCode.NotFound, e.Message, new { error = new { code = "label_submission_not_found", message = "label submission not found" } }));
        }
        catch (Exception e)
        {
            return Ok(Utils.ProcessException(e));
        }
    }

    private static List<LabelSubmissionLabel> ToSdkLabels(List<LabelBody> labels) =>
        labels.Select(l => new LabelSubmissionLabel(l.Label, l.State)).ToList();
}
