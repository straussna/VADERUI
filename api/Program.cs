using System.Text.RegularExpressions;
using SoluteTransport;
using VADERUI.Api.Models;

const int MaxTimeSamples = 1000;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader());
});

var app = builder.Build();

app.UseCors();

app.MapPost("/api/simulate", (SimulationRequest req) =>
{
    if (req.ReachLength <= 0)
        return Results.BadRequest("reachLength must be positive.");
    if (req.TotalDuration <= 0)
        return Results.BadRequest("totalDuration must be positive.");
    if (req.Dt <= 0)
        return Results.BadRequest("dt must be positive.");
    if (req.Dx <= 0)
        return Results.BadRequest("dx must be positive.");
    if (req.Source is not ("pulse" or "step" or "slug"))
        return Results.BadRequest("source must be \"pulse\", \"step\" or \"slug\".");
    if (req.Source == "pulse" && !(req.PulseDuration >= 0))
        return Results.BadRequest("pulseDuration must not be negative.");
    if (req.Source == "slug" && req.Parameters.Q <= 0)
        return Results.BadRequest("Q must be positive for a slug source.");
    if (req.Stations is null || req.Stations.Length == 0)
        return Results.BadRequest("stations must hold at least one distance.");
    if (req.Stations.Any(x => !double.IsFinite(x)))
        return Results.BadRequest("stations must be finite distances.");
    if (!(Math.Round(req.ReachLength / req.Dx) >= 2))
        return Results.BadRequest("reachLength must hold at least two segments of length dx.");
    if (!(Math.Round(req.TotalDuration / req.Dt) >= 1))
        return Results.BadRequest("totalDuration must be at least one time step.");

    var p = req.Parameters;
    var parameters = new ReachParameters(
        A: p.A,
        AS: p.AS,
        CL: p.CL,
        D: p.D,
        Q: p.Q,
        QLin: p.QLin,
        Alpha: p.Alpha,
        CHatS: p.CHatS,
        Kd: p.Kd,
        Lambda: p.Lambda,
        LambdaS: p.LambdaS,
        LambdaHat: p.LambdaHat,
        LambdaHatS: p.LambdaHatS,
        Rho: p.Rho,
        QLout: p.QLout);

    // One upstream-boundary value per time level j (time j * dt), 0 … timeStepCount.
    // A step holds C0 throughout. A pulse of n = round(tau / dt) time steps holds C0
    // for levels 0 … n - 1 and C0 / 2 at level n, so its advective inflow is
    // Q C0 n dt; every other level is zero, so n = 0 injects nothing. A slug sets level 0 only, to 2 M / (Q dt):
    // the first time step's advective inflow, Q dt (Cbc[0] + Cbc[1]) / 2,
    // carries mass M, and the dispersive exchange across the upstream face
    // returns to zero net mass once Cbc is zero.
    int timeStepCount = (int)Math.Round(req.TotalDuration / req.Dt);
    double[] boundaryConcentrations = new double[Math.Max(timeStepCount, 0) + 1];
    if (req.Source == "step")
        Array.Fill(boundaryConcentrations, req.UpstreamConcentration);
    else if (req.Source == "pulse")
    {
        int n = (int)Math.Round(req.PulseDuration / req.Dt);
        Array.Fill(boundaryConcentrations, req.UpstreamConcentration, 0, Math.Min(n, boundaryConcentrations.Length));
        if (n > 0 && n < boundaryConcentrations.Length)
            boundaryConcentrations[n] = req.UpstreamConcentration / 2;
    }
    else
        boundaryConcentrations[0] = 2 * req.SlugMass / (p.Q * req.Dt);

    SimulationResult result;
    try
    {
        var reach = new Reach(
            req.ReachLength,
            req.TotalDuration,
            req.Dt,
            req.Dx,
            boundaryConcentrations,
            parameters);

        // At most MaxTimeSamples + 1 evenly strided levels from 0, ending at TimeStepCount.
        int stride = (reach.TimeStepCount + MaxTimeSamples - 1) / MaxTimeSamples;
        var timeLevels = new List<int>();
        for (int j = 0; j < reach.TimeStepCount; j += stride)
            timeLevels.Add(j);
        timeLevels.Add(reach.TimeStepCount);

        int[] segments = req.Stations
            .Select(x => Math.Clamp((int)Math.Floor(x / req.Dx), 0, reach.SegmentCount - 1))
            .ToArray();

        result = reach.Simulate(timeLevels, segments);
    }
    catch (ArgumentException ex)
    {
        // The message without the " (Parameter 'x')" suffix .NET appends.
        return Results.BadRequest(Regex.Replace(ex.Message, @" \(Parameter '[^']*'\)$", ""));
    }

    int samples = result.TimeLevels.Length;
    double[] time = result.TimeLevels.Select(j => j * req.Dt).ToArray();
    var stations = new StationResult[result.Segments.Length];
    for (int s = 0; s < stations.Length; s++)
    {
        double[] mainChannel = new double[samples];
        double[] storageZone = new double[samples];
        double[] sorbed = new double[samples];
        for (int k = 0; k < samples; k++)
        {
            mainChannel[k] = result.C[s, k];
            storageZone[k] = result.CS[s, k];
            sorbed[k] = result.CSed[s, k];
        }
        stations[s] = new StationResult(
            req.Stations[s], (result.Segments[s] + 0.5) * req.Dx, mainChannel, storageZone, sorbed);
    }

    return Results.Ok(new SimulationResponse(time, stations));
})
.WithName("Simulate");

app.Run();
