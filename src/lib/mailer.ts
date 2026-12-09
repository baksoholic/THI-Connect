import nodemailer from "nodemailer";

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

/**
 * Mengirim email verifikasi akun pengguna baru
 */
export async function sendVerificationEmail(
  toEmail: string,
  name: string,
  token: string
): Promise<void> {
  const appUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
  const verifyLink = `${appUrl}/verify-email?token=${token}`;

  const transporter = getTransporter();

  if (!transporter) {
    console.log("====================================================");
    console.log(`[DEV MODE - SMTP NOT CONFIGURED]`);
    console.log(`Verifikasi Email untuk: ${toEmail} (${name})`);
    console.log(`Klik link verifikasi ini: ${verifyLink}`);
    console.log("====================================================");
    return;
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || '"YPI Tunas Harapan Ilahi" <noreply@tunasharapanilahi.sch.id>',
      to: toEmail,
      subject: "Aktivasi Akun - Sistem Persuratan & Laporan YPI Tunas Harapan Ilahi",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #047857; margin-top: 0;">Aktivasi Akun Pengguna</h2>
          <p>Assalamu'alaikum Wr. Wb. <strong>${name}</strong>,</p>
          <p>Akun Anda di <strong>Sistem Informasi Persuratan dan Laporan YPI Tunas Harapan Ilahi</strong> telah dibuat.</p>
          <p>Silakan klik tombol berikut untuk memverifikasi kepemilikan email dan mengaktifkan akun Anda:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${verifyLink}" style="background-color: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Aktivasi Akun Saya</a>
          </div>
          <p style="color: #64748b; font-size: 13px;">Tautan ini berlaku selama 24 jam. Jika Anda tidak merasa mendaftar, abaikan pesan ini.</p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">YPI Tunas Harapan Ilahi &copy; 2026</p>
        </div>
      `,
    });
  } catch (error) {
    console.error("Gagal mengirim email verifikasi:", error);
  }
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
  const appUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
  const docLink = `${appUrl}/dashboard/documents`;

  const transporter = getTransporter();

  if (!transporter) {
    console.log(`[DEV MODE] Notifikasi Penugasan Dokumen dikirim ke: ${toEmail} (${documentTitle})`);
    return;
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || '"YPI Tunas Harapan Ilahi" <noreply@tunasharapanilahi.sch.id>',
      to: toEmail,
      subject: `Dokumen Baru Ditujukan Kepada Anda: ${documentNumber}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #047857; margin-top: 0;">Pemberitahuan Dokumen Baru</h2>
          <p>Yth. <strong>${recipientName}</strong>,</p>
          <p>Superadmin (<strong>${assignedByName}</strong>) telah menugaskan dan memberikan akses dokumen resmi kepada Anda:</p>
          <div style="background-color: #f8fafc; padding: 16px; border-left: 4px solid #059669; border-radius: 4px; margin: 20px 0;">
            <p style="margin: 4px 0;"><strong>Nomor Surat/Dokumen:</strong> ${documentNumber}</p>
            <p style="margin: 4px 0;"><strong>Judul:</strong> ${documentTitle}</p>
          </div>
          <p>Silakan buka portal aplikasi dan klik tombol <strong>"Tandai Telah Diterima"</strong> sebagai bukti konfirmasi penerimaan berkas.</p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${docLink}" style="background-color: #059669; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Buka & Tandai Dokumen</a>
          </div>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">YPI Tunas Harapan Ilahi &copy; 2026</p>
        </div>
      `,
    });
  } catch (error) {
    console.error("Gagal mengirim email notifikasi penugasan:", error);
  }
}
