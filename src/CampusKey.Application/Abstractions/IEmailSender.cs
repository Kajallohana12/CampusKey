namespace CampusKey.Application.Abstractions;

public sealed record EmailMessage(
    string ToAddress,
    string? ToName,
    string Subject,
    string TextBody,
    string HtmlBody);

public interface IEmailSender
{
    /// <summary>True when SMTP host and sender address are configured.</summary>
    bool IsConfigured { get; }

    /// <summary>
    /// Attempts delivery. A failure returns false rather than throwing, because
    /// account creation must still succeed so the administrator can hand over
    /// the one-time credentials manually.
    /// </summary>
    Task<bool> TrySendAsync(EmailMessage message, CancellationToken ct = default);
}
