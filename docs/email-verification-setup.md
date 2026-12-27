# Free User Email Verification & Custom SMTP Setup (`fixlanka.com`)

FixLanka's Workspace Portal (`/account/`) supports **dual 6-digit OTP code + one-click confirmation link** email verification and password recovery at **\$0/month** using Supabase Auth paired with a free Custom SMTP provider.

---

## 1. Run the Database Migration
In your **Supabase SQL Editor**, run:
- `supabase/migrations/004_email_verification.sql`

This adds `email_verified` and `email_verified_at` to `public.user_profiles`, backfills existing users, and installs an `after update on auth.users` trigger so user verification badges update automatically in `/account/` and `/admin/`.

---

## 2. Connect a Free Custom SMTP Relay (\$0/month)

> **Why?** Supabase's default built-in mailer only sends to project team members (~2 emails/hr). Connecting **Resend** or **Brevo** unlocks public user verification from `noreply@fixlanka.com` for free.

### Option A (Recommended): Resend Free Tier — 3,000 emails/mo (100/day)
1. Create a free account at [resend.com](https://resend.com/).
2. Go to **Domains → Add Domain** and enter `fixlanka.com` (or `mail.fixlanka.com`).
3. Add the **3 DNS records** (DKIM + SPF TXT/MX) shown by Resend to your `fixlanka.com` DNS provider and click **Verify**.
4. Go to **API Keys → Create API Key** (Sending access for `fixlanka.com`) and copy the `re_...` key.
5. In **Supabase Dashboard → Authentication → SMTP Settings** (or **Project Settings → Authentication → SMTP Settings**), toggle **Enable Custom SMTP** ON:
   - **Sender email**: `noreply@fixlanka.com`
   - **Sender name**: `FixLanka Tools`
   - **Host**: `smtp.resend.com`
   - **Port**: `465` (SSL) or `587` (STARTTLS)
   - **Username**: `resend`
   - **Password**: `re_YOUR_RESEND_API_KEY`

### Option B (Higher Daily Volume): Brevo Free Tier — 300 emails/day (~9,000/mo)
1. Create a free account at [brevo.com](https://www.brevo.com/).
2. Verify `fixlanka.com` under **Senders, Domains & Dedicated IPs → Domains**.
3. Copy your SMTP credentials under **SMTP & API → SMTP**:
   - **Host**: `smtp-relay.brevo.com`
   - **Port**: `587`
   - **Username**: Your Brevo SMTP login (`...@smtp-brevo.com`)
   - **Password**: Your Brevo SMTP Master Key

---

## 3. Configure Supabase Auth URLs & Confirm Email
1. In **Supabase → Authentication → Providers → Email**:
   - Ensure **Enable Email provider** is **ON**.
   - Ensure **Confirm email** is **ON**.
2. In **Supabase → Authentication → URL Configuration**:
   - **Site URL**: `https://fixlanka.com`
   - **Redirect URLs** (add both):
     - `https://fixlanka.com/account/**`
     - `http://localhost:4321/account/**`

---

## 4. Paste Branded FixLanka HTML Email Templates

Go to **Supabase → Authentication → Email Templates** and paste the templates below so users receive **both** the 6-digit OTP code (`{{ .Token }}`) and the one-click verification link!

### Template 1: Confirm Signup
- **Subject**: `Verify your FixLanka Workspace ({{ .Token }})`
- **Body (Source HTML)**:
```html
<div style="background-color:#141715;color:#e9ece7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:32px 16px;">
  <div style="max-width:520px;margin:0 auto;background-color:#191d1a;border:1px solid rgba(233,236,231,0.12);border-radius:16px;padding:32px;">
    <div style="font-size:18px;font-weight:700;letter-spacing:0.06em;margin-bottom:4px;">
      FIX<span style="color:#b2d680;">L</span>ANKA
    </div>
    <div style="font-size:10px;letter-spacing:0.16em;text-transform:uppercase;color:#848c83;margin-bottom:24px;">
      TOOLS THAT STAY ON DEVICE
    </div>

    <h1 style="font-size:20px;font-weight:600;margin:0 0 12px;color:#e9ece7;">
      Confirm your email address
    </h1>
    <p style="font-size:14px;line-height:1.6;color:#aab2a8;margin:0 0 20px;">
      Enter this 6-digit verification code in your open FixLanka Workspace tab, or click the button below to verify immediately:
    </p>

    <div style="background-color:#101211;border:1px solid rgba(178,214,128,0.35);border-radius:12px;padding:16px;text-align:center;margin-bottom:20px;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#848c83;margin-bottom:6px;">
        Verification Code
      </div>
      <div style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:0.3em;color:#b2d680;">
        {{ .Token }}
      </div>
    </div>

    <div style="text-align:center;margin:24px 0;">
      <a href="{{ .SiteURL }}/account/?token_hash={{ .TokenHash }}&type=email"
         style="display:inline-block;background-color:#b2d680;color:#101211;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;text-decoration:none;padding:12px 24px;border-radius:999px;">
        Verify Email &amp; Open Workspace
      </a>
    </div>

    <p style="font-size:12px;line-height:1.5;color:#848c83;margin:24px 0 0;border-top:1px solid rgba(233,236,231,0.08);padding-top:16px;">
      If you did not request a FixLanka Workspace account, you can safely ignore this email. Remember: all FixLanka utilities run 100% locally in your browser with zero file uploads.
    </p>
  </div>
</div>
```

### Template 2: Reset Password
- **Subject**: `Reset your FixLanka Workspace password`
- **Body (Source HTML)**:
```html
<div style="background-color:#141715;color:#e9ece7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:32px 16px;">
  <div style="max-width:520px;margin:0 auto;background-color:#191d1a;border:1px solid rgba(233,236,231,0.12);border-radius:16px;padding:32px;">
    <div style="font-size:18px;font-weight:700;letter-spacing:0.06em;margin-bottom:20px;">
      FIX<span style="color:#b2d680;">L</span>ANKA
    </div>

    <h1 style="font-size:20px;font-weight:600;margin:0 0 12px;color:#e9ece7;">
      Reset your password
    </h1>
    <p style="font-size:14px;line-height:1.6;color:#aab2a8;margin:0 0 24px;">
      Click the button below to choose a new password for your FixLanka Workspace account:
    </p>

    <div style="text-align:center;margin:24px 0;">
      <a href="{{ .SiteURL }}/account/?token_hash={{ .TokenHash }}&type=recovery"
         style="display:inline-block;background-color:#b2d680;color:#101211;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;text-decoration:none;padding:12px 24px;border-radius:999px;">
        Set New Password
      </a>
    </div>

    <p style="font-size:12px;line-height:1.5;color:#848c83;margin:24px 0 0;border-top:1px solid rgba(233,236,231,0.08);padding-top:16px;">
      If you didn't request a password reset, no changes have been made to your account.
    </p>
  </div>
</div>
```
