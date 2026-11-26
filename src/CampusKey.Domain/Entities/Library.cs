using CampusKey.Domain.Common;
using CampusKey.Domain.Enums;

namespace CampusKey.Domain.Entities;

public class Book : BaseEntity
{
    public string? Isbn { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Author { get; set; } = string.Empty;
    public string? Publisher { get; set; }
    public string? Category { get; set; }
    public string? ShelfLocation { get; set; }
    public int TotalCopies { get; set; }
    public int AvailableCopies { get; set; }

    public ICollection<BookCopy> Copies { get; set; } = new List<BookCopy>();
}

public class BookCopy : BaseEntity
{
    public Guid BookId { get; set; }
    public Book Book { get; set; } = null!;

    public string Barcode { get; set; } = string.Empty;
    public BookCopyStatus Status { get; set; } = BookCopyStatus.Available;
    public string? Condition { get; set; }

    public ICollection<BookLoan> Loans { get; set; } = new List<BookLoan>();
}

public class BookLoan : BaseEntity
{
    public Guid BookCopyId { get; set; }
    public BookCopy BookCopy { get; set; } = null!;

    public Guid StudentUserId { get; set; }
    public User Student { get; set; } = null!;

    public Guid IssuedByUserId { get; set; }
    public User IssuedBy { get; set; } = null!;

    public DateTime IssuedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime DueAtUtc { get; set; }
    public DateTime? ReturnedAtUtc { get; set; }
    public Guid? ReturnedToUserId { get; set; }
    public User? ReturnedTo { get; set; }

    public BookLoanStatus Status { get; set; } = BookLoanStatus.Active;
    public decimal FineAmount { get; set; }
    public bool FinePaid { get; set; }
    public DateTime? PaidAtUtc { get; set; }
    public string? Notes { get; set; }
}
