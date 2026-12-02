export const requireTrustedOrigin = (req, res, next) => {
  const origin = req.get("origin");
  let trustedOrigin;
  try {
    trustedOrigin = new URL(process.env.CLIENT_URL).origin;
  } catch {
    return res.status(500).json({ message: "Chưa cấu hình CLIENT_URL hợp lệ" });
  }

  let requestOrigin;
  try {
    requestOrigin = origin ? new URL(origin).origin : "";
  } catch {
    requestOrigin = "";
  }
  if (!requestOrigin || requestOrigin !== trustedOrigin) {
    return res.status(403).json({ message: "Nguồn yêu cầu không được phép" });
  }
  return next();
};
