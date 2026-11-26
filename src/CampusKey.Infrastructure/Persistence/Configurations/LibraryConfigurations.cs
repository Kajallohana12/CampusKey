using CampusKey.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace CampusKey.Infrastructure.Persistence.Configurations;

public class BookConfiguration : IEntityTypeConfiguration<Book>
{
    public void Configure(EntityTypeBuilder<Book> b)
    {
        b.Property(x => x.Isbn).HasMaxLength(32);
        b.Property(x => x.Title).HasMaxLength(256).IsRequired();
        b.Property(x => x.Author).HasMaxLength(256).IsRequired();
        b.Property(x => x.Publisher).HasMaxLength(160);
        b.Property(x => x.Category).HasMaxLength(64);
        b.Property(x => x.ShelfLocation).HasMaxLength(64);

        b.HasIndex(x => x.Title);
        b.HasIndex(x => x.Isbn);
    }
}

public class BookCopyConfiguration : IEntityTypeConfiguration<BookCopy>
{
    public void Configure(EntityTypeBuilder<BookCopy> b)
    {
        b.Property(x => x.Barcode).HasMaxLength(64).IsRequired();
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.Condition).HasMaxLength(256);

        b.HasIndex(x => x.Barcode).IsUnique();
        b.HasIndex(x => x.Status);

        b.HasOne(x => x.Book)
            .WithMany(bk => bk.Copies)
            .HasForeignKey(x => x.BookId);
    }
}

public class BookLoanConfiguration : IEntityTypeConfiguration<BookLoan>
{
    public void Configure(EntityTypeBuilder<BookLoan> b)
    {
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(32).IsRequired();
        b.Property(x => x.FineAmount).HasPrecision(10, 2);
        b.Property(x => x.Notes).HasMaxLength(1000);

        // One active loan per physical copy.
        b.HasIndex(x => x.BookCopyId)
            .IsUnique()
            .HasFilter("[Status] <> 'Returned'");
        b.HasIndex(x => new { x.StudentUserId, x.Status });
        b.HasIndex(x => x.DueAtUtc);
        b.HasIndex(x => x.Status);

        b.HasOne(x => x.BookCopy)
            .WithMany(c => c.Loans)
            .HasForeignKey(x => x.BookCopyId);

        b.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentUserId);

        b.HasOne(x => x.IssuedBy)
            .WithMany()
            .HasForeignKey(x => x.IssuedByUserId);

        b.HasOne(x => x.ReturnedTo)
            .WithMany()
            .HasForeignKey(x => x.ReturnedToUserId);
    }
}
