# Hướng dẫn kết nối Facebook, YouTube, Shopee, TikTok, Zalo

Tài liệu này được viết sau khi rà mã nguồn Fux Manager (Javis). Mỗi nền tảng có một mục riêng, nói rõ app **làm được gì thật** và cách làm từng bước. Nếu app chưa hỗ trợ thì mục đó cũng nói thẳng và đưa ra cách thay thế.

## Tóm tắt: app làm được gì với từng nền tảng

| Nền tảng | Việc bạn muốn | Trong app có sẵn chưa | Cách làm |
|---|---|---|---|
| **Facebook** | Đăng video, bài, ảnh lên Fanpage, trả lời bình luận | **Có** (plugin `meta-pages-graph`) | Cài "Facebook Trang" từ Javis Store, tự tạo Facebook App, đăng nhập. Xem [Phần 2](#phần-2---facebook-đăng-video-và-bài-lên-fanpage) |
| **YouTube** | Đăng (upload) video | **Chưa có.** App chỉ **đọc** được video YouTube (lấy phụ đề, nội dung) | Dùng Composio hoặc tự thêm MCP. Xem [Phần 3](#phần-3---youtube) |
| **Shopee** | Đăng sản phẩm, bán hàng | **Chưa có.** Mã nguồn không có dòng nào gọi API Shopee | Dùng Pancake POS hoặc tự thêm MCP. Xem [Phần 4](#phần-4---shopee) |
| **TikTok** | Affiliate, TikTok Shop | **Chưa có.** Chỉ có "TikTok Ads" (đọc số liệu quảng cáo) | Xem [Phần 5](#phần-5---tiktok) |
| **Zalo** | Tự trả lời tin nhắn khách | **Có**, theo 2 cách: Zalo Bot (chính thức) và Zalo cá nhân (quét QR) | Xem [Phần 6](#phần-6---zalo-tự-trả-lời-tin-nhắn-khách) |

Trong app, hầu hết cách kết nối đều qua trang **Kết nối** và không cần sửa file `.env`. Khóa và token bạn dán vào giao diện được mã hóa và lưu trong `settings.json` hoặc `mcp_servers.json` ở thư mục dữ liệu của app.

---

## Phần 1 - Chuẩn bị chung (làm 1 lần)

### Bước 1.1: Cài và chạy app (Windows)

1. Cài **Python 3.12** và **Node.js 22** (Node bắt buộc cho Zalo, phải từ bản 20 trở lên).
2. Mở thư mục `fux-manager`, chạy `setup.bat` một lần.
3. Chạy `start-javis.bat` (muốn tắt thì chạy `stop-javis.bat`).
4. Mở trình duyệt vào **http://localhost:7777**.
   - Facebook chỉ cho phép đăng nhập về địa chỉ `localhost`. Đừng mở bằng `127.0.0.1`.
5. Vào trang **Models** chọn bộ não, ví dụ Claude Code (lần đầu phải chạy `claude auth login --claudeai`) hoặc ChatGPT/Codex.

Muốn chạy 24/7 trên VPS thì xem `QUICKSTART.md`, cách 1 hoặc cách 2. Trên VPS bạn **bắt buộc có tên miền https**, vì Facebook không chấp nhận địa chỉ http.

### Bước 1.2: Biết trang Kết nối nằm ở đâu

Thanh bên trái → nhóm **Kết nối** → mục **Kết nối**. Trang có các tab và khu:

- **Javis Store**: kho dịch vụ cài thêm. Từ bản 0.55.36 Facebook Trang, Meta Ads, TikTok Ads, Pancake POS... đều nằm ở đây.
- **Kết nối sẵn có**: dịch vụ đã cài, sẵn sàng đăng nhập.
- **Đã kết nối**: các tài khoản bạn đã nối.

### Bước 1.3: Hiểu 3 mức quyền

Mỗi tài khoản đã nối có một mức quyền. Bấm vào chip tài khoản để đổi.

- **Chỉ đọc**: chỉ xem. Đây là mức mặc định của Facebook Trang.
- **Ghi nháp**: sửa dữ liệu thường, nhưng vẫn chặn gửi tin và đăng bài.
- **Toàn quyền**: đăng bài và gửi tin thật. **Muốn app đăng video lên Facebook thì phải để mức này.**

---

## Phần 2 - Facebook: đăng video và bài lên Fanpage

**App làm được:** liệt kê các Trang của bạn, đọc bài và bình luận, đăng bài chữ, đăng ảnh, album, **video**, sửa bài, xóa bài và trả lời bình luận. App gọi thẳng Graph API v25.0 của Meta. Video được tải lên máy chủ `graph-video.facebook.com`.

**App không làm được:** đăng lên trang cá nhân (profile), vào nhóm, hay đăng Reels/Story. Mã nguồn chỉ đăng video thường lên Trang.

### Bước 2.1: Cài dịch vụ Facebook Trang

1. Trang **Kết nối** → tab **Javis Store**.
2. Tìm **"Facebook Trang (tự tạo app - Graph API)"** → bấm **Cài đặt**.
3. Dịch vụ hiện ra ở tab **Kết nối sẵn có**, nhóm **Mạng xã hội**.

### Bước 2.2: Tạo Facebook App của riêng bạn (khoảng 10 phút)

1. Vào https://developers.facebook.com/apps → **Create App** → chọn loại **Business** (hoặc "Other") và đặt tên tùy ý.
2. Mở phần **Đăng nhập bằng Facebook**. Cách mở tùy giao diện bạn đang thấy:
   - **Giao diện cũ** (cột trái có mục "Sản phẩm"): **Sản phẩm** → **Thêm sản phẩm** → chọn **Đăng nhập bằng Facebook**, bản thường, không chọn bản "cho doanh nghiệp".
   - **Giao diện mới** (cột trái có mục "Trường hợp sử dụng"): mở mục **"Xác thực và yêu cầu dữ liệu từ người dùng qua Đăng nhập bằng Facebook"** → **Tùy chỉnh** → **Cài đặt**.
3. App cần 4 quyền Trang: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `pages_manage_engagement`.
   - Khi đăng nhập mà hiện bảng **"Invalid Scopes: pages_show_list, ..."** thì **cứ bấm OK đi tiếp**. Bảng này chỉ hiện cho người tạo app và không chặn đăng nhập. Ở chế độ Development, nếu bạn là Admin, Facebook vẫn cấp đủ quyền.
   - **Chỉ khi** kết nối xong mà Javis không thấy Trang nào thì mới thêm quyền (giao diện mới): **Thêm trường hợp sử dụng** → **"Quản lý mọi thứ trên Trang của bạn"** → **Tùy chỉnh** → tab **Quyền** → bấm Thêm cho `pages_read_engagement`, `pages_manage_posts`, `pages_manage_engagement`.
4. Điền **URI chuyển hướng OAuth** (Valid OAuth Redirect URIs):
   - **Chạy trên máy cá nhân (localhost)**: bỏ trống. Khi app ở chế độ phát triển, Meta tự cho phép `localhost`.
   - **Chạy trên VPS**: dán đúng địa chỉ `https://<tên-miền-của-bạn>/connect/oauth/callback`. Hộp thoại kết nối của Javis có nút **Sao chép** sinh sẵn địa chỉ này. Địa chỉ phải khớp từng ký tự.
   - **Cũng với VPS**: vào **Cài đặt ứng dụng → Thông tin cơ bản**, điền tên miền trần vào ô **Miền ứng dụng** (không có `https://`, không có `/`), rồi bấm **Lưu**.
5. Giữ app ở chế độ **Development** (In development). Bạn phải là **Admin** của app và của Fanpage.
6. **Bỏ qua** các bước "Xác minh doanh nghiệp" và "Xét duyệt ứng dụng". Hai bước này không cần khi bạn chỉ dùng cho Trang của chính mình.
7. Vào **App settings → Basic**, copy **App ID** và **App Secret**.

Nếu bạn đã tạo app cho **Meta Ads (Graph API)** thì dùng lại đúng app đó, chỉ cần bật thêm quyền Trang.

### Bước 2.3: Kết nối trong Javis

1. Trang **Kết nối** → thẻ **Facebook Trang (tự tạo app - Graph API)** → **Kết nối**.
2. Dán **App ID** và **App Secret** → **Kết nối**.
3. Trình duyệt mở trang Facebook. **Nhớ tick chọn các Trang** bạn muốn app quản lý, sau đó bấm Đồng ý.
4. Quay lại Javis, bấm làm mới. Tài khoản hiện ở khu **Đã kết nối**.
5. Bấm vào chip tài khoản → đổi quyền sang **Toàn quyền** → tick "Tôi hiểu rủi ro".
   - Lưu ý: bài đã xóa **không khôi phục được**, vì Trang không có thùng rác.

Token Facebook sống khoảng 60 ngày và app tự gia hạn. Nếu lâu không dùng mà token hết hạn, bấm **Kết nối lại**.

### Bước 2.4: Đăng video bằng lời

Mở trang chat của Javis và gõ yêu cầu. Ví dụ:

- "Liệt kê các Fanpage của tôi." App sẽ gọi tool `fb_pages_list`.
- "Đăng video https://example.com/video.mp4 lên Trang Shop ABC, tiêu đề 'Hàng mới về', mô tả '...'." App sẽ gọi tool `fb_page_video`.
- "Đăng video file `Videos/review.mp4` trong brain lên Trang Shop ABC." Video có thể là **đường link http(s)** hoặc **file nằm trong brain (vault)**.
- "Viết caption bán hàng cho sản phẩm X rồi đăng kèm ảnh `Anh/sp-x.jpg` lên Trang." App sẽ gọi tool `fb_page_photo`.
- "Đọc bình luận bài mới nhất và trả lời các câu hỏi giá." App sẽ gọi `fb_page_comments` rồi `fb_page_reply`.

Sau khi đăng, Facebook cần **vài phút xử lý** rồi video mới hiện trên Trang.

**Tạo nội dung video bằng AI (tùy chọn):** cài **Higgsfield** (nhóm Sáng tạo) để sinh ảnh và video. Mỗi lần tạo tiêu credit trả trước. Sau đó bảo Javis tải video vừa tạo lên Trang.

**Theo dõi bài viral của đối thủ (tùy chọn):** cài **Theo dõi Facebook (Apify)**, rồi dán Personal API token lấy ở apify.com → Console → Settings → API & Integrations. Kết nối này chỉ đọc, chi phí khoảng 2,6 USD cho 1000 bài.

---

## Phần 3 - YouTube

### Hiện trạng trong mã nguồn

- **Có:** tool `javis_youtube_read` (file `server/youtube_read.py`, plugin `system/plugins/youtube-read/`). Tool này **đọc** video bằng cách lấy phụ đề và nội dung, không cần API key. Bạn có thể dùng nó để phân tích video đối thủ rồi viết kịch bản.
  - Nếu YouTube chặn IP (hay gặp trên VPS), đặt biến môi trường `JAVIS_YOUTUBE_PROXY=http://user:pass@host:port` rồi khởi động lại app.
- **Không có:** tính năng **upload video** lên kênh. Mã nguồn không gọi `videos.insert` của YouTube Data API ở đâu cả.

### Cách dùng phần đọc

Gõ vào chat: "Đọc video https://youtube.com/watch?v=... và tóm tắt, rồi viết lại kịch bản cho sản phẩm của tôi."

### Cách thay thế để đăng video YouTube

**Cách A - Composio (có sẵn trong app, dễ nhất):**

1. Đăng ký tài khoản tại composio.dev.
2. Vào **For You → Connect Apps** → kết nối **YouTube** bằng tài khoản Google của bạn.
3. Vào **For You → Connect my agent** → copy consumer key dạng `ck_...`.
4. Trong Javis: trang **Kết nối** → thẻ **Composio** (nhóm Kho ứng dụng) → dán key → **Kết nối** → **Kiểm tra**.
5. Đổi quyền Composio sang **Toàn quyền**. Ở mức Chỉ đọc, mọi lệnh upload đều bị chặn.
6. Gõ vào chat: "Dùng Composio tải video `Videos/abc.mp4` lên kênh YouTube của tôi, tiêu đề..., mô tả...".

Bộ công cụ YouTube trên Composio có hành động upload hay không là do Composio quyết định. Hãy xem danh sách hành động YouTube trên Composio trước khi dựa vào nó. Ngoài ra, khi để Toàn quyền, Javis làm được **mọi** hành động trên mọi app bạn đã nối vào Composio.

**Cách B - Tự thêm MCP (nâng cao):** nếu bạn có một MCP server hỗ trợ upload YouTube, vào trang **Kết nối** → **Tự thêm (nâng cao)**, khai URL hoặc lệnh của server. Server nào dùng OAuth chuẩn MCP thì Javis tự mở trang đăng nhập.

---

## Phần 4 - Shopee

### Hiện trạng trong mã nguồn

**Không có** tích hợp Shopee nào. Mã nguồn không gọi Shopee Open Platform và không có plugin hay connector Shopee. Javis hiện **không đăng sản phẩm lên Shopee được**.

### Cách thay thế

**Cách A - Qua Pancake POS (khuyên dùng nếu bạn bán đa sàn):**

Pancake POS là phần mềm bán hàng có thể nối với các sàn như Shopee và TikTok Shop. Việc nối sàn làm **bên trong Pancake**, không phải trong Javis. Sau đó Javis đọc đơn hàng, doanh thu và tồn kho qua Pancake.

1. Trong Pancake POS, nối gian hàng Shopee theo hướng dẫn của Pancake.
2. Trong Javis: trang **Kết nối** → **Javis Store** → cài **Pancake POS**.
3. Thẻ **Pancake POS** → **Kết nối**. Lấy API key trong Pancake POS ở **Cấu hình cửa hàng → Ứng dụng & API** → tạo API key → dán vào.
4. Mặc định ở mức **Chỉ đọc**. Hỏi trong chat: "Hôm nay bán được bao nhiêu đơn Shopee?"

Đăng sản phẩm mới lên Shopee qua Pancake được hay không tùy vào tính năng của Pancake và quyền bạn cấp. Hãy kiểm tra trên Pancake trước khi dựa vào.

**Cách B - Tự thêm MCP (nâng cao):** Shopee Open Platform (open.shopee.com) yêu cầu đăng ký tài khoản đối tác, được Shopee duyệt app, rồi lấy Partner ID, Partner Key và Shop ID. Nếu bạn có hoặc tự viết một MCP server gọi API này, khai nó ở **Kết nối** → **Tự thêm (nâng cao)**.

**Cách C - Javis soạn nội dung, bạn tự đăng:** nhờ Javis viết tiêu đề và mô tả chuẩn SEO Shopee, rồi tự dán vào Shopee Seller Center.

---

## Phần 5 - TikTok

### Hiện trạng trong mã nguồn

- **Có (trong Javis Store):** **TikTok Ads**. Kết nối này **chỉ đọc** số liệu quảng cáo: tài khoản, chiến dịch, báo cáo.
- **Không có:** TikTok Shop (đăng bán hàng), TikTok Affiliate (gắn link, tìm sản phẩm tiếp thị liên kết), hay đăng video TikTok.

### Kết nối TikTok Ads (xem hiệu quả quảng cáo)

1. Cài công cụ `uv` một lần bằng lệnh `winget install astral-sh.uv`.
2. Trang **Kết nối** → **Javis Store** → cài **TikTok Ads**.
3. Tạo app Marketing API tại https://business-api.tiktok.com và lấy **App ID**, **Secret** và **Access Token**.
4. Thẻ **TikTok Ads** → **Kết nối** → dán 3 giá trị trên.
5. Hỏi trong chat: "Chiến dịch TikTok tuần này tiêu bao nhiêu, CPA bao nhiêu?"

### Cách thay thế cho TikTok Shop và Affiliate

- **Đơn hàng TikTok Shop:** nối TikTok Shop vào **Pancake POS**, giống Cách A ở Phần 4, rồi Javis đọc đơn qua Pancake.
- **Đăng video TikTok hoặc bán qua affiliate:** TikTok Shop Partner API và Content Posting API đều đòi đăng ký đối tác và chờ TikTok duyệt. Javis chưa có mã cho việc này. Nếu bạn có MCP server phù hợp, khai nó ở **Tự thêm (nâng cao)**. Bạn cũng có thể kiểm tra Composio xem có bộ công cụ TikTok hay không.
- **Javis soạn nội dung, bạn tự đăng:** nhờ Javis viết kịch bản video ngắn, hook, caption và hashtag affiliate, hoặc đọc video YouTube đối thủ để lấy ý tưởng. Sau đó bạn tự đăng trên app TikTok.

---

## Phần 6 - Zalo: tự trả lời tin nhắn khách

App có **hai cách** nối Zalo. Chọn một trong hai, hoặc dùng cả hai:

| | **Cách A: Zalo Bot** (chính thức) | **Cách B: Zalo cá nhân** (quét QR) |
|---|---|---|
| Danh tính | Một bot riêng, tên bắt đầu bằng "Bot" | Chính nick Zalo của bạn |
| API | Chính thức (`bot-api.zaloplatforms.com`) | Không chính thức (thư viện zca-js) |
| Rủi ro bị khóa tài khoản | Không | **Có**. Nên dùng nick phụ |
| Trả lời trong nhóm | Không (gói bot cơ bản không vào được nhóm) | Có |
| Khách phải làm gì | Tìm bot và nhắn cho bot | Nhắn cho nick như bình thường |

Trong cả hai cách, người trả lời khách là một **Chatbot**, tức một Agent đứng trực, ở mục **Năng lực → Chatbot**. Kênh Zalo chỉ là đường dây nối tới khách.

### Bước 6.1: Chuẩn bị brain và Agent cho bot

1. Trang **Second Brain**: tạo **một brain riêng** cho việc chăm sóc khách. Chỉ bỏ vào brain này những tài liệu khách được phép biết: bảng giá, chính sách đổi trả, câu hỏi thường gặp, thông tin sản phẩm. Bot đọc được mọi thứ trong brain của nó, nên đừng dùng brain chính có ghi chú nội bộ.
2. Chuyển sang brain vừa tạo. Vào trang **Agents** → tạo một Agent, ví dụ "Nhân viên tư vấn". Viết hướng dẫn như dặn một nhân viên mới: xưng hô thế nào, giọng văn ra sao, khi nào báo "em chuyển anh/chị cho nhân viên".

### Bước 6.2 (Cách A): Tạo Zalo Bot và lấy token

1. Mở app Zalo, tìm Official Account **Zalo Bot Manager**.
2. Trong khung chat, chọn **Tạo bot**. Tên **bắt buộc bắt đầu bằng "Bot"**, ví dụ "Bot Shop ABC".
3. Zalo gửi token cho bạn bằng tin nhắn, dạng `123456789:abc-xyz`. Token không hết hạn. Hãy giữ kín.

Mỗi chatbot cần **một token riêng**. Đừng dùng chung với bot Zalo cá nhân của chính bạn ở trang Kênh, nếu không máy chủ sẽ trả lỗi 409.

### Bước 6.2 (Cách B): Nối Zalo cá nhân bằng QR

1. Kiểm tra máy đã có Node.js 20 trở lên.
2. Trang **Kết nối** → thẻ **Zalo Agent MCP** → **Kết nối**.
3. Đọc cảnh báo rủi ro → bấm **Tôi hiểu rủi ro, hiện mã QR**.
4. Mở Zalo trên điện thoại → biểu tượng QR → quét mã trên màn hình.
5. Tài khoản hiện ở khu **Đã kết nối**. Mặc định ở mức **Toàn quyền**, tức là gửi tin được.

### Bước 6.3: Tạo Chatbot trả lời khách

1. Thanh bên trái → **Năng lực** → **Chatbot** → tab **Bot** → **Bot mới**.
2. Phần **Bot là ai**:
   - Cách A: bấm **Kết nối kênh mới** → chọn **Zalo Bot** → dán token → **Kiểm tra** → Lưu.
   - Cách B: tick tài khoản **Zalo cá nhân** vừa quét QR.
   - Đặt tên bot và chọn Agent đã tạo ở Bước 6.1.
3. Phần **Bot trả lời ai**: chọn **Ai nhắn riêng cũng được** (mặc định). Với Zalo cá nhân, cân nhắc kỹ trước khi chọn "Mọi cuộc chat", vì bạn bè và người nhà cũng sẽ bị bot trả lời.
4. Phần **Bot dựa vào đâu**: chọn **Chỉ tài liệu** nếu muốn bot không bịa, chỉ trả lời theo tài liệu trong brain.
5. Phần **Bot được làm gì**: để **Chỉ đọc** cho lần đầu.
6. Lưu. **Bot mới tạo luôn ở trạng thái TẮT.** Bấm **Bật** trên thẻ bot.

### Bước 6.4: Thử và vận hành

1. Dùng một nick Zalo khác, nhắn cho bot vài câu như một khách thật. Hỏi thêm một câu mà tài liệu không có, để xem bot có chịu nói "chưa có thông tin" thay vì bịa.
2. Theo dõi các cuộc chat ở tab **Hòm thư bot**:
   - Công tắc **Tự động | Tôi trả lời** cho phép bạn tiếp quản từng cuộc chat. Khi bạn tiếp quản, bot im với khách đó.
   - Nút **Gợi ý câu trả lời** để bot soạn nháp cho bạn sửa rồi gửi.
   - Tab **Bot bí** liệt kê câu hỏi bot không trả lời được. Bổ sung các nội dung này vào tài liệu trong brain.
3. Với Zalo cá nhân trong nhóm: chọn chế độ **Tự đánh giá** để bot tự quyết khi nào nên lên tiếng. Chi tiết ở `docs/25-chatbot.md`.

### Phụ: Zalo Bot để chính bạn ra lệnh cho Javis (không phải cho khách)

Trang **Kết nối** → **Kênh** → thẻ **Zalo**:

1. Tick **Bật bot Zalo** và dán token. Bot này phải là một bot khác với bot của Chatbot.
2. Để trống ô Chat ID, bấm **Lưu & bật**.
3. Nhắn cho bot. Bot trả về một mã 4 số.
4. Trên dashboard, ở khối **Đang chờ bạn cho phép**, bấm **Cho phép**.

Từ đó bạn có thể nhắn Zalo để ra lệnh cho Javis, ví dụ "đăng video này lên Fanpage". Muốn gửi tin nhắn thoại thì cần nhập Groq key ở trang **Models**.

---

## Phần 7 - Sự cố hay gặp

| Triệu chứng | Nguyên nhân và cách sửa |
|---|---|
| Facebook báo "URL bị chặn" | URI chuyển hướng không khớp từng ký tự. Dùng nút **Sao chép** trong hộp thoại Javis. Trên localhost, mở bằng `localhost`, không dùng `127.0.0.1` |
| Facebook báo "Miền của URL không được đưa vào miền của ứng dụng" | Chưa điền **Miền ứng dụng** (chỉ cần khi chạy trên VPS) |
| Javis báo "Chưa kết nối Facebook Trang" | Chưa cài từ Javis Store, chưa đăng nhập, hoặc quên tick chọn Trang khi đăng nhập. Bấm **Kết nối lại** |
| Đăng video bị chặn vì không đủ quyền | Kết nối đang ở mức Chỉ đọc. Nâng lên **Toàn quyền** |
| Video đăng xong không thấy trên Trang | Facebook đang xử lý. Đợi vài phút |
| Zalo cá nhân báo lỗi đỏ | Phiên QR hết hạn hoặc máy thiếu Node.js 20. Quét QR lại ở trang Kết nối |
| Zalo Bot lỗi 409 | Token đang bị dùng ở hai nơi. Mỗi bot phải có một token riêng |
| Bot không trả lời khách | Bot đang TẮT (bot mới tạo luôn tắt), hoặc cuộc chat đang ở chế độ "Tôi trả lời" |

## Tài liệu gốc trong dự án

- `docs/09-mcp-va-so-lieu.md`: trang Kết nối, phân quyền, Facebook Trang, Meta Ads, TikTok Ads, Composio
- `docs/12-zalo.md`: Zalo Agent MCP (quét QR)
- `docs/26-kenh-zalo-bot.md`: Zalo Bot
- `docs/25-chatbot.md`: tạo Chatbot trả lời khách
- `docs/28-hoi-thoai-khach.md`: Hòm thư bot, tiếp quản
- `system/plugins/meta-pages-graph/plugin.py`: mã đăng bài và video Facebook
