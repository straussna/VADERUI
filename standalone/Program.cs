using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using System.Text.Json;
using System.Text.Json.Serialization.Metadata;

namespace VADERUI;

/// <summary>
/// Exports the operations to the standalone page. Each takes and returns the
/// JSON of the API endpoint with the same name and throws with the API's
/// message for a rejected request.
/// </summary>
[SupportedOSPlatform("browser")]
public static partial class Program
{
    public static void Main()
    {
    }

    [JSExport]
    internal static string Simulate(string request) =>
        Run(request, OperationsJson.Default.BreakthroughRequest, Operations.Simulate, OperationsJson.Default.BreakthroughResult);

    [JSExport]
    internal static string Fit(string request) =>
        Run(request, OperationsJson.Default.FitRequest, Operations.Fit, OperationsJson.Default.FitStatisticsArray!);

    private static string Run<TRequest, TResult>(
        string request,
        JsonTypeInfo<TRequest> requestType,
        Func<TRequest, TResult> operation,
        JsonTypeInfo<TResult> resultType)
    {
        try
        {
            return JsonSerializer.Serialize(operation(JsonSerializer.Deserialize(request, requestType)!), resultType);
        }
        catch (ArgumentException ex)
        {
            throw new InvalidOperationException(Operations.Reason(ex));
        }
    }
}
