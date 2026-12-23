using System.Text.Json;
using System.Text.Json.Serialization;
using SoluteTransport;

namespace VADERUI;

/// <summary>Request of the fit operation: observed series, each with the model curve it is compared with.</summary>
/// <param name="Time">Time of each model sample (s).</param>
/// <param name="Series">Observed series.</param>
public record FitRequest(double[] Time, FitSeries[] Series);

/// <param name="Points">Observed points.</param>
/// <param name="Model">Model concentration at each sample (kg/m³).</param>
public record FitSeries(ObservedPoint[] Points, double[] Model);

/// <summary>
/// The SoluteTransport calls behind the page, shared by the API and the
/// standalone page's WebAssembly host.
/// </summary>
public static class Operations
{
    public static BreakthroughResult Simulate(BreakthroughRequest request) => Breakthrough.Simulate(request);

    /// <summary>One result per series, in order; null where no point lies in the simulated time span.</summary>
    public static FitStatistics?[] Fit(FitRequest request) =>
        request.Series.Select(s => FitStatistics.Compare(s.Points, request.Time, s.Model)).ToArray();

    /// <summary>The exception's message without the " (Parameter 'x')" suffix .NET appends.</summary>
    public static string Reason(ArgumentException exception)
    {
        int suffix = exception.ParamName is null ? -1 : exception.Message.LastIndexOf(" (", StringComparison.Ordinal);
        return suffix < 0 ? exception.Message : exception.Message[..suffix];
    }
}

/// <summary>Writes a source mode as "pulse", "step" or "slug".</summary>
public class SourceModeConverter() :
    JsonStringEnumConverter<SourceMode>(JsonNamingPolicy.CamelCase, allowIntegerValues: false);

/// <summary>JSON shapes of the operations.</summary>
[JsonSourceGenerationOptions(JsonSerializerDefaults.Web, Converters = [typeof(SourceModeConverter)])]
[JsonSerializable(typeof(BreakthroughRequest))]
[JsonSerializable(typeof(BreakthroughResult))]
[JsonSerializable(typeof(FitRequest))]
[JsonSerializable(typeof(FitStatistics[]))]
public partial class OperationsJson : JsonSerializerContext;
