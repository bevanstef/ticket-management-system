import os
import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

# Gmail SMTP configuration from environment
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "465"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")  # Google App Password
SMTP_FROM = os.getenv("SMTP_FROM") or SMTP_USER


def send_password_reset_code(to_email: str, username: str, code: str) -> bool:
    """Send a 6-digit password reset verification code via Gmail SMTP."""
    subject = "Your Ticketz Password Reset Code"

    html_content = f"""
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>Password Reset Code</title>
      <style>
        body {{
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          background-color: #08111d;
          color: #f1f5f9;
          margin: 0;
          padding: 30px 15px;
        }}
        .card {{
          max-width: 480px;
          margin: 0 auto;
          background: #0f1d30;
          border: 1px solid rgba(56, 189, 248, 0.25);
          border-radius: 16px;
          padding: 32px 24px;
          text-align: center;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5);
        }}
        .logo-title {{
          font-size: 24px;
          font-weight: 800;
          color: #38bdf8;
          margin-bottom: 20px;
        }}
        h2 {{
          font-size: 20px;
          color: #ffffff;
          margin-bottom: 12px;
        }}
        p {{
          color: #94a3b8;
          font-size: 14px;
          line-height: 1.6;
          margin-bottom: 24px;
        }}
        .code-box {{
          display: inline-block;
          background: rgba(56, 189, 248, 0.12);
          border: 2px dashed rgba(56, 189, 248, 0.5);
          color: #38bdf8;
          font-size: 32px;
          font-weight: 800;
          letter-spacing: 8px;
          padding: 14px 28px;
          border-radius: 12px;
          margin: 10px 0 24px 0;
        }}
        .footer {{
          margin-top: 24px;
          font-size: 12px;
          color: #64748b;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          padding-top: 16px;
        }}
      </style>
    </head>
    <body>
      <div class="card">
        <div class="logo-title">🎟️ Ticketz Sri Lanka</div>
        <h2>Password Reset Verification</h2>
        <p>Hi <strong>{username}</strong>,</p>
        <p>Use the 6-digit verification code below to reset your password. This code expires in 10 minutes.</p>
        <div class="code-box">{code}</div>
        <p class="footer">
          If you didn't request a password reset, you can safely ignore this email.
        </p>
      </div>
    </body>
    </html>
    """

    if SMTP_USER and SMTP_PASSWORD:
        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = f"Ticketz Sri Lanka <{SMTP_FROM}>"
            msg["To"] = to_email

            part_text = MIMEText(f"Your Ticketz password reset code is: {code} (expires in 10 minutes)", "plain")
            part_html = MIMEText(html_content, "html")
            msg.attach(part_text)
            msg.attach(part_html)

            if SMTP_PORT == 465:
                with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=15) as server:
                    server.login(SMTP_USER, SMTP_PASSWORD)
                    server.sendmail(SMTP_FROM, [to_email], msg.as_string())
            else:
                with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
                    server.starttls()
                    server.login(SMTP_USER, SMTP_PASSWORD)
                    server.sendmail(SMTP_FROM, [to_email], msg.as_string())

            logger.info(f"Password reset code sent via Gmail SMTP to {to_email}")
            return True
        except Exception as e:
            logger.error(f"Failed to send email via Gmail SMTP to {to_email}: {e}")

    print("\n" + "=" * 65)
    print("📧 [GMAIL SMTP - PASSWORD RESET CODE]")
    print(f"To: {to_email}")
    print(f"User: {username}")
    print(f"🔑 Reset Code: {code}")
    print("=" * 65 + "\n")
    return True
