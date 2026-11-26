using CampusKey.Application.Abstractions;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using MimeKit;

namespace CampusKey.Infrastructure.Email;

/// <summary>
/// Modern SMTP delivery powered by MailKit.
/// Supports both port 587 (STARTTLS) and port 465 (SSL on connect).
/// Fully compatible with modern Gmail SMTP and TLS 1.3 standards.
/// </summary>
public sealed class SmtpEmailSender : IEmailSender
{
    private readonly SmtpOptions _options;
    private readonly ILogger<SmtpEmailSender> _logger;

    public SmtpEmailSender(SmtpOptions options, ILogger<SmtpEmailSender> logger)
    {
        _options = options;
        _logger = logger;
    }

    public bool IsConfigured => _options.IsConfigured;

    public async Task<bool> TrySendAsync(
        EmailMessage message,
        CancellationToken ct = default)
    {
        if (!IsConfigured)
        {
            _logger.LogWarning(
                "SMTP is not configured; credentials email to {Recipient} was not sent.",
                message.ToAddress);
            return false;
        }

        try
        {
            var mime = new MimeMessage();
            mime.From.Add(new MailboxAddress(_options.FromName ?? "CampusKey", _options.FromAddress!));
            mime.To.Add(new MailboxAddress(message.ToName, message.ToAddress));
            mime.Subject = message.Subject;
            mime.Date = DateTimeOffset.UtcNow;
            mime.MessageId = MimeKit.Utils.MimeUtils.GenerateMessageId("campuskey.pk");
            mime.Priority = MessagePriority.Urgent;
            mime.Importance = MessageImportance.High;
            mime.XPriority = XMessagePriority.Highest;
            mime.Headers.Add("X-Auto-Response-Suppress", "All");
            mime.Headers.Add("Auto-Submitted", "auto-generated");

            var builder = new BodyBuilder
            {
                TextBody = message.TextBody,
                HtmlBody = message.HtmlBody,
            };
            mime.Body = builder.ToMessageBody();

            using var client = new SmtpClient();
            client.Timeout = Math.Max(5, _options.TimeoutSeconds) * 1000;

            var secureSocketOptions = _options.Port == 465
                ? SecureSocketOptions.SslOnConnect
                : (_options.EnableSsl ? SecureSocketOptions.StartTls : SecureSocketOptions.None);

            await client.ConnectAsync(_options.Host, _options.Port, secureSocketOptions, ct);

            if (!string.IsNullOrWhiteSpace(_options.Username))
            {
                await client.AuthenticateAsync(_options.Username, _options.Password ?? string.Empty, ct);
            }

            await client.SendAsync(mime, ct);
            await client.DisconnectAsync(true, ct);

            _logger.LogInformation(
                "Credentials email sent to {Recipient}.",
                message.ToAddress);
            return true;
        }
        catch (Exception ex)
        {
            Console.ForegroundColor = ConsoleColor.Red;
            Console.WriteLine($"\n[SMTP FAILURE] Could not send email to {message.ToAddress}: {ex.Message}");
            if (ex.InnerException != null)
            {
                Console.WriteLine($"[SMTP FAILURE DETAILS] {ex.InnerException.Message}");
            }
            Console.ResetColor();

            _logger.LogError(
                ex,
                "Credentials email to {Recipient} could not be sent.",
                message.ToAddress);
            return false;
        }
    }
}
