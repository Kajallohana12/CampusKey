using System.Net;
using CampusKey.Application.Abstractions;

namespace CampusKey.Application.Students;

/// <summary>
/// Executive-level academic credential email for approved student admissions and direct provisioning.
/// Features official University smart campus branding, structured credential vault,
/// and academic FYP engineering showcase metadata.
/// </summary>
public static class AccountCredentialsEmail
{
    public static EmailMessage Create(
        string fullName,
        string toAddress,
        string username,
        string temporaryPassword,
        string accountKind = "student")
    {
        var isStaff = string.Equals(accountKind, "staff", StringComparison.OrdinalIgnoreCase);
        var safeName = WebUtility.HtmlEncode(fullName);
        var safeUsername = WebUtility.HtmlEncode(username);
        var safePassword = WebUtility.HtmlEncode(temporaryPassword);

        var titleRole = isStaff ? "Staff Account" : "Student Digital Identity";
        var introText = isStaff
            ? "Your official CampusKey university staff account has been provisioned by the system administrator."
            : "Your university admission application has been approved and your official CampusKey student digital identity is ready.";

        var text = $"""
==================================================
UNIVERSITY · SMART CAMPUS IDENTITY
CAMPUSKEY DIGITAL UNIVERSITY ID (DUID)
==================================================

Dear {fullName},

{introText}

YOUR DIGITAL ACCESS CREDENTIALS:
--------------------------------------------------
Username / Registration No : {username}
Temporary Security Password: {temporaryPassword}
Access Portal              : CampusKey Mobile & Web
--------------------------------------------------

SECURITY REQUIREMENT:
For your security, you are required to change your temporary password upon first login and complete two-factor authentication (2FA).

--------------------------------------------------
ACADEMIC FYP ENGINEERING SHOWCASE
Project: CampusKey (DUID) — Digital University ID Platform
Developed by: Kajal Lohana (Reg: 2380111) · BS Computer Science
University · Faculty of Computing & Engineering
==================================================
""";

        var html = $"""
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light">
    <title>University · Account Provisioned</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F0F4FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0B1B33;-webkit-font-smoothing:antialiased;">
    
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F0F4FA;padding:40px 12px;">
      <tr>
        <td align="center">
          
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;background-color:#ffffff;border-radius:18px;border:1px solid #DDE5F0;overflow:hidden;box-shadow:0 12px 36px rgba(10,42,102,0.08);">
            
            <tr>
              <td style="height:5px;background:linear-gradient(90deg, #0A2A66 0%, #1D5FE0 50%, #3B82F6 100%);"></td>
            </tr>

            <!-- Header -->
            <tr>
              <td style="padding:28px 34px 22px;background:#0A2A66;color:#ffffff;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td valign="middle" align="left">
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                        <tr>
                          <td style="width:44px;height:44px;background:linear-gradient(135deg, #1D5FE0 0%, #0A2A66 100%);border:2px solid #6C9BF2;border-radius:12px;text-align:center;vertical-align:middle;color:#ffffff;font-weight:900;font-size:20px;letter-spacing:1px;box-shadow:0 4px 12px rgba(0,0,0,0.25);">
                            U
                          </td>
                          <td style="padding-left:14px;vertical-align:middle;">
                            <span style="font-size:17px;font-weight:900;color:#ffffff;letter-spacing:0.8px;display:block;line-height:1.2;text-transform:uppercase;">UNIVERSITY</span>
                            <span style="font-size:11px;font-weight:700;color:#94B8F7;letter-spacing:1.2px;text-transform:uppercase;display:block;margin-top:2px;">Official Credentials Vault &bull; CampusKey DUID</span>
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td valign="middle" align="right">
                      <span style="display:inline-block;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.25);padding:5px 12px;border-radius:20px;font-size:10px;font-weight:800;letter-spacing:1px;color:#ffffff;text-transform:uppercase;">
                        {titleRole.ToUpper()}
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Content -->
            <tr>
              <td style="padding:34px 34px 28px;">
                
                <h1 style="font-size:22px;font-weight:900;color:#0A2A66;margin:0 0 10px;letter-spacing:-0.4px;line-height:1.3;">
                  Account Credentials Issued
                </h1>
                
                <p style="font-size:14px;line-height:1.6;color:#475569;margin:0 0 24px;">
                  Dear <strong style="color:#0A2A66;">{safeName}</strong>,<br>
                  {introText} Use the authorized credentials below to log in:
                </p>

                <!-- Credentials Card -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F5F8FD;border:1.5px solid #CBDCF5;border-radius:14px;margin:0 0 26px;">
                  <tr>
                    <td style="padding:22px;">
                      
                      <div style="font-size:11px;font-weight:800;letter-spacing:1px;color:#1D5FE0;text-transform:uppercase;margin-bottom:12px;">
                        Authorized Access Credentials
                      </div>

                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid #D5E2F5;border-radius:10px;font-size:14px;overflow:hidden;">
                        <tr>
                          <td style="padding:12px 16px;color:#64748b;font-weight:600;background:#F8FAFC;border-bottom:1px solid #E2E8F0;width:40%;">
                            Username / Reg No
                          </td>
                          <td style="padding:12px 16px;color:#0A2A66;font-weight:900;border-bottom:1px solid #E2E8F0;font-family:'SF Mono',Consolas,monospace;font-size:16px;">
                            {safeUsername}
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:12px 16px;color:#64748b;font-weight:600;background:#F8FAFC;">
                            Temporary Password
                          </td>
                          <td style="padding:12px 16px;color:#1749B8;font-weight:900;font-family:'SF Mono',Consolas,monospace;font-size:16px;">
                            {safePassword}
                          </td>
                        </tr>
                      </table>

                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FFF9EB;border-left:4px solid #F59E0B;border-radius:4px;margin:0 0 24px;">
                  <tr>
                    <td style="padding:12px 16px;font-size:12px;line-height:1.5;color:#8A5A00;">
                      <strong style="color:#78350F;">Mandatory Security Step:</strong> You will be prompted to replace this temporary password with a new personal password on your first sign-in.
                    </td>
                  </tr>
                </table>

                <!-- Academic FYP Project Showcase Card for Evaluation Panel -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:linear-gradient(135deg, #0A2A66 0%, #1749B8 100%);border-radius:12px;margin:0 0 16px;color:#ffffff;box-shadow:0 4px 14px rgba(10,42,102,0.15);">
                  <tr>
                    <td style="padding:18px 20px;">
                      <div style="font-size:10px;font-weight:800;letter-spacing:1.5px;color:#94B8F7;text-transform:uppercase;margin-bottom:6px;">
                        &bull; ACADEMIC FYP ENGINEERING SHOWCASE &bull;
                      </div>
                      <div style="font-size:14px;font-weight:800;color:#ffffff;line-height:1.3;margin-bottom:4px;">
                        CampusKey (DUID) &mdash; Digital University ID Platform
                      </div>
                      <div style="font-size:11px;color:#E0ECFD;line-height:1.5;">
                        Developed by <strong>Kajal Lohana (Reg: 2380111)</strong> &bull; BS Computer Science<br>
                        Engineered with ASP.NET Core 8 &bull; SQL Server &bull; Biometric AI &bull; React Native
                      </div>
                    </td>
                  </tr>
                </table>

              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:22px 34px;font-size:11px;line-height:1.6;color:#64748B;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td>
                      <strong style="color:#0A2A66;font-size:12px;">UNIVERSITY</strong> &bull; Smart Campus Operations<br>
                      <span style="color:#94A3B8;">Official Automated Authentication Relay &bull; Do not reply to this email</span>
                    </td>
                    <td align="right" valign="middle">
                      <span style="display:inline-block;background-color:#146C4E;color:#ffffff;font-size:10px;font-weight:800;padding:5px 10px;border-radius:6px;letter-spacing:0.8px;text-transform:uppercase;">
                        &check; ENCRYPTED &bull; SSL
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

          </table>

        </td>
      </tr>
    </table>

  </body>
</html>
""";

        return new EmailMessage(
            toAddress,
            fullName,
            isStaff ? "[CampusKey] Staff Account Ready" : "[CampusKey] Student Account Approved",
            text,
            html);
    }
}
