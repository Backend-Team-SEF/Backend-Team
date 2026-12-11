const nodemailer = require("nodemailer");

const emailHost = process.env.EMAIL_HOST || process.env.SMTP_HOST;
const emailPort = Number(process.env.EMAIL_PORT || process.env.SMTP_PORT || 587);
const emailUser = process.env.EMAIL_USER || process.env.SMTP_USER;
const emailPass = process.env.EMAIL_PASS || process.env.SMTP_PASS;

const isSmtpConfigured = Boolean(emailHost && emailUser && emailPass);

const transporter = nodemailer.createTransport({
    host: emailHost,
    port: emailPort,
    secure: process.env.SMTP_SECURE === "true" || emailPort === 465,
    auth: {
        user: emailUser,
        pass: emailPass,
    },
});

if (isSmtpConfigured && !process.env.VERCEL) {
    transporter
        .verify()
        .then(() => console.log("SMTP Ready"))
        .catch((err) => console.error("SMTP Error:", err.message));
}

const sendOtpEmail = async (email, otp) => {
    if (!isSmtpConfigured) return null;
    return transporter.sendMail({
        from: process.env.EMAIL_FROM || emailUser,
        to: email,
        subject: "Verify your email",
        text: `Your verification code is ${otp}. It expires in 5 minutes.`,
    });
};

const sendResetPasswordEmail = async (email, resetLink) => {
    if (!isSmtpConfigured) return null;
    return transporter.sendMail({
        from: process.env.EMAIL_FROM || emailUser,
        to: email,
        subject: "Reset Your Password",
        text: `Click this link to reset your password: ${resetLink}`,
    });
};

const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const sendOrderConfirmationEmail = async (email, order) => {
    if (!isSmtpConfigured || !email || !order) return null;

    const itemsRows = (order.items || [])
        .map(
            (item) =>
                `<tr>
                    <td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(item.name)}</td>
                    <td style="padding:8px;border-bottom:1px solid #eee;text-align:center;">${escapeHtml(item.quantity)}</td>
                    <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${escapeHtml(item.price)} EGP</td>
                </tr>`
        )
        .join("");

    const html = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222;">
            <h2 style="color:#1a73e8;">Order Confirmation</h2>
            <p>Thank you for your order! Your order <strong>#${escapeHtml(order._id)}</strong> has been received.</p>
            <table style="width:100%;border-collapse:collapse;margin:16px 0;">
                <thead>
                    <tr style="background:#f5f5f5;">
                        <th style="padding:8px;text-align:left;">Item</th>
                        <th style="padding:8px;text-align:center;">Qty</th>
                        <th style="padding:8px;text-align:right;">Price</th>
                    </tr>
                </thead>
                <tbody>${itemsRows}</tbody>
            </table>
            <p>
                <strong>Subtotal:</strong> ${escapeHtml(order.subtotal)} EGP<br/>
                <strong>Shipping:</strong> ${escapeHtml(order.shippingFee)} EGP<br/>
                <strong>Tax (14%):</strong> ${escapeHtml(order.tax)} EGP<br/>
                ${order.discount > 0 ? `<strong>Discount:</strong> -${escapeHtml(order.discount)} EGP<br/>` : ""}
                <strong>Total:</strong> ${escapeHtml(order.totalPrice)} EGP
            </p>
            <p><strong>Payment Method:</strong> ${escapeHtml(order.paymentMethod)} (${escapeHtml(order.paymentStatus)})</p>
            <p><strong>Shipping To:</strong> ${escapeHtml(order.shippingAddress?.fullName || "")}, ${escapeHtml(order.shippingAddress?.address || "")}, ${escapeHtml(order.shippingAddress?.city || "")}</p>
        </div>
    `;

    return transporter.sendMail({
        from: process.env.EMAIL_FROM || emailUser,
        to: email,
        subject: `Order Confirmed (#${order._id})`,
        text: `Your order #${order._id} has been placed successfully. Total: ${order.totalPrice} EGP.`,
        html,
    });
};

const sendOrderStatusEmail = async (email, order) => {
    if (!isSmtpConfigured || !email || !order) return null;

    const statusLabel = escapeHtml((order.status || "updated").toUpperCase());
    const html = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222;">
            <h2 style="color:#1a73e8;">Order Status Update</h2>
            <p>Your order <strong>#${escapeHtml(order._id)}</strong> status is now: <strong>${statusLabel}</strong>.</p>
            ${order.adminNote ? `<p><strong>Note:</strong> ${escapeHtml(order.adminNote)}</p>` : ""}
            <p><strong>Total:</strong> ${escapeHtml(order.totalPrice)} EGP | <strong>Payment:</strong> ${escapeHtml(order.paymentStatus)}</p>
        </div>
    `;

    return transporter.sendMail({
        from: process.env.EMAIL_FROM || emailUser,
        to: email,
        subject: `Order #${order._id} is now ${statusLabel}`,
        text: `Your order #${order._id} status has been updated to: ${order.status}.`,
        html,
    });
};

module.exports = {
    sendOtpEmail,
    sendResetPasswordEmail,
    sendOrderConfirmationEmail,
    sendOrderStatusEmail,
};
