using CampusKey.Domain.Entities;
using CampusKey.Domain.Enums;

namespace CampusKey.Application.Abstractions;

public interface ICardRepository
{
    Task<CardRequest?> GetRequestByIdAsync(Guid id, CancellationToken ct = default);

    Task<CardRequest?> GetLatestRequestForStudentAsync(Guid studentId, CancellationToken ct = default);

    Task<CardRequest?> GetPendingRequestForStudentAsync(Guid studentId, CancellationToken ct = default);

    Task<IReadOnlyList<CardRequest>> ListRequestsAsync(
        CardRequestStatus? status,
        Guid? departmentId,
        CancellationToken ct = default);

    Task<DigitalCard?> GetCardByStudentIdAsync(Guid studentId, CancellationToken ct = default);

    Task<DigitalCard?> GetCardByIdAsync(Guid id, CancellationToken ct = default);

    Task<bool> CardNumberExistsAsync(string cardNumber, CancellationToken ct = default);

    Task AddRequestAsync(CardRequest request, CancellationToken ct = default);

    Task AddCardAsync(DigitalCard card, CancellationToken ct = default);

    Task AddScanLogAsync(CardScanLog log, CancellationToken ct = default);

    void UpdateRequest(CardRequest request);

    void UpdateCard(DigitalCard card);
}
