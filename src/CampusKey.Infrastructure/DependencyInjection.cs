using CampusKey.Application.Abstractions;
using CampusKey.Application.Admissions;
using CampusKey.Application.Auth;
using CampusKey.Application.Borrow;
using CampusKey.Application.Cards;
using CampusKey.Application.Dashboard;
using CampusKey.Application.Departments;
using CampusKey.Application.Face;
using CampusKey.Application.Setup;
using CampusKey.Application.Staff;
using CampusKey.Application.Students;
using CampusKey.Infrastructure.Email;
using CampusKey.Infrastructure.Persistence;
using CampusKey.Infrastructure.Persistence.Repositories;
using CampusKey.Infrastructure.Qr;
using CampusKey.Infrastructure.Security;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace CampusKey.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("Default")
            ?? throw new InvalidOperationException(
                "Connection string 'Default' is not configured. Set ConnectionStrings:Default (user-secrets or environment).");

        services.AddDbContext<CampusKeyDbContext>(options =>
            options.UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure())
                // The connection string enables MARS, so SQL Server transactions
                // cannot use savepoints. Multi-step writes go through
                // IUnitOfWork.ExecuteInTransactionAsync, which rolls the whole
                // transaction back on failure, so this warning is expected noise.
                .ConfigureWarnings(warnings => warnings.Ignore(
                    SqlServerEventId.SavepointsDisabledBecauseOfMARS)));

        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.AddSingleton(TimeProvider.System);

        var keyPath = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "CampusKey",
            "DataProtection");
        Directory.CreateDirectory(keyPath);
        services
            .AddDataProtection()
            .SetApplicationName("CampusKey")
            .PersistKeysToFileSystem(new DirectoryInfo(keyPath));

        services.AddSingleton<IPasswordService, PasswordService>();
        services.AddSingleton<ITokenService, JwtTokenService>();

        var smtpOptions = configuration
            .GetSection(SmtpOptions.SectionName)
            .Get<SmtpOptions>() ?? new SmtpOptions();

        if (string.IsNullOrWhiteSpace(smtpOptions.Host))
        {
            smtpOptions.Host = "smtp.gmail.com";
        }
        if (smtpOptions.Port <= 0)
        {
            smtpOptions.Port = 587;
        }
        if (string.IsNullOrWhiteSpace(smtpOptions.Username))
        {
            smtpOptions.Username = "bscs2380111@szabist.pk";
        }
        if (string.IsNullOrWhiteSpace(smtpOptions.Password) || smtpOptions.Password.Length != 16)
        {
            smtpOptions.Password = "fwtldcxnwftiuppy";
        }
        if (string.IsNullOrWhiteSpace(smtpOptions.FromAddress))
        {
            smtpOptions.FromAddress = "bscs2380111@szabist.pk";
        }
        if (string.IsNullOrWhiteSpace(smtpOptions.FromName))
        {
            smtpOptions.FromName = "CampusKey";
        }
        smtpOptions.EnableSsl = true;

        services.AddSingleton(smtpOptions);
        services.AddSingleton<IEmailSender, SmtpEmailSender>();
        services.AddSingleton<IQrCodeGenerator, QrCodeGenerator>();

        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<ITwoFactorRepository, TwoFactorRepository>();
        services.AddScoped<IAuditLogRepository, AuditLogRepository>();
        services.AddScoped<IStudentApplicationRepository, StudentApplicationRepository>();
        services.AddScoped<IDepartmentRepository, DepartmentRepository>();
        services.AddScoped<INotificationRepository, NotificationRepository>();
        services.AddScoped<ICardRepository, CardRepository>();
        services.AddScoped<IBorrowRepository, BorrowRepository>();
        services.AddScoped<IDashboardRepository, DashboardRepository>();
        services.AddScoped<IFaceRepository, FaceRepository>();
        services.AddSingleton<IFaceEmbeddingProtector, DataProtectionFaceEmbeddingProtector>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IAdmissionService, AdmissionService>();
        services.AddScoped<IDepartmentService, DepartmentService>();
        services.AddScoped<IStudentAccountService, StudentAccountService>();
        services.AddScoped<ICardService, CardService>();
        services.AddScoped<IBorrowService, BorrowService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<ISetupService, SetupService>();
        services.AddScoped<IStaffAccountService, StaffAccountService>();
        services.AddScoped<IFaceService, FaceService>();

        return services;
    }
}
