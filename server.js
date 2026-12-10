const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASS = process.env.ADMIN_PASS || "123456"; // Đổi mật khẩu tạo link của bạn tại đây
const DATA_FILE = path.join(__dirname, "tokens.json");
const PROFILE_FILE = path.join(__dirname, "profile.mobileconfig");

// Đọc danh sách link đã tạo
function loadTokens() {
  if (!fs.existsSync(DATA_FILE)) return {};
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

// Lưu danh sách link
function saveTokens(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), "utf8");
}

app.use(express.urlencoded({ extended: true }));

// Trang dành cho BẠN để tạo link mới (mỗi lần bấm tạo 1 link khác)
app.get("/admin", (req, res) => {
  const pass = req.query.pass || "";
  if (pass !== ADMIN_PASS) {
    return res.send(`
      <h3>Nhập mật khẩu quản trị</h3>
      <form method="GET" action="/admin">
        <input type="password" name="pass" placeholder="Mật khẩu" required />
        <button type="submit">Vào trang tạo link</button>
      </form>
    `);
  }

  const createdToken = req.query.new || "";
  const baseUrl = `${req.protocol}://${req.get("host")}`;
  const shareLink = createdToken ? `${baseUrl}/u/${createdToken}` : "";

  res.send(`
    <h2>Tạo link tải 1 lần</h2>
    <form method="POST" action="/create?pass=${encodeURIComponent(pass)}">
      <button type="submit" style="padding:10px 16px;font-size:16px;">+ Tạo link mới</button>
    </form>
    ${
      shareLink
        ? `<p><b>Link gửi cho người nhận:</b><br/><input style="width:100%;max-width:500px;padding:8px;" value="${shareLink}" readonly /></p>`
        : ""
    }
  `);
});

app.post("/create", (req, res) => {
  const pass = req.query.pass || "";
  if (pass !== ADMIN_PASS) return res.status(403).send("Sai mật khẩu");

  const tokens = loadTokens();
  const newToken = crypto.randomBytes(8).toString("hex");
  tokens[newToken] = {
    used: false,
    createdAt: new Date().toISOString(),
    usedAt: null
  };
  saveTokens(tokens);

  res.redirect(`/admin?pass=${encodeURIComponent(pass)}&new=${newToken}`);
});

// Trang người nhận mở link (chống Zalo/Messenger quét trước làm mất lượt)
app.get("/u/:token", (req, res) => {
  const tokens = loadTokens();
  const item = tokens[req.params.token];

  if (!item) {
    return res.status(404).send("<h2>Link không tồn tại</h2>");
  }
  if (item.used) {
    return res.status(410).send("<h2>Link này đã được sử dụng</h2>");
  }

  res.send(`
    <h2>Xác nhận tải hồ sơ cấu hình</h2>
    <p>Link này chỉ dùng được <b>1 lần duy nhất</b>. Hãy mở bằng <b>Safari</b> trên iPhone/iPad.</p>
    <form method="POST" action="/download/${req.params.token}">
      <button type="submit" style="padding:12px 20px;font-size:16px;">Tải hồ sơ về ngay</button>
    </form>
  `);
});

// Khi người nhận bấm nút "Tải hồ sơ về ngay" -> đánh dấu đã dùng và trả file
app.post("/download/:token", (req, res) => {
  const tokens = loadTokens();
  const item = tokens[req.params.token];

  if (!item || item.used) {
    return res.status(410).send("<h2>Link này đã được sử dụng</h2>");
  }

  item.used = true;
  item.usedAt = new Date().toISOString();
  saveTokens(tokens);

  res.setHeader("Content-Type", "application/x-apple-aspen-config");
  res.setHeader("Content-Disposition", 'attachment; filename="YouTubeGold_VIP.mobileconfig"');
  res.sendFile(PROFILE_FILE);
});

app.listen(PORT, () => {
  console.log("Server running on port", PORT);
});
