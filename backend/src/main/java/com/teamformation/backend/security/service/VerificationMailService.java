package com.teamformation.backend.security.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;

/**
 * Sends the email verification link through Spring's mail support. SMTP
 * coordinates come from environment variables through {@code spring.mail.*};
 * the visible sender and base URL come from {@code MAIL_FROM} and
 * {@code APP_BASE_URL}.
 */
@Service
public class VerificationMailService {

    private final JavaMailSender mailSender;
    private final String mailFrom;
    private final String appBaseUrl;

    public VerificationMailService(
            JavaMailSender mailSender,
            @Value("${MAIL_FROM:${spring.mail.username}}") String mailFrom,
            @Value("${APP_BASE_URL:http://localhost:8081}") String appBaseUrl) {
        this.mailSender = mailSender;
        this.mailFrom = mailFrom;
        this.appBaseUrl = appBaseUrl.replaceAll("/+$", "");
    }

    public void sendVerificationEmail(String recipient, String fullName, String rawToken) {
        String link = appBaseUrl + "/api/v1/auth/verify-email?token=" + rawToken;
        MimeMessage message = mailSender.createMimeMessage();
        try {
            MimeMessageHelper helper = new MimeMessageHelper(message, StandardCharsets.UTF_8.name());
            helper.setFrom(mailFrom, "SkillMatch");
            helper.setTo(recipient);
            helper.setSubject("Verify your SkillMatch student account");
            helper.setText(verificationHtml(fullName, link), true);
        } catch (MessagingException | UnsupportedEncodingException ex) {
            throw new MailPreparationException("Could not prepare verification email", ex);
        }
        mailSender.send(message);
    }

    private String verificationHtml(String fullName, String link) {
        return """
                <!doctype html>
                <html lang="en">
                <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
                <body style="margin:0;background:#f4f2fa;color:#29233a;font-family:Arial,Helvetica,sans-serif;">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="background:#f4f2fa;">
                    <tr><td align="center" style="padding:32px 16px;">
                      <table role="presentation" width="100%%" cellspacing="0" cellpadding="0"
                             style="max-width:520px;background:#ffffff;border:1px solid #ddd8e9;border-radius:16px;">
                        <tr><td align="left" style="padding:28px 28px 16px;">
                          <p style="margin:0;color:#5937a7;font-size:17px;font-weight:bold;">SkillMatch</p>
                        </td></tr>
                        <tr><td align="left" style="padding:8px 28px 28px;">
                          <h1 style="margin:0 0 20px;font-size:27px;line-height:1.2;color:#211831;">Verify your email</h1>
                          <p style="margin:0 0 8px;font-size:16px;line-height:1.5;">Hello %s,</p>
                          <p style="margin:0 0 24px;font-size:16px;line-height:1.5;">Confirm your email address to activate your student account.</p>
                          <a href="%s" style="display:inline-block;background:#5937a7;color:#ffffff;border:1px solid #5937a7;border-radius:8px;padding:14px 22px;font-size:16px;font-weight:bold;text-decoration:none;">Verify my email</a>
                          <p style="margin:18px 0 0;color:#625c70;font-size:14px;line-height:1.5;">This button works once and expires in 24 hours.</p>
                        </td></tr>
                        <tr><td align="left" style="padding:16px 28px;border-top:1px solid #e9e5ef;color:#625c70;font-size:13px;line-height:1.5;">
                          If you didn’t create this account, you can ignore this email.
                        </td></tr>
                      </table>
                    </td></tr>
                  </table>
                </body></html>
                """.formatted(HtmlUtils.htmlEscape(fullName), HtmlUtils.htmlEscape(link));
    }
}
