using CampusKey.Application.Face;
using Microsoft.Extensions.DependencyInjection;

namespace CampusKey.Face;

public static class FaceServiceCollectionExtensions
{
    /// <summary>
    /// Registers the ONNX face engine. The options instance should already
    /// contain absolute model paths (resolved against the API content root).
    /// </summary>
    public static IServiceCollection AddCampusKeyFace(
        this IServiceCollection services,
        FaceOptions options)
    {
        services.AddSingleton(options);
        services.AddSingleton<IFaceEngine, FaceEngine>();
        return services;
    }
}
