<div align="center">
  <picture>
    <img src="./frontend/src/editor/assets/brand/modern-logo/logo512.png" alt="HVH PDF Logo" width="100px">
  </picture>
  <h2>HVH PDF</h2>
</div>

<p align="center">
  <img src="https://img.shields.io/badge/status-active-brightgreen" alt="Status Active" />
  <img src="https://img.shields.io/badge/desktop-Tauri%202%20%2B%20React-blue" alt="Tauri + React" />
  <img src="https://img.shields.io/badge/backend-Spring%20Boot%203.5%20%2F%20Java%2021-orange" alt="Spring Boot 3.5 / Java 21" />
  <img src="https://img.shields.io/badge/PDF-PDFBox%20%2B%20LibreOffice%20%2B%20qpdf-purple" alt="PDFBox + LibreOffice + qpdf" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-yellow" alt="MIT License" /></a>
</p>

Ứng dụng desktop chỉnh sửa, chuyển đổi và xử lý tài liệu PDF tích hợp Trợ lý AI và Google Drive, dành cho người dùng học tập và làm việc văn phòng cần thao tác PDF tập trung trong một phần mềm duy nhất.

## Tính năng
- **Xem & đọc PDF:** đọc PDF tốc độ cao bằng PDFium (WASM), tìm kiếm văn bản, mục lục (Bookmark), tệp đính kèm (Attachment), xem nhiều cửa sổ và in ấn native.
- **Chú thích & ký tên:** ghi chú (highlight, vẽ tay, hình khối), chèn văn bản, chèn ảnh và ký tên trực tiếp lên tài liệu.
- **Tổ chức & biên tập trang:** gộp (Merge), tách (Split), xoay/tự động xoay, cắt lề (Crop), sắp xếp/xoá/trích xuất trang, đổi tỉ lệ, ghép nhiều trang vào 1 tờ, đánh số trang, xoá trang trắng.
- **Chuyển đổi định dạng & tối ưu:** nén PDF (Compress), chuyển đổi qua lại giữa PDF và Word, Excel, PowerPoint, CSV, Markdown, XML, ảnh, SVG, CBZ.
- **Bảo mật & đóng dấu:** đặt mật khẩu, gỡ mật khẩu và chèn Watermark cho PDF.
- **Trợ lý AI & Google Drive:** hỏi đáp/đề xuất thao tác trên tài liệu qua AI CLI và mở/lưu tệp trực tiếp với Google Drive.

## Công nghệ sử dụng
- **Frontend & Desktop:** React 19, TypeScript, Vite, Tailwind CSS 4, Mantine 8, Tauri 2 (Rust), EmbedPDF (PDFium WASM).
- **Backend:** Java 21, Spring Boot 3.5, Apache PDFBox 3, LibreOffice, qpdf (kiến trúc không trạng thái — không cần cơ sở dữ liệu).
- **Tích hợp ngoài:** Google Drive OAuth2 (PKCE), Antigravity AI CLI, Docker & Nginx.

## Yêu cầu môi trường
| Công cụ | Phiên bản | Kiểm tra |
|---|---|---|
| Git | 2.x | `git --version` |
| Node.js & npm | 20+ | `node -v` |
| Rust & Cargo *(nếu chạy/build desktop)* | 1.80+ | `rustc --version` |
| Docker Desktop *(khuyến nghị cho backend)* | 24+ | `docker --version` |
| Java (JDK) *(nếu chạy backend không qua Docker)* | 21 | `java -version` |
| LibreOffice *(nếu convert Office không qua Docker)* | 7.x / 24.x | `soffice --version` |

## Clone dự án
```bash
git clone https://github.com/hoamzdev/pdf-office.git
cd pdf-office
```

## Cấu hình
### 1. Backend (`pdf_tools`)
Backend không cần database và đã có sẵn giá trị mặc định. Nếu muốn tuỳ chỉnh, tạo `.env` từ file mẫu:
```bash
cd pdf_tools
cp .env.example .env
```

| Biến | Ý nghĩa | Ví dụ |
|---|---|---|
| `BACKEND_PORT` | Cổng chạy backend Spring Boot | `8081` |
| `CORS_ALLOWED_ORIGINS` | Danh sách origin được phép gọi API | `http://localhost:5173,http://tauri.localhost,tauri://localhost` |
| `LIBREOFFICE_EXECUTABLE` | Lệnh chạy LibreOffice | `soffice` |
| `LIBREOFFICE_MAX_CONCURRENT_PROCESSES` | Số tiến trình LibreOffice chạy song song | `2` |
| `LIBREOFFICE_PROCESS_TIMEOUT` | Thời gian chờ tối đa mỗi lần convert | `90s` |
| `LIBREOFFICE_ACQUIRE_TIMEOUT` | Thời gian chờ lấy slot tiến trình | `30s` |
| `NGINX_PORT` | Cổng Nginx khi chạy bằng Docker Compose | `8088` |

### 2. Frontend Desktop (`frontend`) — tuỳ chọn cho Google Drive
Nếu dùng tính năng Google Drive ở local, tạo file `frontend/.env.desktop.local`:

| Biến | Ý nghĩa | Ví dụ |
|---|---|---|
| `VITE_GOOGLE_DRIVE_DESKTOP_CLIENT_ID` | OAuth Client ID cho Google Drive Desktop | `your_client_id.apps.googleusercontent.com` |
| `VITE_GOOGLE_DRIVE_DESKTOP_CLIENT_SECRET` | OAuth Client Secret cho Google Drive Desktop | `your_client_secret` |

Khi build qua GitHub Actions, thêm 2 khóa trên vào **Settings → Secrets and variables → Actions**.

## Cài đặt và chạy

### Cách 1: Chạy bằng Docker (khuyến nghị)
```bash
# 1. Cài thư viện và build giao diện frontend
cd frontend
npm install
npm run build

# 2. Khởi chạy backend + nginx bằng Docker
cd ../pdf_tools
docker compose up -d --build
```
Ứng dụng web chạy tại `http://localhost:8088` (backend API tại `http://localhost:8080` hoặc cổng `BACKEND_PORT` đã cấu hình).

### Cách 2: Chạy chế độ phát triển Desktop (Tauri)
```bash
# Terminal 1: Chạy backend Spring Boot (hoặc docker compose up -d backend)
cd pdf_tools
./mvnw spring-boot:run

# Terminal 2: Chạy ứng dụng desktop Tauri
cd frontend
npm install
npm run desktop:dev
```
Giao diện dev chạy tại `http://localhost:5173` và tự mở cửa sổ desktop Tauri.

## Build bản phát hành
```bash
# Build giao diện web
cd frontend
npm run build

# Build bộ cài đặt desktop (Windows .msi/.exe, macOS .dmg, Linux .AppImage/.deb)
cd frontend
npm run desktop:build

# Build file JAR backend
cd pdf_tools
./mvnw package -DskipTests
```

## Cấu trúc thư mục
```text
pdf-office/
├── .github/workflows/       # GitHub Actions build desktop (Windows, macOS, Linux)
├── frontend/
│   ├── src/editor/          # Giao diện React/TypeScript (Viewer, Tools, AI, Google Drive)
│   ├── src-tauri/           # Lõi desktop Rust/Tauri (IPC, file lock, watcher, print, OAuth)
│   ├── .env                 # Cấu hình mặc định dùng chung
│   └── .env.desktop         # Cấu hình mặc định cho bản desktop
├── pdf_tools/
│   ├── src/main/java/       # Backend Spring Boot (PDFBox, LibreOffice, AI context API)
│   ├── deploy/nginx/        # Cấu hình Nginx cho Docker
│   ├── Dockerfile           # Đóng gói backend kèm Java 21, LibreOffice, qpdf
│   ├── compose.yml          # Docker Compose chạy backend & nginx
│   └── .env.example         # Mẫu cấu hình môi trường backend
├── LICENSE
└── README.md
```

## Lỗi thường gặp
- **Không convert được Word/Excel/PowerPoint sang PDF khi chạy local:** máy chưa cài LibreOffice hoặc lệnh `soffice` chưa có trong `PATH` — hãy cài LibreOffice hoặc chạy backend bằng Docker.
- **Bấm kết nối Google Drive báo thiếu cấu hình:** chưa tạo `frontend/.env.desktop.local` (khi chạy local) hoặc chưa thêm 2 secret `VITE_GOOGLE_DRIVE_DESKTOP_CLIENT_ID` và `VITE_GOOGLE_DRIVE_DESKTOP_CLIENT_SECRET` trên GitHub Actions (khi build release).
- **Mở `http://localhost:8088` báo 403/404 khi chạy Docker:** chưa chạy `npm run build` trong thư mục `frontend/` nên chưa có thư mục `frontend/dist` để Nginx mount.
- **Lỗi kết nối backend từ app desktop:** kiểm tra `VITE_DESKTOP_BACKEND_URL` trong `frontend/.env.desktop` có khớp với cổng backend (`8080` hoặc `8081`) đang chạy hay không.

## Tác giả
[hoamzdev](https://github.com/hoamzdev) & [hung146164](https://github.com/hung146164) & [wenwu19](https://github.com/WuDev19)
