const nodemailer = require("nodemailer");

const emailHost = process.env.EMAIL_HOST || process.env.SMTP_HOST;
const emailPort = Number(process.env.EMAIL_PORT || process.env.SMTP_PORT || 587);
const emailUser = process.env.EMAIL_USER || process.env.SMTP_USER;
const emailPass = process.env.EMAIL_PASS || process.env.SMTP_PASS;

const transporter = nodemailer.createTransport({
    host: emailHost,
    port: emailPort,
    secure: process.env.SMTP_SECURE === "true" || emailPort === 465,
    auth: {
        user: emailUser,
        pass: emailPass,
    },
});

if (emailHost && emailUser && emailPass) {
    transporter
        .verify()
        .then(() => console.log("SMTP Ready"))
        .catch((err) => console.error("SMTP Error:", err.message));
}

const sendOtpEmail = async (email, otp) => {
    return transporter.sendMail({
        from: process.env.EMAIL_FROM || emailUser,
        to: email,
        subject: "Verify your email",
        text: `Your verification code is ${otp}. It expires in 5 minutes.`,
    });
};

const sendResetPasswordEmail = async (email, resetLink) => {
    return transporter.sendMail({
        from: process.env.EMAIL_FROM || emailUser,
        to: email,
        subject: "Reset Your Password",
        text: `Click this link to reset your password: ${resetLink}`,
    });
};

module.exports = { sendOtpEmail, sendResetPasswordEmail };
