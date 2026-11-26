using System.Security.Claims;
using System.Text;
using CampusKey.Api.Authorization;
using CampusKey.Api.Configuration;
using CampusKey.Api.Middleware;
using CampusKey.Api.Serialization;
using CampusKey.Application.Face;
using CampusKey.Face;
using CampusKey.Infrastructure;
using CampusKey.Infrastructure.Persistence;
using CampusKey.Infrastructure.Seed;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);
builder.Logging.AddFilter<Microsoft.Extensions.Logging.EventLog.EventLogLoggerProvider>(null, LogLevel.None);

// Local, gitignored secrets (.env at the repository root) are layered above
// appsettings*.json and below user-secrets / environment variables.
DotEnvConfiguration.AddDotEnv(builder.Configuration, builder.Environment.ContentRootPath);

// ----------------------------------------------------------------- services
builder.Services.AddInfrastructure(builder.Configuration);

var faceOptions = builder.Configuration
    .GetSection(FaceOptions.SectionName)
    .Get<FaceOptions>() ?? new FaceOptions();
faceOptions.DetectionModelPath = ResolveModelPath(
    builder.Environment.ContentRootPath, faceOptions.DetectionModelPath);
faceOptions.LivenessModelPath = ResolveModelPath(
    builder.Environment.ContentRootPath, faceOptions.LivenessModelPath);
faceOptions.EmbeddingModelPath = ResolveModelPath(
    builder.Environment.ContentRootPath, faceOptions.EmbeddingModelPath);
builder.Services.AddCampusKeyFace(faceOptions);

builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
        options.JsonSerializerOptions.Converters.Add(new UtcDateTimeJsonConverter()));

// Model-binding failures must use the same { error: { code, message, details } }
// envelope as AppException, otherwise the web client shows "Request failed (400)".
builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.InvalidModelStateResponseFactory = context =>
    {
        var details = context.ModelState
            .Where(entry => entry.Value?.Errors.Count > 0)
            .SelectMany(entry => entry.Value!.Errors.Select(error => new
            {
                field = string.IsNullOrWhiteSpace(entry.Key) ? null : entry.Key,
                message = string.IsNullOrWhiteSpace(error.ErrorMessage)
                    ? "The value is not valid."
                    : error.ErrorMessage,
            }))
            .ToArray();

        return new BadRequestObjectResult(new
        {
            error = new
            {
                code = "VALIDATION_FAILED",
                message = "One or more fields are invalid.",
                details,
                traceId = context.HttpContext.TraceIdentifier,
            },
        });
    };
});
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "CampusKey API",
        Version = "v1",
        Description = "Digital University ID — face-verified identity and campus services.",
    });

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Paste the access token returned by POST /api/v1/auth/login.",
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer",
                },
            },
            Array.Empty<string>()
        },
    });
});

var jwtSection = builder.Configuration.GetSection("Jwt");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtSection["Issuer"],
            ValidateAudience = true,
            ValidAudience = jwtSection["Audience"],
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(
                Encoding.UTF8.GetBytes(jwtSection["Key"] ?? string.Empty)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = ClaimTypes.Name,
            RoleClaimType = ClaimTypes.Role,
        };
    });

builder.Services.AddAuthorization(options => options.AddCampusKeyPolicies());

builder.Services.AddCors(options =>
    options.AddPolicy("client", policy => policy
        .AllowAnyOrigin()
        .AllowAnyHeader()
        .AllowAnyMethod()));

// ------------------------------------------------------------------- pipeline
var app = builder.Build();

app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();

    // Convenience for local development: apply migrations and seed reference
    // data (departments only) when SQL Server is reachable. User accounts are
    // never seeded; the first administrator is created through /api/v1/setup.
    try
    {
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CampusKeyDbContext>();
        await db.Database.MigrateAsync();
        await DataSeeder.SeedAsync(db);
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex,
            "CampusKeyDb is not reachable; skipping migrations and reference data. Start SQL Server and restart the API.");
    }
}

app.UseCors("client");
app.UseAuthentication();
app.UseMiddleware<PasswordChangeRequiredMiddleware>();
app.UseAuthorization();
app.MapControllers();

app.Run();

static string ResolveModelPath(string contentRoot, string path)
{
    if (Path.IsPathRooted(path))
    {
        return path;
    }

    var directory = new DirectoryInfo(contentRoot);
    while (directory is not null)
    {
        var candidate = Path.Combine(directory.FullName, path);
        if (File.Exists(candidate))
        {
            return candidate;
        }

        directory = directory.Parent;
    }

    return Path.GetFullPath(Path.Combine(contentRoot, path));
}
