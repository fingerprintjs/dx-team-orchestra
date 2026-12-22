using System.Text.Json.Serialization;

namespace dotnet_sdk.Models;

public abstract class LabelsRequest
{
    [JsonPropertyName("api_key")]
    public string? ApiKey { get; set; }

    [JsonPropertyName("region")]
    public string? Region { get; set; }
}

public class SubmitEventFraudLabelsBody : LabelsRequest
{
    [JsonPropertyName("event_id")]
    public string EventId { get; set; } = "";

    [JsonPropertyName("labels")]
    public List<LabelBody> Labels { get; set; } = [];
}

public class SubmitBulkFraudLabelsBody : LabelsRequest
{
    [JsonPropertyName("events")]
    public List<BulkEventBody> Events { get; set; } = [];
}

public class StartFraudLabelsUploadBody : LabelsRequest
{
    [JsonPropertyName("file_name")]
    public string FileName { get; set; } = "";
}

public class BulkEventBody
{
    [JsonPropertyName("event_id")]
    public string EventId { get; set; } = "";

    [JsonPropertyName("labels")]
    public List<LabelBody> Labels { get; set; } = [];
}

public class LabelBody
{
    [JsonPropertyName("label")]
    public string Label { get; set; } = "";

    [JsonPropertyName("state")]
    public bool State { get; set; }
}
