using CampusKey.Api.Authorization;
using CampusKey.Application.Borrow;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CampusKey.Api.Controllers;

[Route("api/v1/borrow")]
[Authorize(Policy = Policies.Student)]
public class BorrowController : ApiControllerBase
{
    private readonly IBorrowService _borrow;

    public BorrowController(IBorrowService borrow) => _borrow = borrow;

    /// <summary>Open borrow requests from other students.</summary>
    [HttpGet("posts")]
    public async Task<ActionResult<IReadOnlyList<BorrowPostDto>>> ListOpen(CancellationToken ct) =>
        Ok(await _borrow.ListOpenAsync(CurrentUserId, ct));

    /// <summary>The current student's own borrow requests, including offers.</summary>
    [HttpGet("posts/me")]
    public async Task<ActionResult<IReadOnlyList<BorrowPostDto>>> ListMine(CancellationToken ct) =>
        Ok(await _borrow.ListMineAsync(CurrentUserId, ct));

    /// <summary>Post details; the owner also receives all offers.</summary>
    [HttpGet("posts/{id:guid}")]
    public async Task<ActionResult<BorrowPostDto>> Get(Guid id, CancellationToken ct) =>
        Ok(await _borrow.GetAsync(id, CurrentUserId, ct));

    /// <summary>Create a request for an item.</summary>
    [HttpPost("posts")]
    public async Task<ActionResult<BorrowPostDto>> Create(
        CreateBorrowPostRequest request,
        CancellationToken ct)
    {
        var post = await _borrow.CreatePostAsync(
            request, CurrentUserId, ClientIp, ClientUserAgent, ct);
        return Created($"/api/v1/borrow/posts/{post.Id}", post);
    }

    /// <summary>All offers for a request; only the student who posted it can see them.</summary>
    [HttpGet("posts/{id:guid}/offers")]
    public async Task<ActionResult<IReadOnlyList<BorrowOfferDto>>> ListOffers(
        Guid id,
        CancellationToken ct) =>
        Ok(await _borrow.ListOffersAsync(id, CurrentUserId, ct));

    /// <summary>Offer to lend the requested item.</summary>
    [HttpPost("posts/{id:guid}/offers")]
    public async Task<ActionResult<BorrowOfferDto>> CreateOffer(
        Guid id,
        CreateBorrowOfferRequest request,
        CancellationToken ct)
    {
        var offer = await _borrow.CreateOfferAsync(
            id, request, CurrentUserId, ClientIp, ClientUserAgent, ct);
        return Created($"/api/v1/borrow/offers/{offer.Id}", offer);
    }

    /// <summary>Accept one offer; other pending offers are declined.</summary>
    [HttpPost("offers/{id:guid}/accept")]
    public async Task<ActionResult<AcceptBorrowOfferResult>> Accept(
        Guid id,
        CancellationToken ct) =>
        Ok(await _borrow.AcceptOfferAsync(id, CurrentUserId, ClientIp, ClientUserAgent, ct));

    /// <summary>Offers the current student has made to other borrowers.</summary>
    [HttpGet("offers/me")]
    public async Task<ActionResult<IReadOnlyList<MyBorrowOfferDto>>> ListMyOffers(
        CancellationToken ct) =>
        Ok(await _borrow.ListMyOffersAsync(CurrentUserId, ct));

    /// <summary>Decline an offer.</summary>
    [HttpPost("offers/{id:guid}/decline")]
    public async Task<ActionResult<BorrowOfferDto>> Decline(
        Guid id,
        CancellationToken ct) =>
        Ok(await _borrow.DeclineOfferAsync(id, CurrentUserId, ClientIp, ClientUserAgent, ct));

    /// <summary>Record a handover after scanning the borrower's card QR.</summary>
    [HttpPost("handovers")]
    public async Task<ActionResult<BorrowHandoverDto>> CreateHandover(
        CreateBorrowHandoverRequest request,
        CancellationToken ct)
    {
        var handover = await _borrow.CreateHandoverAsync(
            request, CurrentUserId, ClientIp, ClientUserAgent, ct);
        return Created($"/api/v1/borrow/handovers/{handover.Id}", handover);
    }

    /// <summary>Handovers where the current student is the lender or borrower.</summary>
    [HttpGet("handovers/me")]
    public async Task<ActionResult<IReadOnlyList<BorrowHandoverDto>>> ListHandovers(
        CancellationToken ct) =>
        Ok(await _borrow.ListHandoversAsync(CurrentUserId, ct));
}
