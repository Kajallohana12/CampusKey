using CampusKey.Application.Students;

namespace CampusKey.UnitTests;

public class AccountCredentialsEmailTests
{
    [Fact]
    public void Create_includes_username_password_and_recipient()
    {
        var message = AccountCredentialsEmail.Create(
            "Ayesha Malik",
            "ayesha@example.com",
            "2380111",
            "CkXk7mQ2pR4a1");

        Assert.Equal("ayesha@example.com", message.ToAddress);
        Assert.Equal("Ayesha Malik", message.ToName);
        Assert.Equal("Your CampusKey account is ready", message.Subject);
        Assert.Contains("2380111", message.TextBody);
        Assert.Contains("CkXk7mQ2pR4a1", message.TextBody);
        Assert.Contains("first sign-in", message.TextBody);
        Assert.Contains("2380111", message.HtmlBody);
        Assert.Contains("CkXk7mQ2pR4a1", message.HtmlBody);
    }

    [Fact]
    public void Create_html_encodes_user_supplied_values()
    {
        var message = AccountCredentialsEmail.Create(
            "<b>Ayesha</b>",
            "ayesha@example.com",
            "2380111",
            "CkXk7mQ2pR4a1");

        Assert.Contains("&lt;b&gt;Ayesha&lt;/b&gt;", message.HtmlBody);
        Assert.DoesNotContain("<b>Ayesha</b>", message.HtmlBody);
    }
}
