using CampusKey.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;

namespace CampusKey.UnitTests;

public class ModelConfigurationTests
{
    [Fact]
    public void RowVersion_properties_are_database_generated_concurrency_tokens()
    {
        var options = new DbContextOptionsBuilder<CampusKeyDbContext>()
            .UseSqlServer(
                "Server=localhost;Database=CampusKeyModelOnly;Trusted_Connection=True;TrustServerCertificate=True")
            .Options;

        using var db = new CampusKeyDbContext(options);

        var entitiesWithRowVersion = db.Model.GetEntityTypes()
            .Where(entity => entity.FindProperty("RowVersion") is not null)
            .ToList();

        Assert.NotEmpty(entitiesWithRowVersion);

        foreach (var entity in entitiesWithRowVersion)
        {
            var rowVersion = entity.FindProperty("RowVersion")!;

            Assert.True(
                rowVersion.IsConcurrencyToken,
                $"{entity.ClrType.Name}.RowVersion must be a concurrency token.");
            Assert.Equal(ValueGenerated.OnAddOrUpdate, rowVersion.ValueGenerated);
            Assert.Equal("rowversion", rowVersion.GetColumnType());
        }
    }
}
