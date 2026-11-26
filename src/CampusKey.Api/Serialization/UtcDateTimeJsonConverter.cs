using System.Text.Json;
using System.Text.Json.Serialization;

namespace CampusKey.Api.Serialization;

/// <summary>
/// SQL Server datetime2 columns are read back with <see cref="DateTimeKind.Unspecified"/>.
/// Serializing those values without a UTC designator makes browsers interpret them
/// as local time, shifting every timestamp by the client's offset. This converter
/// treats unspecified values as UTC on the way out and on the way in.
/// </summary>
public sealed class UtcDateTimeJsonConverter : JsonConverter<DateTime>
{
    public override DateTime Read(
        ref Utf8JsonReader reader,
        Type typeToConvert,
        JsonSerializerOptions options)
    {
        var value = reader.GetDateTime();
        return value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc),
        };
    }

    public override void Write(
        Utf8JsonWriter writer,
        DateTime value,
        JsonSerializerOptions options)
    {
        var utc = value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc),
        };

        writer.WriteStringValue(utc);
    }
}
