namespace VADERUI.Api.Models;

/// <summary>
/// Breakthrough curves at each requested station.
/// </summary>
public record SimulationResponse(
    /// <summary>Simulation time of each sample (s).</summary>
    double[] Time,
    /// <summary>One result per requested station, in request order.</summary>
    StationResult[] Stations);

/// <summary>
/// Breakthrough curves at the segment that contains one station.
/// </summary>
public record StationResult(
    /// <summary>Requested distance from the upstream boundary (m).</summary>
    double Distance,
    /// <summary>Centre of the segment containing the station (m).</summary>
    double SegmentCentre,
    /// <summary>Main-channel solute concentration at each sample (kg/m³).</summary>
    double[] MainChannel,
    /// <summary>Storage-zone solute concentration at each sample (kg/m³).</summary>
    double[] StorageZone,
    /// <summary>Sorbed solute concentration at each sample (kg/kg).</summary>
    double[] Sorbed);
