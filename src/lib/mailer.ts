import nodemailer from "nodemailer";
import { getSmtpConfig } from "@/lib/settings";
import { escapeHtml } from "@/lib/security";

async function getTransporter() {
  const smtp = await getSmtpConfig();
  if (!smtp.isConfigured) {
    return null;
  }

  return {
    from: smtp.from,
    transporter: nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    }),
  };
}

function getAppUrl() {
  const url = process.env.NEXTAUTH_URL || "http://localhost:3000";
  return url.replace(/\/+$/, "");
}

/**
 * Mengirim email verifikasi akun pengguna baru
 */
export async function sendVerificationEmail(
  toEmail: string,
  name: string,
  token: string
): Promise<void> {
  const verifyLink = `${getAppUrl()}/verify-email?token=${token}`;
  const mailClient = await getTransporter();

  if (!mailClient) {
    console.log("====================================================");
    console.log(`[DEV MODE - SMTP NOT CONFIGURED]`);
    console.log(`Verifikasi Email untuk: ${toEmail} (${name})`);
    console.log(`Klik link verifikasi ini: ${verifyLink}`);
    console.log("====================================================");
    return;
  }

  try {
    await mailClient.transporter.sendMail({
      from: mailClient.from,
      to: toEmail,
      subject: "Aktivasi Akun - THI Connect (YPI Tunas Harapan Ilahi)",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #005929; margin-top: 0;">Aktivasi Akun Pengguna</h2>
          <p>Assalamu'alaikum Wr. Wb. <strong>${escapeHtml(name)}</strong>,</p>
          <p>Akun Anda di <strong>THI Connect — YPI Tunas Harapan Ilahi</strong> telah dibuat.</p>
          <p>Silakan klik tombol berikut untuk memverifikasi kepemilikan email dan mengaktifkan akun Anda:</p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${verifyLink}" style="background-color: #005929; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Aktivasi Akun Saya</a>
          </div>
          <p style="color: #64748b; font-size: 13px;">Tautan ini berlaku selama 24 jam. Jika Anda tidak merasa mendaftar, abaikan pesan ini.</p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">THI Connect &bull; YPI Tunas Harapan Ilahi</p>
        </div>
      `,
    });
  } catch (error) {
    console.error("Gagal mengirim email verifikasi:", error);
  }
}

/**
 * Mengirim email reset kata sandi (Lupa Kata Sandi)
 */
export async function sendPasswordResetEmail(
  toEmail: string,
  name: string,
  token: string,
  baseUrl?: string
): Promise<boolean> {
  const origin = (baseUrl || getAppUrl()).replace(/\/+$/, "");
  const resetLink = `${origin}/reset-password?token=${token}`;
  const mailClient = await getTransporter();

  if (!mailClient) {
    console.log("====================================================");
    console.log(`[DEV MODE - SMTP NOT CONFIGURED]`);
    console.log(`Reset Password untuk: ${toEmail} (${name})`);
    console.log(`Link Reset Password: ${resetLink}`);
    console.log("====================================================");
    return false;
  }

  await mailClient.transporter.sendMail({
    from: mailClient.from,
    to: toEmail,
    subject: "Reset Kata Sandi - THI Connect (YPI Tunas Harapan Ilahi)",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #005929; margin-top: 0;">Permintaan Reset Kata Sandi</h2>
        <p>Assalamu'alaikum Wr. Wb. <strong>${escapeHtml(name)}</strong>,</p>
        <p>Kami menerima permintaan untuk mengatur ulang kata sandi akun <strong>THI Connect</strong> Anda.</p>
        <p>Klik tombol berikut untuk membuat kata sandi baru:</p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${resetLink}" style="background-color: #005929; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Atur Ulang Kata Sandi</a>
        </div>
        <p style="color: #64748b; font-size: 12px;">Atau salin tautan berikut ke browser Anda:<br/><a href="${resetLink}" style="color: #087A50;">${resetLink}</a></p>
        <p style="color: #64748b; font-size: 13px;">Tautan ini hanya berlaku selama <strong>1 jam</strong>. Jika Anda tidak meminta reset kata sandi, silakan abaikan email ini.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #94a3b8; text-align: center;">THI Connect &bull; YPI Tunas Harapan Ilahi</p>
      </div>
    `,
  });

  return true;
}

/**
 * Mengirim email notifikasi penugasan dokumen oleh Superadmin
 */
export async function sendDocumentAssignedEmail(
  toEmail: string,
  recipientName: string,
  documentTitle: string,
  documentNumber: string,
  assignedByName: string
): Promise<void> {
  const docLink = `${getAppUrl()}/dashboard/documents`;
  const mailClient = await getTransporter();

  if (!mailClient) {
    console.log(`[DEV MODE] Notifikasi Penugasan Dokumen dikirim ke: ${toEmail} (${documentTitle})`);
    return;
  }

  try {
    await mailClient.transporter.sendMail({
      from: mailClient.from,
      to: toEmail,
      subject: `Dokumen Baru Ditujukan Kepada Anda: ${documentNumber}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #005929; margin-top: 0;">Pemberitahuan Dokumen Baru</h2>
          <p>Yth. <strong>${escapeHtml(recipientName)}</strong>,</p>
          <p>Superadmin (<strong>${escapeHtml(assignedByName)}</strong>) telah menugaskan dan memberikan akses dokumen resmi kepada Anda:</p>
          <div style="background-color: #f8fafc; padding: 16px; border-left: 4px solid #005929; border-radius: 4px; margin: 20px 0;">
            <p style="margin: 4px 0;"><strong>Nomor Surat/Dokumen:</strong> ${escapeHtml(documentNumber)}</p>
            <p style="margin: 4px 0;"><strong>Judul:</strong> ${escapeHtml(documentTitle)}</p>
          </div>
          <p>Silakan buka portal aplikasi dan klik tombol <strong>"Tandai Telah Diterima"</strong> sebagai bukti konfirmasi penerimaan berkas.</p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${docLink}" style="background-color: #005929; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Buka & Tandai Dokumen</a>
          </div>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">THI Connect &bull; YPI Tunas Harapan Ilahi</p>
        </div>
      `,
    });
  } catch (error) {
    console.error("Gagal mengirim email notifikasi penugasan:", error);
  }
}

/**
 * Mengirim email notifikasi permintaan approval dokumen baru yang masuk
 */
export async function sendApprovalRequestEmail(
  toEmail: string,
  recipientName: string,
  documentTitle: string,
  documentNumber: string,
  submittedByName: string,
  stepName: string
): Promise<void> {
  const approvalLink = `${getAppUrl()}/dashboard/documents?status=IN_REVIEW`;
  const mailClient = await getTransporter();

  if (!mailClient) {
    console.log(`[DEV MODE] Notifikasi Approval Baru ke: ${toEmail} (${documentNumber})`);
    return;
  }

  try {
    await mailClient.transporter.sendMail({
      from: mailClient.from,
      to: toEmail,
      subject: `[Permintaan Approval] ${documentNumber} - ${documentTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
          <h2 style="color: #005929; margin-top: 0;">Permintaan Persetujuan Dokumen Baru</h2>
          <p>Assalamu'alaikum Wr. Wb. <strong>${escapeHtml(recipientName)}</strong>,</p>
          <p><strong>${escapeHtml(submittedByName)}</strong> telah mengajukan dokumen berikut untuk persetujuan Anda (<strong>${escapeHtml(stepName)}</strong>):</p>
          <div style="background-color: #f5f7f6; padding: 16px; border-left: 4px solid #D6AD50; border-radius: 6px; margin: 20px 0;">
            <p style="margin: 4px 0;"><strong>Nomor Dokumen:</strong> ${escapeHtml(documentNumber)}</p>
            <p style="margin: 4px 0;"><strong>Judul:</strong> ${escapeHtml(documentTitle)}</p>
            <p style="margin: 4px 0;"><strong>Peran Penyetuju:</strong> ${escapeHtml(stepName)}</p>
          </div>
          <p>Silakan tinjau berkas dan berikan persetujuan atau catatan Anda melalui portal THI Connect:</p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${approvalLink}" style="background-color: #005929; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Tinjau &amp; Proses Approval</a>
          </div>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">THI Connect &bull; YPI Tunas Harapan Ilahi</p>
        </div>
      `,
    });
  } catch (error) {
    console.error(`Gagal mengirim email approval ke ${toEmail}:`, error);
  }
}

/**
 * Mengirim email uji coba SMTP dari halaman Pengaturan Superadmin
 */
export async function sendTestSmtpEmail(toEmail: string): Promise<void> {
  const mailClient = await getTransporter();
  if (!mailClient) {
    throw new Error("Konfigurasi SMTP Gmail belum lengkap (Email Pengirim & App Password wajib diisi).");
  }

  await mailClient.transporter.verify();
  await mailClient.transporter.sendMail({
    from: mailClient.from,
    to: toEmail,
    subject: "Uji Koneksi SMTP Gmail - THI Connect",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #005929; margin-top: 0;">Koneksi SMTP Gmail Berhasil!</h2>
        <p>Email ini adalah uji coba otomatis dari <strong>THI Connect</strong>.</p>
        <p>Fitur <strong>Lupa Kata Sandi</strong> dan <strong>Notifikasi Email Approval Masuk</strong> siap digunakan.</p>
      </div>
    `,
  });
}
