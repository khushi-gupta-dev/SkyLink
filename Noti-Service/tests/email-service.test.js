jest.mock("../src/config", () => ({
  MAILER: { sendMail: jest.fn() },
}));

const { MAILER } = require("../src/config");
const service = require("../src/services/email-service");

describe("Notification email service", () => {
  beforeEach(() => jest.clearAllMocks());

  test("sendEmail forwards an email payload", async () => {
    MAILER.sendMail.mockResolvedValue({ messageId: "message-1" });
    await expect(service.sendEmail({
      mailFrom: "from@test.com",
      mailTo: "to@test.com",
      subject: "Booking",
      text: "Confirmed",
    })).resolves.toEqual({ messageId: "message-1" });
    expect(MAILER.sendMail).toHaveBeenCalledWith({
      from: "from@test.com",
      to: "to@test.com",
      subject: "Booking",
      text: "Confirmed",
    });
  });

  test("sendEmail propagates provider failures", async () => {
    MAILER.sendMail.mockRejectedValue(new Error("SMTP unavailable"));
    await expect(service.sendEmail({ mailTo: "to@test.com" })).rejects.toThrow("SMTP unavailable");
  });
});
