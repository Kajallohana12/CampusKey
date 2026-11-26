using System.Text.Json;
using CampusKey.Api.Serialization;

namespace CampusKey.IntegrationTests;

public class UtcDateTimeJsonConverterTests
{
    private static JsonSerializerOptions Options()
    {
        var options = new JsonSerializerOptions();
        options.Converters.Add(new UtcDateTimeJsonConverter());
        return options;
    }

    [Fact]
    public void WritesUnspecifiedDateTimeWithUtcDesignator()
    {
        var value = new DateTime(2026, 10, 29, 12, 19, 43, DateTimeKind.Unspecified);

        var json = JsonSerializer.Serialize(value, Options());

        Assert.Equal("\"2026-10-29T12:19:43Z\"", json);
    }

    [Fact]
    public void ReadsDateTimeAsUtc()
    {
        var value = JsonSerializer.Deserialize<DateTime>(
            "\"2026-10-29T12:19:43Z\"",
            Options());

        Assert.Equal(DateTimeKind.Utc, value.Kind);
    }
}
