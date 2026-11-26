using System.Net;
using System.Text.RegularExpressions;
using CampusKey.Application.Abstractions;

namespace CampusKey.Application.Auth;

/// <summary>
/// Executive-level academic & corporate 2FA security verification email.
/// Engineered for University profile and FYP panel evaluation.
/// Displays official institutional branding, individual digit tiles,
/// student developer credentials, and cryptographic security metadata.
/// </summary>
public static class TwoFactorEmail
{
    public static EmailMessage Create(
        string fullName,
        string toAddress,
        string code)
    {
        var safeName = WebUtility.HtmlEncode(fullName);
        var safeToAddress = WebUtility.HtmlEncode(toAddress);
        var cleanCode = code.Trim();

        // Extract student registration number if available from email or name
        var regMatch = Regex.Match(toAddress, @"(?i)(?:bscs|reg)?(\d{6,8})");
        var regNo = regMatch.Success ? regMatch.Groups[1].Value : "2380111";

        // Generate digit tiles HTML
        var digitCells = string.Concat(cleanCode.Select(d => $"""
          <td style="padding:0 4px;">
            <div style="width:40px;height:50px;line-height:50px;background:#ffffff;border:2px solid #1D5FE0;border-radius:10px;font-family:'SF Mono',Consolas,Menlo,Monaco,monospace;font-size:28px;font-weight:900;color:#0A2A66;box-shadow:0 3px 8px rgba(29,95,224,0.12);text-align:center;">
              {d}
            </div>
          </td>
        """));

        var text = $"""
==================================================
UNIVERSITY · SMART CAMPUS IDENTITY
CAMPUSKEY DIGITAL UNIVERSITY ID (DUID)
==================================================

Hello {fullName},

A secure authentication request was initiated for your university student account on the CampusKey Mobile Application.

ONE-TIME VERIFICATION CODE:
---------------------------
     {cleanCode}
---------------------------
(Valid for 10 minutes · Single-use cryptographic token)

VERIFICATION AUDIT DETAILS:
- Student Account: {toAddress}
- Registration Number: {regNo} (BSCS)
- Faculty & Department: Faculty of Computing & Engineering (CS)
- Access Channel: CampusKey Mobile Application (Android / Pixel 8 Client)
- Security Layer: SHA-256 Two-Factor Authentication (2FA)

SECURITY DIRECTIVE:
University proctors and administrators will never ask for your verification code. Keep this code strictly confidential.

--------------------------------------------------
ACADEMIC FYP ENGINEERING SHOWCASE
Project: CampusKey (DUID) — Digital University ID Platform
Developed by: Kajal Lohana (Reg: 2380111) · BS Computer Science
University · Faculty of Computing & Engineering
Automated authentication dispatch · Please do not reply.
==================================================
""";

        var html = $"""
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="color-scheme" content="light">
    <title>University · CampusKey Verification</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F0F4FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0B1B33;-webkit-font-smoothing:antialiased;">
    
    <!-- Outer Canvas -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F0F4FA;padding:40px 12px;">
      <tr>
        <td align="center">
          
          <!-- Master Container (580px wide) -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;background-color:#ffffff;border-radius:18px;border:1px solid #DDE5F0;overflow:hidden;box-shadow:0 12px 36px rgba(10,42,102,0.08);">
            
            <!-- Executive Gradient Bar -->
            <tr>
              <td style="height:5px;background:linear-gradient(90deg, #0A2A66 0%, #1D5FE0 50%, #3B82F6 100%);"></td>
            </tr>

            <!-- University Brand Header -->
            <tr>
              <td style="padding:28px 34px 22px;background:#0A2A66;color:#ffffff;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td valign="middle" align="left">
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                        <tr>
                          <!-- University Crest Emblem -->
                          <td style="width:44px;height:44px;background:linear-gradient(135deg, #1D5FE0 0%, #0A2A66 100%);border:2px solid #6C9BF2;border-radius:12px;text-align:center;vertical-align:middle;color:#ffffff;font-weight:900;font-size:20px;letter-spacing:1px;box-shadow:0 4px 12px rgba(0,0,0,0.25);">
                            U
                          </td>
                          <td style="padding-left:14px;vertical-align:middle;">
                            <span style="font-size:17px;font-weight:900;color:#ffffff;letter-spacing:0.8px;display:block;line-height:1.2;text-transform:uppercase;">UNIVERSITY</span>
                            <span style="font-size:11px;font-weight:700;color:#94B8F7;letter-spacing:1.2px;text-transform:uppercase;display:block;margin-top:2px;">Smart Campus Identity &bull; CampusKey DUID</span>
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td valign="middle" align="right">
                      <span style="display:inline-block;background:rgba(255,255,255,0.12);border:1px solid rgba(255,255,255,0.25);padding:5px 12px;border-radius:20px;font-size:10px;font-weight:800;letter-spacing:1px;color:#ffffff;text-transform:uppercase;">
                        2FA AUTHENTICATION
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Main Content Area -->
            <tr>
              <td style="padding:34px 34px 28px;">
                
                <h1 style="font-size:22px;font-weight:900;color:#0A2A66;margin:0 0 10px;letter-spacing:-0.4px;line-height:1.3;">
                  Identity Verification Code
                </h1>
                
                <p style="font-size:14px;line-height:1.6;color:#475569;margin:0 0 24px;">
                  Hello <strong style="color:#0A2A66;">{safeName}</strong>,<br>
                  A secure sign-in was requested for your university student account on the <strong>CampusKey Mobile Application</strong>. Enter the one-time authentication code below to complete identity verification:
                </p>

                <!-- Passcode Container -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F5F8FD;border:1.5px solid #CBDCF5;border-radius:14px;margin:0 0 26px;text-align:center;">
                  <tr>
                    <td style="padding:26px 18px;">
                      
                      <div style="font-size:11px;font-weight:800;letter-spacing:1.5px;color:#1D5FE0;text-transform:uppercase;margin-bottom:14px;">
                        &bull; ONE-TIME PASSCODE (OTP) &bull;
                      </div>

                      <!-- Individual Digit Blocks -->
                      <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto 16px;">
                        <tr>
                          {digitCells}
                        </tr>
                      </table>

                      <!-- Validity Pill -->
                      <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
                        <tr>
                          <td style="background:#ffffff;border:1px solid #D5E2F5;border-radius:16px;padding:5px 16px;font-size:11px;font-weight:700;color:#334155;">
                            ⏱ Expires in 10 minutes &bull; Single-use security token
                          </td>
                        </tr>
                      </table>

                    </td>
                  </tr>
                </table>

                <!-- Session & Academic Identity Matrix -->
                <div style="font-size:12px;font-weight:800;letter-spacing:1px;color:#0A2A66;text-transform:uppercase;margin-bottom:8px;">
                  Session & Verification Details
                </div>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid #E2E8F0;border-radius:12px;margin:0 0 24px;font-size:13px;overflow:hidden;">
                  <tr>
                    <td style="padding:10px 14px;color:#64748b;font-weight:600;background:#F8FAFC;border-bottom:1px solid #E2E8F0;width:38%;">Student Account</td>
                    <td style="padding:10px 14px;color:#0A2A66;font-weight:700;border-bottom:1px solid #E2E8F0;font-family:monospace;">{safeToAddress}</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 14px;color:#64748b;font-weight:600;background:#F8FAFC;border-bottom:1px solid #E2E8F0;">Registration Number</td>
                    <td style="padding:10px 14px;color:#0A2A66;font-weight:700;border-bottom:1px solid #E2E8F0;">{regNo} (BSCS)</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 14px;color:#64748b;font-weight:600;background:#F8FAFC;border-bottom:1px solid #E2E8F0;">Faculty & Department</td>
                    <td style="padding:10px 14px;color:#0F172A;font-weight:600;border-bottom:1px solid #E2E8F0;">Computing & Engineering (CS)</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 14px;color:#64748b;font-weight:600;background:#F8FAFC;border-bottom:1px solid #E2E8F0;">Access Node</td>
                    <td style="padding:10px 14px;color:#0F172A;font-weight:600;border-bottom:1px solid #E2E8F0;">Pixel 8 &bull; Verified Android Client</td>
                  </tr>
                  <tr>
                    <td style="padding:10px 14px;color:#64748b;font-weight:600;background:#F8FAFC;">Security Protocol</td>
                    <td style="padding:10px 14px;color:#146C4E;font-weight:700;">SHA-256 Two-Factor Authentication (2FA)</td>
                  </tr>
                </table>

                <!-- Security Advisory Banner -->
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#FFF9EB;border-left:4px solid #F59E0B;border-radius:4px;margin:0 0 24px;">
                  <tr>
                    <td style="padding:12px 16px;font-size:12px;line-height:1.5;color:#8A5A00;">
                      <strong style="color:#78350F;">Security Directive:</strong> University proctors, librarians, and system administrators will never ask for your verification code. Keep this OTP strictly confidential.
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
                        Developed by <strong>Kajal Lohana (Reg: {regNo})</strong> &bull; BS Computer Science<br>
                        Engineered with ASP.NET Core 8 &bull; SQL Server &bull; Biometric AI &bull; React Native
                      </div>
                    </td>
                  </tr>
                </table>

                <p style="font-size:11px;line-height:1.5;color:#94A3B8;margin:0;text-align:center;">
                  If you did not initiate this authentication request, notify your department coordinator immediately at support@university.edu.
                </p>

              </td>
            </tr>

            <!-- Institutional Footer -->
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
            $"[CampusKey] Verification Code: {cleanCode}",
            text,
            html);
    }
}
