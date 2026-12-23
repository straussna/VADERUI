using SoluteTransport;
using VADERUI;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin()
              .AllowAnyMethod()
              .AllowAnyHeader());
});
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.Converters.Add(new SourceModeConverter());
    options.SerializerOptions.TypeInfoResolverChain.Insert(0, OperationsJson.Default);
});

var app = builder.Build();

app.UseCors();

app.MapPost("/api/simulate", (BreakthroughRequest request) => Respond(() => Operations.Simulate(request)))
    .WithName("Simulate");
app.MapPost("/api/fit", (FitRequest request) => Respond(() => Operations.Fit(request)))
    .WithName("Fit");

app.Run();

static IResult Respond<T>(Func<T> operation)
{
    try
    {
        return Results.Ok(operation());
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(Operations.Reason(ex));
    }
}
