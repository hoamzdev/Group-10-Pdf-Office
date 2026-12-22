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

> Ứng dụng desktop chỉnh sửa, chuyển đổi và xử lý tài liệu PDF tích hợp Trợ lý AI — xây dựng trên **Tauri + React/Vite** kết nối backend **Spring Boot**.

## LỜI MỞ ĐẦU

PDF quen thuộc trong học tập và trao đổi hồ sơ nhờ giữ nguyên bố cục trên nhiều thiết bị. Tuy vậy, khi cần xử lý sâu hơn — từ sắp xếp trang, ghi chú, chuyển đổi định dạng đến tìm kiếm nhanh — người dùng thường phải mở rời rạc nhiều phần mềm khác nhau. Nếu muốn nhờ AI đọc hiểu tài liệu, quy trình càng rườm rà hơn vì phải sao chép văn bản rồi tải tệp lên dịch vụ bên ngoài, vừa mất thời gian vừa dễ nhầm giữa các phiên bản tài liệu đang chỉnh sửa.

Nhóm 10 xây dựng HVH PDF nhằm gom các thao tác này vào chung một ứng dụng desktop. Giao diện viết bằng React chạy trong Tauri, phần Rust lo các tác vụ gắn với hệ điều hành, còn backend Spring Boot đảm nhận các phép biến đổi tài liệu nặng. Ứng dụng cũng kết nối trợ lý AI qua CLI và hỗ trợ Google Drive theo đúng phạm vi quyền người dùng cấp. Vì nhiều lớp cùng tham gia xử lý, thiết kế phải phân tách rõ vai trò từng phần và đường đi của dữ liệu.

Nội dung báo cáo được tổng hợp trực tiếp từ kiến trúc, mã nguồn, bộ kiểm thử và giao diện mà nhóm đã xây dựng. Mỗi chức năng được trình bày gắn với luồng thao tác, thành phần xử lý và đường đi của dữ liệu, đồng thời tách rõ phần đã kiểm thử tự động trong kho mã với các hạng mục thuộc kế hoạch kiểm tra thực tế ở Chương 5.

Các chương chính lần lượt đi từ phân tích yêu cầu, kiến trúc hệ thống, thiết kế giao diện đến cài đặt nghiệp vụ và đánh giá. Những bảng tra cứu chi tiết như danh mục API, vị trí tệp mã nguồn, lệnh build và hướng dẫn cài đặt được đưa xuống phụ lục để mạch trình bày gọn hơn.

<a id="tóm-tắt"></a>

## TÓM TẮT

HVH PDF là ứng dụng desktop phục vụ xem, chú thích, sắp xếp và chỉnh sửa tài liệu PDF. Ngoài các công cụ PDF cốt lõi, ứng dụng còn hỗ trợ chuyển đổi định dạng, quản lý tệp mở gần đây, kết nối Google Drive và tích hợp trợ lý AI. Giao diện phát triển bằng React và TypeScript, chạy trong WebView của Tauri 2; lớp Rust đảm nhận tương tác hệ điều hành, lưu thông tin xác thực và điều phối tiến trình CLI. Phía sau là backend Spring Boot trên Java 21 dùng PDFBox, LibreOffice và qpdf để xử lý tài liệu mà không cần cơ sở dữ liệu người dùng.

Khi triển khai đề tài, nhóm tách từng nghiệp vụ lớn rồi lần theo luồng dữ liệu từ màn hình tương tác đến lớp xử lý cuối. Hệ thống được tổ chức thành ba khối rõ ràng: giao diện người dùng, lõi desktop native và backend tài liệu. Hai phần tích hợp Google Drive và runtime AI được nhóm thiết kế riêng về quyền truy cập, phạm vi tệp và cơ chế hủy giữa chừng. Các tình huống dễ phát sinh lỗi thực tế như đổi tài liệu lúc AI đang trả lời, tệp bị phần mềm khác sửa bên ngoài, lệch bố cục khi chuyển Office hay tác vụ vượt ngưỡng cũng được tính toán từ đầu.

Sản phẩm hiện tại đã hoàn thiện các công cụ xử lý PDF chính, một không gian làm việc tập trung và bộ kiểm thử trải đều ở Java, TypeScript lẫn Rust. Trợ lý AI kết nối qua Antigravity CLI. Khi người dùng hỏi trên toàn bộ tài liệu, ứng dụng chuyển bản PDF đang mở qua IPC để tạo tệp tạm cho CLI đọc theo cấu hình runtime. Nếu câu hỏi dẫn đến yêu cầu chỉnh sửa, phản hồi sẽ được dịch thành lời gọi công cụ của ứng dụng rồi mở bản xem trước cho người dùng xác nhận.

Điểm chính mà đề tài giải quyết là gắn kết các thao tác đọc, biên tập PDF với cơ chế quản lý dữ liệu và tiến trình trên nhiều môi trường chạy khác nhau. Dù vậy, phiên bản hiện tại vẫn còn vài hạn chế cần tiếp tục xử lý: tài liệu hướng dẫn có chỗ chưa kịp cập nhật theo mã mới nhất, ứng dụng còn phụ thuộc backend và runtime ngoài, việc chuyển PDF sang Office khó giữ nguyên hoàn toàn cấu trúc gốc, và bộ kiểm thử đầu cuối trên bản cài đặt thực tế vẫn đang thiếu. Thời gian tới, nhóm ưu tiên chốt chặt quy ước giao tiếp giữa các lớp, bổ sung biên bản nghiệm thu và hiển thị rõ hơn thông tin quyền riêng tư trước khi thêm tính năng mới.

Từ khóa: PDF Office; ứng dụng desktop; Tauri; React; Rust; Spring Boot; xử lý tài liệu; trợ lý AI; Google Drive; kiến trúc không trạng thái.

<a id="danh-mục-từ-viết-tắt"></a>

## DANH MỤC TỪ VIẾT TẮT

<a id="bảng-1-danh-mục-từ-viết-tắt-sử-dụng-trong-báo-cáo"></a>

**Bảng 1. Danh mục từ viết tắt sử dụng trong báo cáo**

| Thuật ngữ | Diễn giải | Ý nghĩa trong đề tài |
| --- | --- | --- |
| AI | Artificial Intelligence | Trợ lý phân tích và đề xuất thao tác tài liệu |
| API | Application Programming Interface | Giao diện gọi dịch vụ giữa các thành phần |
| CLI | Command Line Interface | Runtime AI được desktop điều khiển bằng tiến trình |
| DTO | Data Transfer Object | Cấu trúc dữ liệu trao đổi ở biên dịch vụ |
| HTTP | Hypertext Transfer Protocol | Kênh giao tiếp với backend và dịch vụ ngoài |
| IPC | Inter Process Communication | Cầu nối giữa WebView và lõi Rust |
| JSON | JavaScript Object Notation | Định dạng thông điệp và phản hồi công cụ |
| OCR | Optical Character Recognition | Nhận dạng chữ trong tài liệu dạng ảnh |
| PDF | Portable Document Format | Định dạng tài liệu trung tâm của hệ thống |
| PKCE | Proof Key for Code Exchange | Cơ chế bảo vệ luồng cấp mã OAuth cho desktop |
| PTY | Pseudo Terminal | Kênh điều khiển phiên đăng nhập của CLI |
| REST | Representational State Transfer | Cách tổ chức các điểm cuối xử lý tài liệu |
| UI | User Interface | Các màn hình và thành phần tương tác |
| UX | User Experience | Trải nghiệm hoàn thành tác vụ của người dùng |
| WASM | WebAssembly | Môi trường chạy engine PDFium trong WebView |

Để thống nhất cách gọi, “backend” trong báo cáo chỉ dịch vụ Spring Boot xử lý tài liệu; “lõi native” là phần Rust của Tauri; còn “runtime AI” chỉ tệp thực thi CLI đi kèm ứng dụng desktop. Ba thành phần này có vòng đời và nhiệm vụ tách biệt. Ngoài ra, “tệp gốc” là tài liệu đầu vào trước khi biến đổi, còn “bản hiện tại” chỉ dữ liệu người dùng đang mở hoặc chỉnh sửa trong không gian làm việc.

## MỤC LỤC

- [LỜI CẢM ƠN](#lời-cảm-ơn)
- [LỜI MỞ ĐẦU](#lời-mở-đầu)
- [TÓM TẮT](#tóm-tắt)
- [DANH MỤC TỪ VIẾT TẮT](#danh-mục-từ-viết-tắt)
- [CHƯƠNG 1 TỔNG QUAN CƠ SỞ VÀ YÊU CẦU](#chương-1-tổng-quan-cơ-sở-và-yêu-cầu)
  - [1.1 Bối cảnh bài toán và mục tiêu đề tài](#11-bối-cảnh-bài-toán-và-mục-tiêu-đề-tài)
  - [1.2 Đối tượng, phạm vi và cách tiếp cận](#12-đối-tượng-phạm-vi-và-cách-tiếp-cận)
  - [1.3 Đặc thù định dạng PDF và các phép biến đổi tài liệu](#13-đặc-thù-định-dạng-pdf-và-các-phép-biến-đổi-tài-liệu)
  - [1.4 Lựa chọn kiến trúc desktop lai web và tập engine xử lý](#14-lựa-chọn-kiến-trúc-desktop-lai-web-và-tập-engine-xử-lý)
  - [1.5 Tác nhân và yêu cầu chức năng](#15-tác-nhân-và-yêu-cầu-chức-năng)
  - [1.6 Yêu cầu phi chức năng](#16-yêu-cầu-phi-chức-năng)
  - [1.7 Luồng nghiệp vụ tổng quát và các ngoại lệ](#17-luồng-nghiệp-vụ-tổng-quát-và-các-ngoại-lệ)
- [CHƯƠNG 2 KIẾN TRÚC HỆ THỐNG VÀ THIẾT KẾ DỮ LIỆU](#chương-2-kiến-trúc-hệ-thống-và-thiết-kế-dữ-liệu)
  - [2.1 Kiến trúc tổng thể và phân lớp trách nhiệm](#21-kiến-trúc-tổng-thể-và-phân-lớp-trách-nhiệm)
  - [2.2 Giao tiếp liên tầng và thiết kế backend không trạng thái](#22-giao-tiếp-liên-tầng-và-thiết-kế-backend-không-trạng-thái)
  - [2.3 Thiết kế lưu trữ và vòng đời dữ liệu](#23-thiết-kế-lưu-trữ-và-vòng-đời-dữ-liệu)
  - [2.4 Mô hình trạng thái tài liệu và tính nhất quán khi lưu](#24-mô-hình-trạng-thái-tài-liệu-và-tính-nhất-quán-khi-lưu)
  - [2.5 Cơ chế phân quyền và chế độ xử lý cục bộ](#25-cơ-chế-phân-quyền-và-chế-độ-xử-lý-cục-bộ)
  - [2.6 Kiến trúc trợ lý AI](#26-kiến-trúc-trợ-lý-ai)
  - [2.7 Tích hợp Google Drive và phạm vi cấp quyền](#27-tích-hợp-google-drive-và-phạm-vi-cấp-quyền)
  - [2.8 Kiểm soát tài nguyên, ngoại lệ và các đánh đổi thiết kế](#28-kiểm-soát-tài-nguyên-ngoại-lệ-và-các-đánh-đổi-thiết-kế)
- [CHƯƠNG 3 THIẾT KẾ GIAO DIỆN VÀ LUỒNG SỬ DỤNG](#chương-3-thiết-kế-giao-diện-và-luồng-sử-dụng)
  - [3.1 Tổ chức không gian làm việc và quản lý tệp gần đây](#31-tổ-chức-không-gian-làm-việc-và-quản-lý-tệp-gần-đây)
  - [3.2 Trình xem PDF và tổ chức trang](#32-trình-xem-pdf-và-tổ-chức-trang)
  - [3.3 Danh mục công cụ và biểu mẫu tham số](#33-danh-mục-công-cụ-và-biểu-mẫu-tham-số)
  - [3.4 Giao diện trợ lý AI và cấu hình kết nối](#34-giao-diện-trợ-lý-ai-và-cấu-hình-kết-nối)
  - [3.5 Giao diện Google Drive và chọn tệp được cấp quyền](#35-giao-diện-google-drive-và-chọn-tệp-được-cấp-quyền)
  - [3.6 Trạng thái phản hồi, khả năng tiếp cận và ánh xạ kỹ thuật](#36-trạng-thái-phản-hồi-khả-năng-tiếp-cận-và-ánh-xạ-kỹ-thuật)
- [CHƯƠNG 4 CÁC PHÂN HỆ XỬ LÝ VÀ TÍCH HỢP](#chương-4-các-phân-hệ-xử-lý-và-tích-hợp)
  - [4.1 Khởi động, mở tệp và quản lý phiên làm việc](#41-khởi-động-mở-tệp-và-quản-lý-phiên-làm-việc)
  - [4.2 Xem, chú thích, ký tay và lưu bản hiện hành](#42-xem-chú-thích-ký-tay-và-lưu-bản-hiện-hành)
  - [4.3 Biến đổi cấu trúc, hình học và tách tài liệu](#43-biến-đổi-cấu-trúc-hình-học-và-tách-tài-liệu)
  - [4.4 Tối ưu hóa, bổ sung nội dung và tệp đính kèm](#44-tối-ưu-hóa-bổ-sung-nội-dung-và-tệp-đính-kèm)
  - [4.5 Chuyển đổi tài liệu Office sang PDF](#45-chuyển-đổi-tài-liệu-office-sang-pdf)
  - [4.6 Xuất PDF sang định dạng Office, ảnh và văn bản](#46-xuất-pdf-sang-định-dạng-office-ảnh-và-văn-bản)
  - [4.7 Bảo vệ tài liệu, watermark và quyền thao tác](#47-bảo-vệ-tài-liệu-watermark-và-quyền-thao-tác)
  - [4.8 Đăng nhập CLI, hỏi đáp và điều phối công cụ AI](#48-đăng-nhập-cli-hỏi-đáp-và-điều-phối-công-cụ-ai)
  - [4.9 Mở lưu Google Drive và xử lý lỗi xuyên tầng](#49-mở-lưu-google-drive-và-xử-lý-lỗi-xuyên-tầng)
- [CHƯƠNG 5 KIỂM CHỨNG ĐÁNH GIÁ VÀ HƯỚNG PHÁT TRIỂN](#chương-5-kiểm-chứng-đánh-giá-và-hướng-phát-triển)
  - [5.1 Phạm vi đánh giá và nguồn bằng chứng](#51-phạm-vi-đánh-giá-và-nguồn-bằng-chứng)
  - [5.2 Hiện trạng kiểm thử trên ba tầng](#52-hiện-trạng-kiểm-thử-trên-ba-tầng)
  - [5.3 Kế hoạch đánh giá chất lượng tài liệu đầu ra](#53-kế-hoạch-đánh-giá-chất-lượng-tài-liệu-đầu-ra)
  - [5.4 Kế hoạch kiểm thử tài nguyên, riêng tư và khôi phục](#54-kế-hoạch-kiểm-thử-tài-nguyên-riêng-tư-và-khôi-phục)
  - [5.5 Build đóng gói và điều kiện phát hành](#55-build-đóng-gói-và-điều-kiện-phát-hành)
  - [5.6 Hạn chế hiện tại và bài học kinh nghiệm](#56-hạn-chế-hiện-tại-và-bài-học-kinh-nghiệm)
  - [5.7 Lộ trình hoàn thiện theo mức ưu tiên](#57-lộ-trình-hoàn-thiện-theo-mức-ưu-tiên)
- [KẾT LUẬN](#kết-luận)
- [TÀI LIỆU THAM KHẢO](#tài-liệu-tham-khảo)
- [PHỤ LỤC A MÔI TRƯỜNG VÀ QUY TRÌNH CÀI ĐẶT](#phụ-lục-a-môi-trường-và-quy-trình-cài-đặt)
  - [A.1 Điều kiện chuẩn bị](#a1-điều-kiện-chuẩn-bị)
  - [A.2 Chạy backend bằng Docker](#a2-chạy-backend-bằng-docker)
  - [A.3 Chạy backend trực tiếp](#a3-chạy-backend-trực-tiếp)
  - [A.4 Phát triển và build desktop](#a4-phát-triển-và-build-desktop)
  - [A.5 Cấu hình và kiểm tra](#a5-cấu-hình-và-kiểm-tra)
  - [A.6 Lệnh kiểm tra hiện có](#a6-lệnh-kiểm-tra-hiện-có)
- [PHỤ LỤC B DANH MỤC NHÓM API](#phụ-lục-b-danh-mục-nhóm-api)
  - [B.1 AiCliController](#b1-aiclicontroller)
  - [B.2 PdfConvertController](#b2-pdfconvertcontroller)
  - [B.3 PdfGeneralController](#b3-pdfgeneralcontroller)
  - [B.4 PdfMiscController](#b4-pdfmisccontroller)
  - [B.5 PdfSecurityController](#b5-pdfsecuritycontroller)
- [PHỤ LỤC C DANH MỤC MÃ NGUỒN VÀ CẦU NỐI](#phụ-lục-c-danh-mục-mã-nguồn-và-cầu-nối)
  - [C.1 Frontend và quản lý tài liệu](#c1-frontend-và-quản-lý-tài-liệu)
  - [C.2 Backend Java](#c2-backend-java)
  - [C.3 Native Rust và lệnh IPC](#c3-native-rust-và-lệnh-ipc)
  - [C.4 Công cụ AI được khai báo](#c4-công-cụ-ai-được-khai-báo)
- [PHỤ LỤC D TRÍCH ĐOẠN MÃ VÀ HỢP ĐỒNG TRA CỨU](#phụ-lục-d-trích-đoạn-mã-và-hợp-đồng-tra-cứu)
  - [D.1 Giới hạn PDF truyền vào native](#d1-giới-hạn-pdf-truyền-vào-native)
  - [D.2 Truyền PDF hiện hành qua IPC](#d2-truyền-pdf-hiện-hành-qua-ipc)
  - [D.3 Thực thi chuỗi công cụ trên đầu ra PDF](#d3-thực-thi-chuỗi-công-cụ-trên-đầu-ra-pdf)
  - [D.4 Nguyên tắc cập nhật hợp đồng](#d4-nguyên-tắc-cập-nhật-hợp-đồng)
- [PHỤ LỤC E MẪU BIÊN BẢN NGHIỆM THU](#phụ-lục-e-mẫu-biên-bản-nghiệm-thu)
  - [E.1 Thông tin của một lần kiểm tra](#e1-thông-tin-của-một-lần-kiểm-tra)
  - [E.2 Tập kịch bản tối thiểu](#e2-tập-kịch-bản-tối-thiểu)

## DANH MỤC BẢNG

- [Bảng 1. Danh mục từ viết tắt sử dụng trong báo cáo](#bảng-1-danh-mục-từ-viết-tắt-sử-dụng-trong-báo-cáo)
- [Bảng 2. Mục tiêu và dấu hiệu hoàn thành có thể đối chiếu](#bảng-2-mục-tiêu-và-dấu-hiệu-hoàn-thành-có-thể-đối-chiếu)
- [Bảng 3. Phạm vi nghiên cứu và giới hạn](#bảng-3-phạm-vi-nghiên-cứu-và-giới-hạn)
- [Bảng 4. Nhóm biến đổi và tiêu chí kiểm tra](#bảng-4-nhóm-biến-đổi-và-tiêu-chí-kiểm-tra)
- [Bảng 5. Công nghệ xử lý tài liệu trong kho mã](#bảng-5-công-nghệ-xử-lý-tài-liệu-trong-kho-mã)
- [Bảng 6. Ma trận yêu cầu chức năng của hệ thống](#bảng-6-ma-trận-yêu-cầu-chức-năng-của-hệ-thống)
- [Bảng 7. Yêu cầu phi chức năng và cách kiểm chứng](#bảng-7-yêu-cầu-phi-chức-năng-và-cách-kiểm-chứng)
- [Bảng 8. Các lớp của kiến trúc và đầu mối đại diện](#bảng-8-các-lớp-của-kiến-trúc-và-đầu-mối-đại-diện)
- [Bảng 9. Nhóm dịch vụ backend](#bảng-9-nhóm-dịch-vụ-backend)
- [Bảng 10. Phân loại dữ liệu theo nơi giữ và thời gian tồn tại](#bảng-10-phân-loại-dữ-liệu-theo-nơi-giữ-và-thời-gian-tồn-tại)
- [Bảng 11. Các trạng thái tài liệu cần phân biệt](#bảng-11-các-trạng-thái-tài-liệu-cần-phân-biệt)
- [Bảng 12. Các lớp kiểm soát quyền và trách nhiệm](#bảng-12-các-lớp-kiểm-soát-quyền-và-trách-nhiệm)
- [Bảng 13. Hai nhánh tương tác AI](#bảng-13-hai-nhánh-tương-tác-ai)
- [Bảng 14. Một số giới hạn được đối chiếu trong mã và cấu hình](#bảng-14-một-số-giới-hạn-được-đối-chiếu-trong-mã-và-cấu-hình)
- [Bảng 15. Đánh đổi kiến trúc và biện pháp quản lý](#bảng-15-đánh-đổi-kiến-trúc-và-biện-pháp-quản-lý)
- [Bảng 16. Phân khu giao diện và mục đích sử dụng](#bảng-16-phân-khu-giao-diện-và-mục-đích-sử-dụng)
- [Bảng 17. Các chức năng trình xem và điểm cần kiểm tra](#bảng-17-các-chức-năng-trình-xem-và-điểm-cần-kiểm-tra)
- [Bảng 18. Ánh xạ ý định người dùng tới nhóm công cụ](#bảng-18-ánh-xạ-ý-định-người-dùng-tới-nhóm-công-cụ)
- [Bảng 19. Trạng thái AI và phản hồi cần có](#bảng-19-trạng-thái-ai-và-phản-hồi-cần-có)
- [Bảng 20. Các tình huống sử dụng Drive](#bảng-20-các-tình-huống-sử-dụng-drive)
- [Bảng 21. Ánh xạ khu vực giao diện tới trách nhiệm xử lý](#bảng-21-ánh-xạ-khu-vực-giao-diện-tới-trách-nhiệm-xử-lý)
- [Bảng 22. Phiếu chức năng mở tài liệu và khôi phục phiên](#bảng-22-phiếu-chức-năng-mở-tài-liệu-và-khôi-phục-phiên)
- [Bảng 23. Phiếu chức năng chú thích ký tên và lưu PDF](#bảng-23-phiếu-chức-năng-chú-thích-ký-tên-và-lưu-pdf)
- [Bảng 24. Phiếu chức năng biên tập tập trang và tách tài liệu PDF](#bảng-24-phiếu-chức-năng-biên-tập-tập-trang-và-tách-tài-liệu-pdf)
- [Bảng 25. Phiếu chức năng tối ưu hoặc bổ sung nội dung PDF](#bảng-25-phiếu-chức-năng-tối-ưu-hoặc-bổ-sung-nội-dung-pdf)
- [Bảng 26. Phiếu chức năng chuyển tài liệu Office thành PDF](#bảng-26-phiếu-chức-năng-chuyển-tài-liệu-office-thành-pdf)
- [Bảng 27. Phiếu chức năng bảo vệ tài liệu theo quyền hợp lệ](#bảng-27-phiếu-chức-năng-bảo-vệ-tài-liệu-theo-quyền-hợp-lệ)
- [Bảng 28. Phiếu chức năng hỏi AI và xử lý công cụ tài liệu](#bảng-28-phiếu-chức-năng-hỏi-ai-và-xử-lý-công-cụ-tài-liệu)
- [Bảng 29. Nguồn bằng chứng và giới hạn sử dụng](#bảng-29-nguồn-bằng-chứng-và-giới-hạn-sử-dụng)
- [Bảng 30. Nhóm kiểm thử Java và hành vi được thể hiện trong mã test](#bảng-30-nhóm-kiểm-thử-java-và-hành-vi-được-thể-hiện-trong-mã-test)
- [Bảng 31. Bằng chứng kiểm thử client và rủi ro tương ứng](#bảng-31-bằng-chứng-kiểm-thử-client-và-rủi-ro-tương-ứng)
- [Bảng 32. Bộ dữ liệu nghiệm thu đề xuất](#bảng-32-bộ-dữ-liệu-nghiệm-thu-đề-xuất)
- [Bảng 33. Kịch bản kiểm thử phi chức năng đề xuất](#bảng-33-kịch-bản-kiểm-thử-phi-chức-năng-đề-xuất)
- [Bảng 34. Các lớp kiểm tra trước phát hành](#bảng-34-các-lớp-kiểm-tra-trước-phát-hành)
- [Bảng 35. Hạn chế và ảnh hưởng đối với sử dụng hoặc bảo trì](#bảng-35-hạn-chế-và-ảnh-hưởng-đối-với-sử-dụng-hoặc-bảo-trì)
- [Bảng 36. Lộ trình đề xuất và điều kiện hoàn thành](#bảng-36-lộ-trình-đề-xuất-và-điều-kiện-hoàn-thành)
- [Bảng 37. Thành phần môi trường phát triển và vai trò](#bảng-37-thành-phần-môi-trường-phát-triển-và-vai-trò)
- [Bảng 38. Cấu hình cần kiểm tra trước khi chạy](#bảng-38-cấu-hình-cần-kiểm-tra-trước-khi-chạy)
- [Bảng 39. Điểm cuối trong AiCliController](#bảng-39-điểm-cuối-trong-aiclicontroller)
- [Bảng 40. Điểm cuối trong PdfConvertController](#bảng-40-điểm-cuối-trong-pdfconvertcontroller)
- [Bảng 41. Điểm cuối trong PdfGeneralController](#bảng-41-điểm-cuối-trong-pdfgeneralcontroller)
- [Bảng 42. Điểm cuối trong PdfMiscController](#bảng-42-điểm-cuối-trong-pdfmisccontroller)
- [Bảng 43. Điểm cuối trong PdfSecurityController](#bảng-43-điểm-cuối-trong-pdfsecuritycontroller)
- [Bảng 44. Các đầu mối frontend phục vụ tra cứu](#bảng-44-các-đầu-mối-frontend-phục-vụ-tra-cứu)
- [Bảng 45. Các lớp Java cần tra cứu khi bảo trì](#bảng-45-các-lớp-java-cần-tra-cứu-khi-bảo-trì)
- [Bảng 46. Module native và trách nhiệm](#bảng-46-module-native-và-trách-nhiệm)
- [Bảng 47. Danh mục công cụ chỉnh sửa trong aiEditTools](#bảng-47-danh-mục-công-cụ-chỉnh-sửa-trong-aiedittools)
- [Bảng 48. Các trường cần ghi trong biên bản](#bảng-48-các-trường-cần-ghi-trong-biên-bản)
- [Bảng 49. Kịch bản nghiệm thu xuyên tầng](#bảng-49-kịch-bản-nghiệm-thu-xuyên-tầng)

## DANH MỤC HÌNH

- [Hình 1. Kiến trúc tổng thể của ứng dụng HVH PDF](#hình-1-kiến-trúc-tổng-thể-của-ứng-dụng-hvh-pdf)
- [Hình 2. Các kênh trao đổi dữ liệu chính trong hệ thống](#hình-2-các-kênh-trao-đổi-dữ-liệu-chính-trong-hệ-thống)
- [Hình 3. Vòng đời từ tệp đầu vào đến kết quả được lưu](#hình-3-vòng-đời-từ-tệp-đầu-vào-đến-kết-quả-được-lưu)
- [Hình 4. Luồng hỏi toàn tài liệu và xử lý phản hồi AI](#hình-4-luồng-hỏi-toàn-tài-liệu-và-xử-lý-phản-hồi-ai)
- [Hình 5. Luồng cấp quyền và mở tệp Google Drive trên desktop](#hình-5-luồng-cấp-quyền-và-mở-tệp-google-drive-trên-desktop)
- [Hình 6. Không gian trình xem và bảng công cụ PDF trong ảnh giao diện của dự án](#hình-6-không-gian-trình-xem-và-bảng-công-cụ-pdf-trong-ảnh-giao-diện-của-dự-án)
- [Hình 7. Danh sách tệp gần đây và trạng thái tài liệu đang mở](#hình-7-danh-sách-tệp-gần-đây-và-trạng-thái-tài-liệu-đang-mở)
- [Hình 8. Mô hình chọn trang từ nhiều tài liệu để tạo đầu ra mới](#hình-8-mô-hình-chọn-trang-từ-nhiều-tài-liệu-để-tạo-đầu-ra-mới)
- [Hình 9. Trợ lý AI đặt cạnh tài liệu và liên kết điều hướng theo trang](#hình-9-trợ-lý-ai-đặt-cạnh-tài-liệu-và-liên-kết-điều-hướng-theo-trang)
- [Hình 10. Khu vực cấu hình tài khoản model và mức suy luận của trợ lý AI](#hình-10-khu-vực-cấu-hình-tài-khoản-model-và-mức-suy-luận-của-trợ-lý-ai)
- [Hình 11. Danh sách Drive giới hạn theo quyền tệp đã cấp cho ứng dụng](#hình-11-danh-sách-drive-giới-hạn-theo-quyền-tệp-đã-cấp-cho-ứng-dụng)

<a id="chương-1-tổng-quan-cơ-sở-và-yêu-cầu"></a>

## CHƯƠNG 1 TỔNG QUAN CƠ SỞ VÀ YÊU CẦU

<a id="11-bối-cảnh-bài-toán-và-mục-tiêu-đề-tài"></a>

### 1.1 Bối cảnh bài toán và mục tiêu đề tài

Một quy trình làm việc quen thuộc với hồ sơ thường bắt đầu từ tệp PDF nhận qua email. Người dùng mở ra đọc, đánh dấu vài đoạn, tách riêng mấy trang quan trọng, chuyển bảng số liệu sang Excel rồi gửi lại bản đã chỉnh. Nếu mỗi bước dùng một phần mềm riêng, thư mục làm việc rất nhanh đầy tệp trung gian và khó nhớ bản nào mới nhất. Còn nếu tải lên các trang web miễn phí, người dùng lại phải băn khoăn dữ liệu của mình được lưu ở đâu và trong bao lâu.

HVH PDF được nhóm thiết kế để đưa những thao tác lặp lại đó về một màn hình làm việc duy nhất. Người dùng luôn thấy rõ mình đang mở tệp nào, tác vụ nào đang chạy và kết quả đã lưu hay chưa. Các công cụ đặt ngay cạnh trình xem để tránh chuyển cửa sổ liên tục, trong khi việc xử lý nặng được đẩy ra ngoài luồng giao diện. Song song với sự tiện lợi, hệ thống cũng cho phép theo dõi rõ dữ liệu đi qua những lớp nào.

Ngay cả thao tác quen thuộc như tách trang PDF cũng đi qua nhiều chặng xử lý: người dùng chọn trang trên màn hình, giao diện chuyển lựa chọn thành danh sách chỉ số, kiểm tra điều kiện tệp, gửi sang backend rồi nạp lại kết quả để xem trước. Chỉ cần một tầng hiểu lệch cấu trúc dữ liệu là thứ tự trang hoặc trạng thái hoàn tất sẽ sai ngay. Vì vậy, thiết kế của HVH PDF tập trung vào cả hai mặt: hoàn thiện bộ công cụ và giữ chặt quy ước phối hợp giữa các lớp.

Nhóm giới hạn bài toán ở nhu cầu xử lý tài liệu của cá nhân và nhóm nhỏ, không hướng tới hệ thống quản trị hồ sơ doanh nghiệp có luồng duyệt nhiều cấp hay đồng chỉnh sửa trực tuyến. Mục tiêu chính là xây dựng một ứng dụng desktop mở và xử lý ổn các tệp PDF phổ biến, tích hợp trợ lý AI ngay trong cùng luồng làm việc, với tiêu chí đánh giá đặt trực tiếp trên hành vi quan sát được.

Với trình xem, yêu cầu cơ bản là mở tệp mượt, nhảy trang đúng, tìm kiếm nhanh, ghi chú được và báo rõ khi có thay đổi chưa lưu. Với nhóm công cụ xử lý, kết quả phải kiểm chứng trên chính tệp đầu ra: đúng số trang, đúng thứ tự, đúng chiều xoay, mở lại không lỗi và tải đúng định dạng. Riêng phần AI, việc trả về một đoạn chữ chưa thể xem là xong; câu trả lời phải khớp với tài liệu đang mở, còn thao tác chỉnh sửa phải sinh ra đầu ra hợp lệ.

Về kiến trúc, nhóm chia rạch ròi nhiệm vụ cho WebView, Rust và backend. Giao diện lo trạng thái tương tác; Rust giữ các thao tác chạm đến hệ điều hành và tiến trình; backend phụ trách các phép biến đổi tài liệu. Cách phân tầng này chỉ thực sự có ích khi ta dễ dàng lần theo một yêu cầu từ đầu đến cuối: biết chỗ nào kiểm tra dữ liệu vào, chỗ nào tạo tệp kết quả và chỗ nào dọn tài nguyên.

<a id="bảng-2-mục-tiêu-và-dấu-hiệu-hoàn-thành-có-thể-đối-chiếu"></a>

**Bảng 2. Mục tiêu và dấu hiệu hoàn thành có thể đối chiếu**

| Mã | Mục tiêu | Dấu hiệu đối chiếu |
| --- | --- | --- |
| MT01 | Tập trung thao tác tài liệu | Có Workbench, trình xem và bảng công cụ |
| MT02 | Biến đổi PDF theo yêu cầu | Dịch vụ trả tệp PDF hoặc ZIP đúng loại |
| MT03 | Chuyển đổi định dạng | Có luồng gọi engine và kiểm tra đầu ra |
| MT04 | Hỗ trợ AI theo tài liệu | Gắn yêu cầu với bản PDF hoặc trích đoạn hiện tại |
| MT05 | Quản lý đích lưu | Có lưu cục bộ, xuất kết quả và kết nối Drive |
| MT06 | Hỗ trợ bảo trì | Có lớp kiểm thử, cấu hình và danh mục tra cứu |

Bảng mục tiêu trên giúp nhóm rà soát mức độ hoàn thiện của từng hạng mục theo dấu hiệu cụ thể thay vì đếm số lượng thư viện đã cài. Riêng khả năng phát hành đa nền tảng (MSI, DMG, AppImage) phụ thuộc vào cấu hình đóng gói kèm quá trình chạy thử trên từng hệ điều hành đích, nội dung này sẽ được phân tích sâu ở Chương 5.

<a id="12-đối-tượng-phạm-vi-và-cách-tiếp-cận"></a>

### 1.2 Đối tượng, phạm vi và cách tiếp cận

Đề tài tập trung vào bốn mảng chính: kiến trúc ứng dụng desktop lai web, các chức năng xử lý PDF và Office, cơ chế quản lý tiến trình AI và kết nối lưu trữ đám mây từ máy khách. Nhóm phân tích xuyên suốt từ lúc mở tệp đến khi lưu hoặc hủy kết quả, kể cả các tình huống bất thường như mất kết nối, tệp hỏng, thiếu quyền hay người dùng chuyển tài liệu khác khi tác vụ cũ chưa chạy xong.

Ở phía backend, dịch vụ chỉ nhận yêu cầu rồi trả kết quả, không quản lý tài khoản, không có cơ sở dữ liệu ứng dụng và không giữ kho tài liệu lâu dài. Phần ứng dụng desktop sẽ lo trạng thái tài liệu đang mở, dữ liệu hỗ trợ trải nghiệm và các thao tác đĩa. Tuy nhiên, backend không có cơ sở dữ liệu chẳng có nghĩa toàn hệ thống không lưu gì cả: IndexedDB, tệp cấu hình và tệp tạm trên máy vẫn cần được kiểm soát chặt về quyền truy cập lẫn thời gian tồn tại.

<a id="bảng-3-phạm-vi-nghiên-cứu-và-giới-hạn"></a>

**Bảng 3. Phạm vi nghiên cứu và giới hạn**

| Thành phần | Nội dung thuộc phạm vi | Giới hạn trình bày |
| --- | --- | --- |
| Desktop | Mở, xem, chú thích, tổ chức và lưu tệp | Chưa coi là hệ thống cộng tác nhiều người |
| Backend | PDF, chuyển đổi Office, dữ liệu tạm | Không cung cấp kho hồ sơ và tài khoản |
| AI | Đọc tài liệu, hỏi đáp, đề xuất công cụ | Không bảo đảm câu trả lời luôn chính xác |
| Google Drive | Tệp được ứng dụng hoặc người dùng cấp quyền | Không duyệt toàn bộ Drive mặc định |
| Phát hành | Cấu hình và luồng build đa nền tảng | Cần nghiệm thu bộ cài thực tế |

Khi bắt tay vào thiết kế, nhóm phân loại tác vụ dựa trên đầu vào, đầu ra và yêu cầu tài nguyên. Những thao tác cần phản hồi tức thì được đặt ngay ở client; việc đụng đến hệ điều hành chuyển qua Rust; còn các phép chuyển đổi cần engine chuyên dụng đẩy xuống backend. Với mỗi luồng, nhóm xác định rõ bên gọi, cấu trúc dữ liệu gửi nhận và cách xử lý khi phát sinh lỗi.

Song song với mã nghiệp vụ, nhóm xây dựng các bộ kiểm thử đơn vị và thành phần để kiểm soát các tình huống dễ phát sinh lỗi. Khi tổng hợp báo cáo, nhóm bám sát luồng gọi thực tế trong mã nguồn thay vì gom mọi tính năng từng ghi trong tài liệu cũ — đặc biệt ở phần trợ lý AI, nơi phiên bản hiện tại gọi trực tiếp qua Antigravity CLI và lệnh Rust thay cho mô hình API cũ.

Nhờ cách làm theo từng luồng, nhóm giữ được mạch liên kết giữa yêu cầu, giao diện và dịch vụ dù dự án dùng tới ba ngôn ngữ khác nhau. Quá trình rà soát này cũng giúp phát hiện sớm các đoạn tài liệu hướng dẫn bị lệch so với mã mới cập nhật. Danh mục vị trí mã nguồn được đưa vào phụ lục để người đọc tiện tra cứu lại khi cần.

<a id="13-đặc-thù-định-dạng-pdf-và-các-phép-biến-đổi-tài-liệu"></a>

### 1.3 Đặc thù định dạng PDF và các phép biến đổi tài liệu

Về bản chất, PDF lưu nội dung trang như tập hợp các đối tượng rời gồm văn bản, ảnh, phông chữ và lệnh vẽ đồ họa. Một khung nhìn giống bảng biểu chưa chắc đã có cấu trúc hàng cột bên dưới; chữ trong bản scan nhiều khi chỉ là điểm ảnh. Chính khoảng cách giữa hình thức hiển thị và cấu trúc lưu trữ khiến việc chuyển PDF sang định dạng chỉnh sửa được không phải lúc nào cũng giữ trọn bố cục và ngữ nghĩa gốc.

Những thao tác cấu trúc như ghép, tách hay xoay trang dễ đặt tiêu chí kiểm tra hơn: đúng tập trang, đúng thứ tự và đúng góc xoay. Chuyển PDF sang Word hay Excel khó hơn nhiều vì công cụ phải tự đoán lại đoạn văn, ô bảng, vị trí ảnh và kiểu chữ. Bởi vậy, xuất ra được tệp đúng đuôi mới chỉ là bước đầu; cần mở tệp kết quả lên xem có chỉnh sửa tự nhiên và dùng được cho công việc hay không.

Một tệp PDF ngoài phần nhìn thấy còn có thể mang theo chú thích, dấu trang, tệp đính kèm và biểu mẫu nhập liệu. Không phải phép biến đổi nào cũng giữ nguyên được hết những thành phần phụ này. Khi tách trang, liên kết dấu trang có thể bị lệch; khi xuất trang ra ảnh, hình thức trông giống hệt nhưng lớp chữ để tìm kiếm sẽ mất hẳn. Nhóm xem mức độ bảo toàn các thuộc tính này là một tiêu chí kiểm tra độc lập.

<a id="bảng-4-nhóm-biến-đổi-và-tiêu-chí-kiểm-tra"></a>

**Bảng 4. Nhóm biến đổi và tiêu chí kiểm tra**

| Nhóm | Ví dụ | Tiêu chí chính |
| --- | --- | --- |
| Cấu trúc trang | Ghép, tách, sắp xếp | Đúng số trang và đúng thứ tự |
| Hình học trang | Xoay, cắt, co giãn | Đúng vùng hiển thị và kích thước |
| Nội dung bổ sung | Đánh số, watermark | Đúng vị trí, phông chữ và phạm vi |
| Trích xuất | Văn bản, ảnh, tệp đính kèm | Đúng nội dung và kiểu đầu ra |
| Chuyển đổi | PDF sang Office hoặc ảnh | Mở lại được, bố cục phù hợp mục đích |

Quyền bên trong bản thân tệp PDF cũng là một điều kiện nghiệp vụ bắt buộc. Nếu tài liệu khóa quyền trích xuất hoặc sắp xếp lại trang, ứng dụng phải từ chối thao tác tương ứng hoặc yêu cầu nhập mật khẩu hợp lệ. Các chức năng đặt và gỡ mật khẩu mà nhóm cài đặt chỉ sử dụng cơ chế chuẩn của thư viện khi người dùng có đủ quyền và mật khẩu đúng.

Apache PDFBox 3 nạp tài liệu thông qua lớp Loader và đòi hỏi quản lý vòng đời tài nguyên đọc ghi rất chặt [4]. Với một backend phục vụ nhiều yêu cầu nối tiếp, việc đóng luồng tài liệu đúng lúc, tách riêng tệp vào với tệp ra và giải phóng bộ nhớ quan trọng chẳng kém gì bản thân thuật toán xử lý.

<a id="14-lựa-chọn-kiến-trúc-desktop-lai-web-và-tập-engine-xử-lý"></a>

### 1.4 Lựa chọn kiến trúc desktop lai web và tập engine xử lý

Mô hình desktop lai web cho phép dựng giao diện bằng công nghệ web nhưng vẫn chạy gọn trong khung ứng dụng native. Với HVH PDF, React phụ trách màn hình và trạng thái tương tác, còn Tauri cung cấp cửa sổ ứng dụng cùng cầu nối xuống Rust. Vì Tauri dùng sẵn WebView của từng hệ điều hành, nhóm phải tính đến sự khác biệt giữa Windows, macOS và Linux ngay từ lúc đóng gói và kiểm thử [2].

Lợi thế dễ thấy là tận dụng được hệ sinh thái web để làm các giao diện nhiều thanh công cụ, hộp thoại và bảng điều khiển phức tạp. Những tương tác như kéo thả, kéo giãn vùng xem, tìm nhanh công cụ hay hiển thị Markdown đều tổ chức gọn thành các component React. Phía dưới, Rust lo các phần đụng tới hệ điều hành như chọn tệp, in ấn, kho khóa bảo mật và gọi tiến trình ngoài.

Chạy trong WebView không làm nhẹ đi bài toán kiểm soát quyền. Mọi dữ liệu gửi từ giao diện qua IPC đều phải được kiểm tra kỹ trước khi chạm vào hệ thống tệp hay lệnh hệ điều hành. Một đường dẫn đúng cú pháp vẫn có thể trỏ ra ngoài thư mục cho phép, và một gói JSON hợp lệ vẫn có thể mang tham số sai nghiệp vụ. Nguyên tắc của nhóm là đặt chốt kiểm tra ngay tại lớp nắm quyền thực thi [3].

Để dự án dễ bảo trì về sau, nhóm giữ khá chặt việc tách trách nhiệm giữa các tầng. Nếu từng component giao diện tự gọi API hoặc tự ghép đường dẫn lưu tệp, cách xử lý giữa các màn hình sẽ nhanh chóng vênh nhau. Trong HVH PDF, các service và hook gom phần logic dùng chung lại một chỗ; component chủ yếu nhận thao tác người dùng và hiển thị trạng thái.

Nhóm chọn Tauri vì sự ăn khớp với kiến trúc ba tầng và nhu cầu tích hợp mã Rust cho các thao tác hệ thống, chứ không dựa trên giả định rằng framework này luôn nhẹ hơn mọi lựa chọn khác. Do chưa có một engine đơn lẻ nào xử lý tốt mọi tác vụ PDF, HVH PDF kết hợp nhiều công cụ chuyên biệt: EmbedPDF đi cùng PDFium WASM cho trình xem, Apache PDFBox cho các phép xử lý cấu trúc ở backend, LibreOffice cho chuyển đổi tài liệu văn phòng và qpdf cho tối ưu hóa tệp.

Ở frontend, các plugin của EmbedPDF được khai báo tách biệt cho render, cuộn trang, thu phóng, bôi đen, tìm kiếm, chú thích và dấu trang. Cách tổ chức dạng plugin rất hợp khi cần tự thiết kế toàn bộ giao diện trình xem [5]. Phía backend, controller chỉ điều phối sang các service chuyên trách thay vì nhồi thuật toán xử lý trực tiếp vào endpoint HTTP, nhờ vậy từng phép biến đổi có thể viết unit test độc lập.

Dùng nhiều engine cũng kéo theo rủi ro mỗi công cụ hiểu trang, phông chữ và đối tượng theo một kiểu hơi khác nhau. Một tệp hiển thị đẹp trong WebView chưa chắc chuyển sang Word hay Excel giữ được đúng bố cục; một lệnh nén giảm dung lượng tốt có thể làm ảnh bị mờ đi. Vì thế, mỗi chức năng cần tiêu chí kiểm tra đầu ra riêng, không thể chỉ dựa vào một thông báo thành công chung.

<a id="bảng-5-công-nghệ-xử-lý-tài-liệu-trong-kho-mã"></a>

**Bảng 5. Công nghệ xử lý tài liệu trong kho mã**

| Thành phần | Vai trò | Cơ sở đối chiếu |
| --- | --- | --- |
| EmbedPDF và PDFium WASM | Xem và tương tác PDF | Khai báo plugin trong frontend |
| pdf-lib | Một số thao tác PDF phía máy khách | Dịch vụ dấu trang và xử lý tài liệu |
| PDFBox 3.0.8 | Thao tác và trích xuất PDF ở Java | Khai báo trong pom.xml |
| LibreOffice | Chuyển đổi tài liệu văn phòng | OfficeConversionService và runner |
| qpdf | Hỗ trợ tối ưu theo luồng xử lý | PdfContentService và cấu hình công cụ |
| JSZip | Đọc gói kết quả nhiều tệp | Dịch vụ và giao diện xem trước |

Nguyên tắc phân bổ của nhóm là đặt tác vụ ở nơi có sẵn dữ liệu và môi trường chạy phù hợp nhất. Thao tác xem cần phản hồi tức thì nên giữ ở client. Tác vụ gọi phần mềm ngoài đòi hỏi môi trường cài đặt và giới hạn tiến trình nên điều phối ở backend. Những việc liên quan đến hệ điều hành được giao hẳn cho Rust để không phải nới rộng quyền cho giao diện.

Chất lượng đầu ra phụ thuộc rất nhiều vào dữ liệu mẫu lẫn môi trường chạy. Tệp thiếu phông nhúng, chứa ảnh độ phân giải quá lớn hoặc có cấu trúc dị biệt đều dễ làm lệch kết quả. Khi đánh giá giữa các phiên bản, nhóm cần giữ cố định bộ tài liệu thử nghiệm đại diện và ghi rõ phiên bản từng công cụ đi kèm.

<a id="15-tác-nhân-và-yêu-cầu-chức-năng"></a>

### 1.5 Tác nhân và yêu cầu chức năng

Người dùng chính của HVH PDF là cá nhân làm việc với tài liệu PDF ngay trên máy tính. Thiết kế hiện tại không có vai trò quản trị hay tài khoản riêng trên backend. Quyền thao tác đến từ quyền đọc ghi tệp của hệ điều hành, giới hạn bảo vệ bên trong bản PDF và quyền đã cấp cho dịch vụ ngoài. Hai tài khoản AI và Google Drive phục vụ hai tích hợp độc lập, không phải phiên đăng nhập chung của ứng dụng.

Bên cạnh người dùng, hệ thống tương tác với bốn thành phần hỗ trợ: hệ điều hành, backend xử lý tài liệu, runtime AI và Google. Hệ điều hành cung cấp hộp thoại chọn tệp, máy in, kho khóa và thông báo. Backend nhận tệp cùng tham số rồi trả kết quả biến đổi. Runtime AI chạy suy luận theo tài khoản và cấu hình hiện có, còn Google xử lý cấp quyền và truy cập tệp Drive. Xác định rõ từng thành phần giúp nhóm khoanh vùng nhanh nguyên nhân mỗi khi một luồng bị lỗi.

<a id="bảng-6-ma-trận-yêu-cầu-chức-năng-của-hệ-thống"></a>

**Bảng 6. Ma trận yêu cầu chức năng của hệ thống**

| Mã | Yêu cầu | Kết quả quan sát được |
| --- | --- | --- |
| FR01 | Mở tài liệu từ đĩa và kéo thả | Tài liệu xuất hiện trong Workbench |
| FR02 | Xem và điều hướng PDF | Trang hiện tại, thu phóng và tìm kiếm phản hồi |
| FR03 | Chú thích và ký tên bằng thao tác giao diện | Thay đổi có thể xem và xuất lại |
| FR04 | Tổ chức trang và nhiều tệp | Tập trang đầu ra đúng lựa chọn |
| FR05 | Tách, ghép và tối ưu PDF | Có PDF hoặc ZIP kết quả |
| FR06 | Chuyển đổi định dạng | Có đầu ra đúng loại được chọn |
| FR07 | Quản lý tệp gần đây và đích lưu | Người dùng tìm và mở lại được tài liệu |
| FR08 | Hỏi AI theo tài liệu hoặc trích đoạn | Phản hồi gắn với ngữ cảnh đang làm việc |
| FR09 | Xem trước kết quả AI | Có bước kiểm tra trước khi tải hoặc lưu |
| FR10 | Kết nối Google Drive | Mở hoặc lưu tệp trong quyền được cấp |

Từng yêu cầu chức năng sẽ được tách rõ điều kiện đầu vào, luồng chính và các ngoại lệ ở các chương sau. Chẳng hạn, FR08 phải tính đến trường hợp tài liệu có lớp chữ hay chỉ là ảnh quét, bản đang mở có sửa đổi chưa lưu hay không, và câu trả lời cũ có còn khớp với tệp hiện tại không. Với FR10, luồng phải xử lý gọn khi người dùng hủy cấp quyền giữa chừng hoặc chỉ chia sẻ vài tệp lẻ.

Những yêu cầu gắn với tài khoản ngoài như trợ lý AI hay Google Drive còn phụ thuộc vào trạng thái mạng và phiên xác thực hợp lệ. Vì vậy, từng luồng nghiệp vụ ở các chương sau đều tách riêng kịch bản chạy bình thường và các nhánh lỗi kết nối hoặc hết phiên.

<a id="16-yêu-cầu-phi-chức-năng"></a>

### 1.6 Yêu cầu phi chức năng

Yêu cầu phi chức năng quyết định chất lượng vận hành thực tế của hệ thống. Với phần mềm tài liệu, độ chính xác dữ liệu luôn đứng trước tốc độ phản hồi. Lưu xong thật nhanh nhưng ghi đè nhầm phiên bản là lỗi nghiêm trọng. Tương tự, một câu trả lời AI trả về rất sớm nhưng lại thuộc tài liệu vừa đóng tuyệt đối không được hiện lên màn hình tài liệu mới.

Bài toán quyền riêng tư cần nhìn tách bạch theo từng luồng dữ liệu. Mở xem trong WebView, gửi tệp sang backend và đẩy tệp cho runtime AI là ba đường đi hoàn toàn khác nhau. Khi bật chế độ chỉ xử lý cục bộ, hệ thống phải chặn đúng các đường đi không phù hợp ở nhiều tầng. Chính sách này chỉ thực sự đáng tin khi giao diện, service và lõi native hiểu thống nhất và có kiểm thử hồi quy bảo vệ.

<a id="bảng-7-yêu-cầu-phi-chức-năng-và-cách-kiểm-chứng"></a>

**Bảng 7. Yêu cầu phi chức năng và cách kiểm chứng**

| Mã | Yêu cầu | Tiêu chí chấp nhận đề xuất |
| --- | --- | --- |
| NFR01 | Bảo toàn tệp đầu vào | Không ghi đè khi người dùng chưa chọn lưu |
| NFR02 | Phản hồi giao diện | Có trạng thái xử lý, lỗi và hủy tác vụ dài |
| NFR03 | Kiểm soát dữ liệu ra ngoài | Chế độ cục bộ chặn luồng mạng theo chính sách |
| NFR04 | Quản lý tài nguyên | Có giới hạn dung lượng, timeout và dọn tệp tạm |
| NFR05 | Tính nhất quán | Phản hồi gắn với tài liệu và phiên yêu cầu |
| NFR06 | Khả năng bảo trì | Phân tách module và định dạng dữ liệu trao đổi rõ ràng |
| NFR07 | Khả năng tiếp cận | Điều hướng bàn phím và thông báo có ngữ nghĩa |
| NFR08 | Khả năng triển khai | Cấu hình, bộ cài và quy trình kiểm tra tái lập |

Các chỉ số hiệu năng luôn gắn chặt với bộ tệp mẫu và cấu hình phần cứng. Do đó, báo cáo không đặt sẵn con số thời gian xử lý hay tỷ lệ nén cố định ở bước phân tích yêu cầu, mà xây dựng kịch bản đo thời gian khởi động, thời gian mở trang đầu và mức tiêu thụ tài nguyên ở Chương 5.

Trải nghiệm người dùng thể hiện rất rõ qua cách ứng dụng báo lỗi. Người dùng cần biết ngay sự cố đến từ việc backend chưa chạy, định dạng tệp không hỗ trợ hay phiên dịch vụ ngoài đã hết hạn. Một dòng báo chung chung kiểu “có lỗi xảy ra” hầu như không giúp ích gì. Do đó, nhóm ánh xạ mã lỗi kỹ thuật sang thông báo đi kèm gợi ý hành động cụ thể như chọn tệp khác, đăng nhập lại hoặc đợi backend sẵn sàng.

Những yêu cầu phi chức năng này chi phối trực tiếp cách viết mã ngay từ đầu chứ không đợi đến cuối mới kiểm tra. Lấy ví dụ tính năng hủy tác vụ: phải thiết kế mã định danh yêu cầu và cơ chế dừng tiến trình từ gốc, chứ không đơn giản là gắn thêm một nút Dừng trên màn hình.

<a id="17-luồng-nghiệp-vụ-tổng-quát-và-các-ngoại-lệ"></a>

### 1.7 Luồng nghiệp vụ tổng quát và các ngoại lệ

Một phiên làm việc điển hình đi qua năm bước nối tiếp: (1) khởi động ứng dụng và chọn nguồn tệp; (2) đọc, tìm kiếm hoặc thêm chú thích trên trình xem; (3) gọi công cụ PDF, chuyển định dạng hoặc hỏi trợ lý AI; (4) xem trước kết quả trung gian ngay trong không gian làm việc; và (5) xác nhận lưu vào đích mong muốn hoặc hủy bỏ. Việc tách bước tạo kết quả khỏi bước ghi đĩa giúp giảm đáng kể nguy cơ ghi đè nhầm tài liệu gốc.

Thử hình dung tình huống tách hai phần của một báo cáo để gửi riêng cho đồng nghiệp. Người dùng mở PDF, chọn các khoảng trang, chạy lệnh tách, kiểm tra hai tệp trong gói ZIP kết quả rồi lưu dưới tên mới. Nếu tài liệu đang mở có chỉnh sửa chưa lưu, hệ thống phải thống nhất rõ là thao tác tách chạy trên bản trên đĩa hay bản đang sửa. Lựa chọn hợp lý là xử lý trực tiếp trên bản người dùng đang nhìn thấy, và quy ước này cần đồng nhất giữa các service.

Ngoại lệ có thể xảy ra ở bất cứ chặng nào. Backend mất kết nối thì trình xem cục bộ vẫn phải chạy bình thường, không bị văng theo. Tệp PDF chỉ có ảnh quét không có lớp chữ thì luồng trích xuất phải báo rõ giới hạn thay vì đoán bừa nội dung. Phiên Google Drive hết hạn thì cho phép kết nối lại mà không làm mất phần đang sửa dở. Khi công cụ sinh ra nhiều tệp, tên từng tệp trong gói ZIP phải đặt mạch lạc để tránh lưu nhầm.

Một nhóm tình huống rắc rối khác là phản hồi về muộn khi người dùng bấm Dừng, chuyển sang tệp khác hoặc đóng khung AI giữa chừng. Trong các tình huống này, giao diện cần gửi tín hiệu hủy xuống đúng lớp đang chạy tiến trình nền, đồng thời loại bỏ mọi kết quả trả về không còn khớp với ngữ cảnh hiện tại.

Khung luồng nghiệp vụ và các nhánh ngoại lệ trên làm cơ sở trực tiếp cho thiết kế kiến trúc ở Chương 2 cũng như đặc tả từng phân hệ xử lý ở Chương 4.

<a id="chương-2-kiến-trúc-hệ-thống-và-thiết-kế-dữ-liệu"></a>

## CHƯƠNG 2 KIẾN TRÚC HỆ THỐNG VÀ THIẾT KẾ DỮ LIỆU

<a id="21-kiến-trúc-tổng-thể-và-phân-lớp-trách-nhiệm"></a>

### 2.1 Kiến trúc tổng thể và phân lớp trách nhiệm

HVH PDF vận hành trên ba môi trường thực thi chính. React chạy trong WebView lo phần không gian làm việc và tương tác người dùng. Rust nằm trong tiến trình Tauri đảm nhiệm các năng lực native như đọc ghi tệp, in ấn, kho khóa và điều phối CLI. Spring Boot phụ trách các phép biến đổi PDF thông qua HTTP. Ngoài ba khối nội bộ này là hệ điều hành, Google Drive và dịch vụ AI mà runtime kết nối theo tài khoản người dùng.

Trách nhiệm giữa các tầng được phân chia khá gọn. Giao diện giữ quyền quyết định lựa chọn nào đang có hiệu lực và hiển thị kết quả ra màn hình. Lõi native thực hiện các thao tác tác động trực tiếp lên máy tính. Backend kiểm tra tệp, xác thực tham số rồi gọi đúng engine xử lý. Kiến trúc này không đòi hỏi backend phải lưu danh tính hay lịch sử tệp của người dùng để hoàn thành một yêu cầu.

<a id="hình-1-kiến-trúc-tổng-thể-của-ứng-dụng-hvh-pdf"></a>

```mermaid
flowchart TB
    subgraph Client["Ứng dụng Desktop (Tauri 2)"]
        WebView["Frontend WebView (React / Vite / EmbedPDF)<br/>Workbench, FilesPage, Bảng công cụ, Trợ lý AI"]
        Rust["Lõi Native (Rust / Tauri Commands)<br/>Đọc ghi tệp, In ấn, Kho khóa OS, Điều phối CLI"]
        WebView <-->|"IPC Commands & Events"| Rust
    end

    subgraph Backend["Backend Spring Boot 3.5 (Java 21 - Stateless)"]
        API["REST Controllers & Services"]
        Engines["PDFBox · LibreOffice · qpdf"]
        API --> Engines
    end

    subgraph External["Hệ điều hành & Dịch vụ ngoài"]
        OS["Hệ thống tệp & Kho khóa OS"]
        Drive["Google Drive API (OAuth PKCE / drive.file)"]
        AI["Antigravity CLI Runtime & Dịch vụ mô hình AI"]
    end

    WebView <-->|"HTTP Multipart (PDF / ZIP / JSON)"| API
    WebView <-->|"OAuth PKCE & Drive REST"| Drive
    Rust <-->|"File I/O & Keyring"| OS
    Rust <-->|"Subprocess / PTY / stream-json"| AI
```

*Hình 1. Kiến trúc tổng thể của ứng dụng HVH PDF*

Không phải thao tác nào cũng đi hết cả ba tầng. Đọc trang và phần lớn tương tác trên trình xem diễn ra gọn trong WebView; lưu tệp xuống đĩa hay chạy CLI đi qua lớp Rust; chuyển đổi tài liệu Office đẩy xuống backend; còn Google Drive kết nối thẳng từ máy khách theo quyền đã cấp. Phân định rõ từng đường đi giúp xác định chính xác vị trí kiểm tra lỗi và phạm vi tiếp xúc dữ liệu của mỗi chức năng.

<a id="bảng-8-các-lớp-của-kiến-trúc-và-đầu-mối-đại-diện"></a>

**Bảng 8. Các lớp của kiến trúc và đầu mối đại diện**

| Lớp | Đầu mối | Trách nhiệm |
| --- | --- | --- |
| Trình bày | Workbench, FilesPage, bảng công cụ | Thể hiện tài liệu và lựa chọn |
| Điều phối client | Hook, service và apiClient | Chuẩn bị đầu vào và xử lý kết quả |
| Native | Tauri commands và Rust | Tệp, tiến trình, thông tin xác thực |
| Dịch vụ HTTP | Controller và service Java | Kiểm tra và biến đổi tài liệu |
| Engine | PDFium, PDFBox, LibreOffice, qpdf | Thực hiện tác vụ chuyên biệt |

Sơ đồ kiến trúc mô tả ranh giới phân vai giữa các khối ở mức tổng quan; các ràng buộc cụ thể như khóa công cụ CLI hay giới hạn kết nối ở chế độ cục bộ sẽ được hiện thực và kiểm soát trực tiếp tại tầng cấu hình cùng mã thực thi của từng lớp.

<a id="22-giao-tiếp-liên-tầng-và-thiết-kế-backend-không-trạng-thái"></a>

### 2.2 Giao tiếp liên tầng và thiết kế backend không trạng thái

WebView và Rust trao đổi với nhau qua hai cơ chế: lệnh IPC và sự kiện. Mỗi lệnh IPC có tên gọi, bộ tham số, kiểu trả về và quy tắc báo lỗi rõ ràng. Ngược lại, sự kiện dùng cho những thay đổi phát sinh không đồng bộ như mở tệp từ hệ điều hành hay thông báo tệp trên đĩa thay đổi. Điểm khác biệt cốt lõi nằm ở tính chủ động: lệnh đi kèm một yêu cầu cụ thể từ giao diện, còn sự kiện có thể bắn lên bất cứ lúc nào.

Giữa frontend và backend, kênh giao tiếp chính là HTTP multipart cho các tác vụ có đính kèm tệp. Frontend gửi tài liệu kèm tham số, còn backend trả về dữ liệu nhị phân hoặc JSON tùy nghiệp vụ. Phản hồi PDF, ZIP và JSON không thể xử lý đánh đồng chỉ vì mã HTTP là 200. Client phải kiểm tra kỹ kiểu nội dung, tên tệp và bắt luôn tình huống phần thân thực chất là thông báo lỗi.

<a id="hình-2-các-kênh-trao-đổi-dữ-liệu-chính-trong-hệ-thống"></a>

```mermaid
flowchart LR
    UI["WebView (React)"]
    Rust["Tauri Native (Rust)"]
    BE["Spring Boot Backend"]
    CLI["Antigravity CLI"]
    Drive["Google Drive"]

    UI <-->|"Lệnh IPC & Sự kiện bất đồng bộ"| Rust
    UI <-->|"HTTP Multipart (PDF / ZIP / JSON)"| BE
    UI <-->|"OAuth PKCE + Drive API (drive.file)"| Drive
    Rust <-->|"stdin / stdout (stream-json) & PTY"| CLI
```

*Hình 2. Các kênh trao đổi dữ liệu chính trong hệ thống*

Ở luồng CLI, Rust giao tiếp với tệp thực thi thông qua luồng nhập xuất chuẩn của tiến trình. Riêng bước đăng nhập phải mở PTY vì CLI có tương tác kiểu terminal. Luồng hỏi đáp hiện tại dùng định dạng stream-json; Rust lọc đúng sự kiện kết quả và kiểm tra cờ thành công trước khi đưa văn bản lên frontend. Tách bộ phân tích ở lớp Rust giúp giao diện không bị lệ thuộc vào định dạng dòng log hay mã màu terminal.

Một quy ước quan trọng tại ranh giới các lớp là chỉ số trang: người dùng quen đánh số từ 1, trong khi nhiều thư viện bên dưới đếm từ 0. Nhóm thống nhất một hàm chuyển đổi chung tại điểm tiếp nhận dữ liệu để tránh lỗi lệch trang khi tách hoặc sắp xếp lại tài liệu. Ở phía máy chủ, backend Spring Boot được tổ chức theo mô hình ba lớp controller – service – support, vận hành không trạng thái để mỗi yêu cầu tự mang đủ dữ liệu đầu vào mà không cần cơ sở dữ liệu người dùng.

Tính không trạng thái ở backend nghĩa là mỗi yêu cầu tự mang đủ dữ liệu cần thiết; server không dựa vào phiên đăng nhập hay tài liệu lưu lại từ lần gọi trước. Cách thiết kế này bỏ được phụ thuộc cơ sở dữ liệu và giúp thay thế tiến trình server rất nhẹ nhàng. Dù vậy, trong lúc xử lý một yêu cầu vẫn phát sinh nhiều tài nguyên tạm như tệp upload, đối tượng PDF đang mở, tiến trình LibreOffice và bộ đệm đầu ra. Tất cả đều phải được giải phóng gọn gàng ở cả nhánh thành công lẫn nhánh lỗi.

<a id="bảng-9-nhóm-dịch-vụ-backend"></a>

**Bảng 9. Nhóm dịch vụ backend**

| Nhóm | Thành phần đại diện | Đầu ra chủ yếu |
| --- | --- | --- |
| Trang và bố cục | PdfPageService | PDF sau biến đổi |
| Tách tài liệu | PdfSplitService | PDF hoặc ZIP nhiều phần |
| Nội dung và tối ưu | PdfContentService | PDF, ảnh hoặc báo cáo JSON |
| Bảo vệ tài liệu | PdfSecurityService | PDF theo mật khẩu và quyền hợp lệ |
| Tệp đính kèm | PdfAttachmentService | Danh sách JSON, PDF hoặc ZIP |
| Chuyển đổi | OfficeConversionService và dịch vụ chuyển đổi | PDF, Office, ảnh, văn bản |

SecurityConfig cùng bộ test PublicApiTests thể hiện rõ mô hình API xử lý mở, không yêu cầu phiên tài khoản ứng dụng. Thiết kế này hợp lý khi backend chạy ngay trên máy người dùng hoặc trong mạng nội bộ đã kiểm soát. Nếu sau này triển khai ra Internet, hệ thống cần bổ sung lớp xác thực và giới hạn tải ở tầng hạ tầng. CORS chỉ là cơ chế của trình duyệt, không thể đóng vai trò xác thực người gọi hay chặn các client ngoài trình duyệt.

Một nguyên tắc nhóm giữ xuyên suốt là mọi lỗi trả về phải mang thông tin nghiệp vụ rõ ràng. Tệp không phải PDF, chuỗi trang nhập sai và thiếu công cụ chuyển đổi ngoài là ba nguyên nhân hoàn toàn khác nhau. ApiExceptionHandler phối hợp với PdfException gom toàn bộ việc ánh xạ lỗi về một đầu mối, giúp frontend gợi ý đúng cách xử lý thay vì chỉ báo thất bại chung chung.

Danh sách chi tiết từng endpoint được trình bày đầy đủ ở Phụ lục B. Phần thân chương chỉ điểm qua các nhóm giao tiếp chính để giữ mạch kiến trúc gọn gàng.

<a id="23-thiết-kế-lưu-trữ-và-vòng-đời-dữ-liệu"></a>

### 2.3 Thiết kế lưu trữ và vòng đời dữ liệu

Hệ thống sử dụng bốn dạng lưu trữ cho các mục đích khác nhau. Tệp trên đĩa là tài liệu thuộc về người dùng và là nơi lưu trữ lâu dài. IndexedDB giữ danh sách tệp, thư mục và trạng thái phục vụ giao diện desktop. Kho khóa của hệ điều hành bảo vệ các thông tin cấu hình nhạy cảm. Cuối cùng, thư mục tạm ở backend và CLI chỉ tồn tại trong vòng đời của một tác vụ.

Danh sách “gần đây” không phải là một kho sao lưu đầy đủ. Tùy nguồn mở mà mỗi mục gần đây có thể chứa bản sao dữ liệu cục bộ hoặc chỉ là đường dẫn trỏ tới tệp trên đĩa. Khi tệp gốc bị đổi tên hay xóa bên ngoài ứng dụng, thao tác mở lại phải phát hiện ra ngay. Các service xử lý disk link và prune missing recent files giúp phân biệt rõ nguồn tệp, tránh cảnh hiện tên tệp cũ trong danh sách dù tệp đã biến mất.

<a id="bảng-10-phân-loại-dữ-liệu-theo-nơi-giữ-và-thời-gian-tồn-tại"></a>

**Bảng 10. Phân loại dữ liệu theo nơi giữ và thời gian tồn tại**

| Dữ liệu | Nơi giữ | Vòng đời dự kiến |
| --- | --- | --- |
| Tài liệu gốc | Đĩa hoặc Drive | Theo quyết định của người dùng |
| Bản hiện tại | Bộ nhớ và trạng thái Workbench | Trong thời gian mở và chỉnh sửa |
| Danh sách gần đây | Lưu trữ cục bộ | Qua nhiều phiên theo chính sách ứng dụng |
| Cấu hình AI | Kho khóa hệ điều hành | Đến khi thay đổi hoặc ngắt kết nối |
| Tệp xử lý backend | Không gian tạm theo yêu cầu | Kết thúc khi xử lý và dọn xong |
| PDF cho CLI | Thư mục tạm của lần chạy | Theo vòng đời tác vụ native |

TempWorkspaceService tạo thư mục làm việc riêng cho từng yêu cầu, chuẩn hóa tên tệp và tự dọn sạch khi đóng luồng. Cơ chế này tách biệt dữ liệu giữa các tác vụ chạy song song và tránh trùng tên. Tuy nhiên, việc dọn dẹp theo luồng bình thường không đảm bảo sạch sẽ nếu máy mất điện hoặc tiến trình bị ngắt đột ngột; kịch bản kiểm thử phục hồi cần rà soát cả thư mục tạm sót lại lẫn dung lượng đĩa.

Với tài liệu nhạy cảm, cần theo dõi đủ mọi điểm dữ liệu đi qua trong suốt phiên chạy. Khi frontend đổi tệp PDF sang Base64 để gửi xuống Rust giải mã, ngoài tệp tạm trên đĩa còn có bản sao nằm trong bộ nhớ. Bản thân Base64 là định dạng đóng gói để truyền qua IPC, hoàn toàn không có tác dụng mã hóa, nên cơ chế quản lý vòng đời dữ liệu phải dọn sạch cả bộ nhớ đệm lẫn tệp tạm sau khi kết thúc tác vụ.

<a id="24-mô-hình-trạng-thái-tài-liệu-và-tính-nhất-quán-khi-lưu"></a>

### 2.4 Mô hình trạng thái tài liệu và tính nhất quán khi lưu

Mỗi tài liệu mở trong Workbench được quản lý bằng tập thuộc tính gồm nguồn tệp, dữ liệu hiện tại, số phiên bản sửa đổi, cờ chưa lưu và liên kết đĩa nếu có. Dựa riêng vào tên tệp rất dễ nhầm khi hai thư mục khác nhau chứa tệp trùng tên hoặc tệp bị đổi tên ngoài hệ điều hành. Bộ thuộc tính đầy đủ này giúp hệ thống đối chiếu chính xác xem phản hồi hay lệnh lưu có còn khớp với tài liệu đang mở hay không.

Khi người dùng đã sửa nội dung trên ứng dụng, bản đang mở sẽ khác với bản nằm trên đĩa. Nếu lúc đó có phần mềm khác cũng sửa tệp gốc, lệnh lưu đè của HVH PDF rất dễ làm mất công sức bên ngoài. Nhóm đã bố trí watcher theo dõi tệp, trạng thái đồng bộ đĩa và hộp thoại xử lý xung đột cho tình huống này. Hộp thoại đưa ra ba lựa chọn rõ ràng để người dùng tự quyết: giữ bản đang làm, nạp lại bản trên đĩa hoặc lưu sang tệp mới.

<a id="hình-3-vòng-đời-từ-tệp-đầu-vào-đến-kết-quả-được-lưu"></a>

```mermaid
flowchart LR
    Src["Tệp đầu vào (Đĩa cục bộ / Google Drive)"] --> Open["Đã mở trong Workbench"]
    Open --> Edit["Chỉnh sửa / Chú thích / Chạy công cụ"]
    Edit --> Result["Tạo kết quả mới & Xem trước"]
    Result --> Conflict{"Tệp gốc trên đĩa có bị đổi?"}
    Conflict -- "Không" --> Save["Lưu đè đích hoặc Xuất tệp mới"]
    Conflict -- "Có (Xung đột đĩa)" --> Resolve["Người dùng chọn: Giữ bản đang làm / Nạp lại / Lưu tệp mới"]
    Resolve --> Save
```

*Hình 3. Vòng đời từ tệp đầu vào đến kết quả được lưu*

<a id="bảng-11-các-trạng-thái-tài-liệu-cần-phân-biệt"></a>

**Bảng 11. Các trạng thái tài liệu cần phân biệt**

| Trạng thái | Ý nghĩa | Hành vi giao diện phù hợp |
| --- | --- | --- |
| Đã mở | Có dữ liệu để xem | Cho phép tác vụ hợp lệ |
| Đã sửa | Bản hiện tại khác bản đã lưu | Hiện dấu thay đổi và xác nhận khi đóng |
| Đang xử lý | Có tác vụ sử dụng một bản dữ liệu | Hiện tiến độ và khả năng hủy |
| Có kết quả | Đã tạo đầu ra mới | Cho xem trước và chọn đích lưu |
| Xung đột đĩa | Nguồn bên ngoài đã đổi | Yêu cầu quyết định trước khi ghi đè |
| Không còn nguồn | Liên kết đĩa bị mất | Cho mở từ bản còn giữ hoặc chọn lại |

Lưu và xuất là hai thao tác gần nhau nhưng mang ý nghĩa khác biệt. Lưu ghi cập nhật thẳng vào đích gắn với tài liệu hiện tại, còn xuất tạo ra một bản độc lập ở định dạng hoặc vị trí mới. Thông báo thành công phải khớp đúng với hành động vừa xong. Nhận được dữ liệu HTTP hay tạo xong Blob trên bộ nhớ chưa có nghĩa tệp đã ghi an toàn xuống ổ đĩa.

Mô hình quản lý trạng thái này cũng được dùng để bảo vệ luồng AI. Hễ tài liệu đổi sang tệp khác hoặc có bản sửa mới, các yêu cầu cũ lập tức hết hiệu lực, nhờ đó câu trả lời hay tệp kết quả không bị gán nhầm vào phiên bản đã cũ.

<a id="25-cơ-chế-phân-quyền-và-chế-độ-xử-lý-cục-bộ"></a>

### 2.5 Cơ chế phân quyền và chế độ xử lý cục bộ

Quyền thao tác trong HVH PDF là tổng hợp từ nhiều lớp kiểm soát. Hệ điều hành quyết định ứng dụng được đọc ghi ở thư mục nào; cấu trúc PDF quy định tệp có cho phép chỉnh sửa hay trích xuất không; OAuth giới hạn các tệp Google Drive được phép chạm tới; còn chính sách kết nối của ứng dụng kiểm soát việc bật tắt backend và AI. Mỗi lớp giữ một vai trò riêng, bổ trợ lẫn nhau chứ không thay nhau được.

Ở lớp native, Rust kiểm tra cờ local_processing_only trước khi khởi chạy bất kỳ lệnh CLI nào, trong khi frontend đồng bộ trạng thái bật/tắt điều khiển để người dùng biết rõ lý do một tính năng bị khóa. Đặt chốt kiểm tra ở cả hai phía ngăn việc gọi thẳng qua IPC vượt qua trạng thái giao diện.

<a id="bảng-12-các-lớp-kiểm-soát-quyền-và-trách-nhiệm"></a>

**Bảng 12. Các lớp kiểm soát quyền và trách nhiệm**

| Lớp kiểm soát | Đối tượng | Yêu cầu thiết kế |
| --- | --- | --- |
| Hệ điều hành | Đường dẫn, ghi tệp và kho khóa | Xử lý rõ lỗi thiếu quyền hoặc khóa tệp |
| PDF | Đọc, trích xuất và tổ chức trang | Kiểm tra trước phép biến đổi liên quan |
| Chính sách kết nối | Backend, AI và tích hợp mạng | Chặn nhất quán ở UI và lớp thực thi |
| OAuth Drive | Tập tệp được cấp quyền | Dùng phạm vi drive.file |
| CLI | Công cụ và không gian làm việc | Giới hạn theo chế độ và kiểm tra runtime |

Về mặt nghiệp vụ, chế độ xử lý cục bộ cần phân biệt rõ giữa thao tác chạy ngay trong WebView (xem, chú thích) với thao tác gọi tới backend đặt trên localhost hoặc dịch vụ bên ngoài. Khi người dùng kích hoạt chế độ này, giao diện khóa các công cụ phụ thuộc mạng và thông báo rõ phạm vi đang áp dụng.

Navigation guard của Tauri đóng vai trò thêm một lớp bảo vệ, ngăn WebView tự điều hướng ra các trang web ngoài phạm vi ứng dụng. Tính năng mở trình duyệt hệ thống để đăng nhập không được phép phá vỡ giới hạn này. Cả luồng OAuth lẫn CLI đều đi qua các lệnh chuyên biệt có kiểm tra URL và trạng thái phiên.

<a id="26-kiến-trúc-trợ-lý-ai"></a>

### 2.6 Kiến trúc trợ lý AI

Luồng AI hiện tại lấy trực tiếp dữ liệu từ bản PDF người dùng đang mở. Frontend chuyển tệp thành chuỗi Base64, ghép prompt từ câu hỏi mới cùng lịch sử trò chuyện gần đây rồi gọi lệnh ai_cli_run qua IPC. Rust giải mã lại tệp PDF, kiểm tra ngưỡng dung lượng, tạo thư mục tạm riêng và ghi ra tệp doc.pdf. Tiến trình CLI được khởi chạy gói gọn trong thư mục đó, giao tiếp theo chuẩn stream-json rồi trả sự kiện kết quả về để frontend tách thành câu trả lời hoặc danh sách công cụ cần thực thi.

Khi đính kèm PDF, cấu hình CLI chỉ mở công cụ read_file và khóa quyền truy cập ra ngoài thư mục làm việc. Toàn bộ nhóm công cụ ghi tệp, chạy lệnh hệ thống, truy cập URL và MCP đều nằm trong danh sách từ chối. Ngược lại, ở nhánh hỏi trên đoạn văn bản trích chọn không kèm PDF, cấu hình khóa luôn cả công cụ đọc tệp. Do hai nhánh áp dụng hai mức quyền khác nhau, cách mô tả cũ rằng hệ thống “khóa toàn bộ native tool” không còn chính xác cho luồng hỏi toàn tài liệu.

<a id="hình-4-luồng-hỏi-toàn-tài-liệu-và-xử-lý-phản-hồi-ai"></a>

```mermaid
sequenceDiagram
    participant U as Người dùng
    participant UI as Frontend (React)
    participant R as Tauri Native (Rust)
    participant CLI as Antigravity CLI
    participant BE as Backend Java

    U->>UI: Nhập câu hỏi / yêu cầu trên PDF đang mở
    UI->>R: ai_cli_run (Base64 PDF + Prompt + Lịch sử)
    R->>R: Giải mã, kiểm tra ngưỡng 100 MB, ghi doc.pdf vào thư mục tạm
    R->>CLI: Khởi chạy trong workspace tạm (chỉ mở read_file, stream-json)
    CLI-->>R: Trả sự kiện kết quả
    R-->>UI: Văn bản phản hồi hoặc danh sách lệnh công cụ
    alt Trả lời văn bản
        UI-->>U: Hiển thị câu trả lời & liên kết điều hướng trang
    else Thực thi công cụ chỉnh sửa
        UI->>BE: Gửi lệnh xử lý (executeEditTool / tách trang)
        BE-->>UI: Trả PDF / ZIP kết quả
        UI-->>U: Mở PdfAiResultPreview để duyệt trước khi lưu
    end
```

*Hình 4. Luồng hỏi toàn tài liệu và xử lý phản hồi AI*

Hàm parseCliReply chỉ chấp nhận một trong hai dạng phản hồi: văn bản trả lời thông thường hoặc danh sách lệnh nằm trong nhóm tên được phép. Các lệnh chỉnh sửa sẽ chuyển sang executeEditTool, riêng thao tác tách sau trang đi qua endpoint ngữ cảnh phía Java. Với chuỗi nhiều công cụ liên tiếp, tệp PDF đầu ra của bước trước có thể làm đầu vào cho bước sau. Tuy nhiên, nếu một bước trả về gói nhiều tệp thì luồng không thể tự động coi nó như một PDF đơn để chạy tiếp.

<a id="bảng-13-hai-nhánh-tương-tác-ai"></a>

**Bảng 13. Hai nhánh tương tác AI**

| Đặc tính | Hỏi toàn tài liệu | Hỏi trích đoạn |
| --- | --- | --- |
| Đầu vào | Bản PDF hiện tại và câu hỏi | Văn bản được bôi đen và câu hỏi |
| Tệp tạm PDF | Có trong nhánh native | Không cần truyền toàn bộ tệp |
| Quyền đọc CLI | Theo workspace và cấu hình read_file | Nhánh cấu hình từ chối công cụ tệp |
| Đầu ra | Câu trả lời hoặc yêu cầu công cụ | Văn bản phản hồi |

Cần lưu ý một điểm quan trọng về bản chất vận hành: Antigravity CLI chạy tiến trình ngay trên máy người dùng để quản lý workspace tạm và kiểm soát quyền công cụ, nhưng việc suy luận ngôn ngữ vẫn phụ thuộc vào dịch vụ mô hình mà tài khoản CLI kết nối qua mạng. Do đó, chạy CLI cục bộ đồng nghĩa với việc giới hạn chặt quyền đọc ghi tệp tại máy khách, khác với mô hình AI suy luận hoàn toàn ngoại tuyến.

<a id="27-tích-hợp-google-drive-và-phạm-vi-cấp-quyền"></a>

### 2.7 Tích hợp Google Drive và phạm vi cấp quyền

Tích hợp Google Drive kết nối thẳng từ ứng dụng desktop mà không đi qua tài khoản trung gian trên backend PDF. Ứng dụng mở luồng cấp quyền ngay trên trình duyệt hệ thống kèm tham số state và PKCE, hứng callback qua cổng loopback rồi dùng mã cấp quyền để gọi API Drive. Cách ủy quyền qua trình duyệt hệ thống thay vì trình duyệt nhúng tuân theo đúng khuyến nghị OAuth cho ứng dụng native [7], [8].

Phạm vi quyền drive.file chỉ cho phép ứng dụng truy cập những tệp do chính nó tạo ra hoặc được người dùng chủ động chọn chia sẻ, thay vì đọc toàn bộ kho Drive [9]. Do đó, danh sách tệp hiển thị trong HVH PDF thường ít hơn so với lúc mở trực tiếp trên web Google Drive. Đây là cơ chế bảo vệ quyền riêng tư đúng thiết kế chứ không phải lỗi đồng bộ, nên giao diện cần giải thích ngắn gọn để người dùng biết cách chọn cấp quyền thêm tệp.

<a id="hình-5-luồng-cấp-quyền-và-mở-tệp-google-drive-trên-desktop"></a>

```mermaid
sequenceDiagram
    participant U as Người dùng
    participant App as HVH PDF Desktop
    participant B as Trình duyệt hệ thống
    participant G as Google OAuth & Drive API

    U->>App: Chọn kết nối Google Drive
    App->>B: Mở URL cấp quyền (state + PKCE + scope drive.file)
    B->>G: Người dùng đăng nhập và cấp quyền
    G-->>App: Callback kèm authorization code qua cổng loopback
    App->>G: Đổi code lấy access token
    U->>App: Chọn tệp từ Drive hoặc mở tệp được cấp quyền
    App->>G: Tải nội dung tệp theo quyền drive.file
    G-->>App: Dữ liệu PDF
    App-->>U: Mở tài liệu trong Workbench
```

*Hình 5. Luồng cấp quyền và mở tệp Google Drive trên desktop*

Dù tài khoản Drive và tài khoản AI có thể cùng thuộc hệ sinh thái Google, hai luồng xác thực này hoàn toàn tách rời nhau. Ngắt kết nối Drive không làm đăng xuất CLI, và việc AI đang trả lời bình thường cũng không có nghĩa Drive vẫn còn phiên hợp lệ. Tách bạch trạng thái giúp ứng dụng báo lỗi đúng chỗ và không đẩy người dùng nhầm sang màn hình đăng nhập khác.

Trong thực tế sử dụng, luồng Drive cần xử lý trọn vẹn các tình huống như người dùng hủy cấp quyền, callback quá hạn, phiên hết hiệu lực, tệp bị xóa hoặc bị thu hồi quyền chia sẻ. Ngoài ra, danh sách scope khai báo trong mã nguồn phải đồng bộ với cấu hình trên Google Cloud Console.

<a id="28-kiểm-soát-tài-nguyên-ngoại-lệ-và-các-đánh-đổi-thiết-kế"></a>

### 2.8 Kiểm soát tài nguyên, ngoại lệ và các đánh đổi thiết kế

Các phép xử lý tệp có thể tiêu tốn lượng lớn RAM, CPU và dung lượng ổ đĩa tạm; một tệp PDF dung lượng nhỏ nhưng chứa hàng trăm trang hoặc nhiều đối tượng đồ họa vẫn có thể làm nghẽn tiến trình. Do đó, bên cạnh ngưỡng dung lượng tải lên, hệ thống kết hợp giới hạn số tác vụ đồng thời, timeout và cơ chế dọn tài nguyên sau mỗi lượt chạy.

Ở phía backend, cấu hình đặt ngưỡng multipart 100 MB cho cả từng tệp lẫn tổng yêu cầu. Khi gửi nhiều tệp cùng lúc, tổng dung lượng tệp cộng với dữ liệu form phải nằm gọn trong hạn mức này. Riêng LibreOffice giới hạn mặc định tối đa 2 tiến trình chạy song song, thời gian xử lý 90 giây và thời gian chờ lấy lượt 30 giây. Đây là các thông số cấu hình khởi điểm của dự án, chưa phải ngưỡng tối ưu đã đo đạc cho mọi cấu hình máy.

<a id="bảng-14-một-số-giới-hạn-được-đối-chiếu-trong-mã-và-cấu-hình"></a>

**Bảng 14. Một số giới hạn được đối chiếu trong mã và cấu hình**

| Phạm vi | Giới hạn | Ý nghĩa |
| --- | --- | --- |
| Multipart backend | 100 MB cho yêu cầu | Từ chối dữ liệu vượt ngân sách upload |
| PDF đưa vào CLI | Tối đa 100 MB | Kiểm tra dữ liệu giải mã ở Rust |
| Context Java | 1 đến 2000 trang | Áp dụng cho endpoint ngữ cảnh tương ứng |
| Đọc trang bằng tool Java | 1 đến 5 trang mỗi lần | Giới hạn lượng văn bản của một lời gọi |
| LibreOffice | Mặc định 2 tiến trình | Giảm tranh chấp CPU và profile |
| Suy luận CLI | Timeout ngoài 250 giây | Giới hạn vòng đời lần chạy native |

Các ngưỡng kiểm soát đặt ở endpoint ngữ cảnh phía Java chỉ có hiệu lực trên luồng đó, không tự động áp dụng cho nhánh đọc PDF ở lõi native. Mỗi đường đi có đầu vào và chốt kiểm tra riêng. Nhóm ghi rõ phạm vi áp dụng của từng giới hạn để tránh hiểu nhầm rằng một lớp kiểm tra ở Java có thể bảo vệ luôn cho các lời gọi từ Rust.

Cơ chế hủy tác vụ chủ động tách biệt với timeout. Người dùng có thể bấm hủy ngay trước khi tiến trình con kịp khởi chạy hoặc lúc nó đang xử lý dở. Lõi native lưu mã định danh của từng yêu cầu để nhận biết cả trường hợp hủy sớm, còn frontend kiểm tra tín hiệu hủy trước và sau các điểm chờ bất đồng bộ. Phối hợp cả hai phía giúp ngăn tình trạng kết quả cũ trôi về làm sai màn hình mới.

Cuối cùng, thông báo lỗi trả ra màn hình phải chỉ rõ hướng xử lý cho người dùng. Hệ thống quá tải thì nhắc thử lại sau; chọn trang sai thì báo rõ vùng chọn không hợp lệ; thiếu công cụ ngoài thì hướng dẫn kiểm tra lại môi trường cài đặt.

Đặt các thành phần cạnh nhau, kiến trúc ba tầng giúp phân tán áp lực xử lý: client giữ độ mượt khi đọc và tương tác, Rust lo cầu nối hệ điều hành, còn backend gom các engine nặng mà không cần duy trì cơ sở dữ liệu. Đổi lại, nhóm phải quản lý nhiều điểm giao tiếp hơn — một thay đổi nhỏ ở định dạng chọn trang hay phiên bản CLI đều có thể ảnh hưởng dây chuyền từ giao diện, service, DTO tới bộ kiểm thử. Bảng dưới đây tổng hợp các đánh đổi chính và hướng kiểm soát tương ứng.

<a id="bảng-15-đánh-đổi-kiến-trúc-và-biện-pháp-quản-lý"></a>

**Bảng 15. Đánh đổi kiến trúc và biện pháp quản lý**

| Lựa chọn | Giá trị | Chi phí hoặc giới hạn | Hướng quản lý |
| --- | --- | --- | --- |
| WebView và Rust | Giao diện linh hoạt, có năng lực native | Cần kiểm tra IPC và khác biệt nền tảng | Quy ước lệnh IPC và kiểm thử biên |
| Backend riêng | Gom engine xử lý tài liệu | Cần kết nối và môi trường chạy | Healthcheck và thông báo khả dụng |
| Không CSDL server | Giảm dữ liệu lưu lâu dài | Khó tái sử dụng kết quả giữa yêu cầu | Quản lý phiên ở client phù hợp |
| CLI đóng gói | Giảm bước cài công cụ AI | Phụ thuộc runtime và dịch vụ ngoài | Khóa phiên bản và nghiệm thu bundle |
| Drive scope hẹp | Giảm quyền truy cập | Không thấy mọi tệp của tài khoản | Giải thích phạm vi và luồng chọn tệp |

Những đánh đổi này cho thấy ranh giới giao tiếp giữa WebView, Rust và backend chính là nơi dễ phát sinh lỗi hồi quy nhất, đòi hỏi thiết kế giao diện ở Chương 3 phải hiển thị minh bạch trạng thái từng thành phần để người dùng dễ kiểm soát.

<a id="chương-3-thiết-kế-giao-diện-và-luồng-sử-dụng"></a>

## CHƯƠNG 3 THIẾT KẾ GIAO DIỆN VÀ LUỒNG SỬ DỤNG

<a id="31-tổ-chức-không-gian-làm-việc-và-quản-lý-tệp-gần-đây"></a>

### 3.1 Tổ chức không gian làm việc và quản lý tệp gần đây

Giao diện HVH PDF xoay quanh tài liệu đang mở. Thanh điều hướng ngoài cùng chuyển đổi giữa các phân khu chính, cột trái liệt kê thư viện cùng nguồn tệp, vùng trung tâm hiển thị trang PDF, còn bảng phải gom toàn bộ công cụ xử lý. Bố cục này kéo thao tác chỉnh sửa về sát nội dung đang đọc mà vẫn giữ đủ chỗ cho phần quản lý tệp và cài đặt.

<a id="hình-6-không-gian-trình-xem-và-bảng-công-cụ-pdf-trong-ảnh-giao-diện-của-dự-án"></a>

![Hình 6. Không gian trình xem và bảng công cụ PDF trong ảnh giao diện của dự án](./frontend/1.png)

*Hình 6. Không gian trình xem và bảng công cụ PDF trong ảnh giao diện của dự án*

Khung hiển thị tài liệu chiếm diện tích lớn nhất ở giữa màn hình, kèm thanh chuyển trang phía dưới và bảng công cụ bên phải. Đặc thù của PDF là bố cục trang cố định, nên vùng xem rộng giúp người dùng căn vùng cắt, kiểm tra hướng trang hay đặt vị trí watermark trực quan hơn. Cơ chế kéo giãn kích thước từng phân khu phục vụ trực tiếp nhu cầu quan sát này chứ không đơn thuần là tùy chỉnh giao diện.

<a id="bảng-16-phân-khu-giao-diện-và-mục-đích-sử-dụng"></a>

**Bảng 16. Phân khu giao diện và mục đích sử dụng**

| Phân khu | Nội dung | Lợi ích đối với tác vụ |
| --- | --- | --- |
| Điều hướng | Chuyển trình xem, tệp và cài đặt | Giữ các khu vực nhất quán |
| Thư viện | Các tài liệu và nguồn đang có | Đổi tài liệu mà không rời không gian làm việc |
| Workbench | Trang PDF và tương tác trực tiếp | Tập trung đối tượng thao tác |
| Bảng công cụ | Danh mục và tham số xử lý | Giảm số bước tìm chức năng |
| Thanh trình xem | Trang, zoom và chế độ hiển thị | Điều khiển việc đọc và kiểm tra |

Bên cạnh bố cục chính, giao diện xử lý rõ các trạng thái biên như lúc chưa mở tài liệu hoặc nạp nhầm tệp sai định dạng bằng cách khóa các điều khiển không phù hợp. Ngay ở cột bên trái, danh sách tệp gần đây giúp mở lại tài liệu nhanh chóng theo hai chế độ hiển thị danh sách hoặc lưới ảnh thu nhỏ, đi kèm ô tìm kiếm và bộ lọc.

<a id="hình-7-danh-sách-tệp-gần-đây-và-trạng-thái-tài-liệu-đang-mở"></a>

![Hình 7. Danh sách tệp gần đây và trạng thái tài liệu đang mở](./frontend/2.png)

*Hình 7. Danh sách tệp gần đây và trạng thái tài liệu đang mở*

Một điểm thiết kế quan trọng là phân biệt rõ nguồn gốc của từng tệp. Tệp mở trực tiếp từ ổ đĩa, bản sao lưu trong dữ liệu ứng dụng và tệp tải từ Google Drive có thể trùng tên nhưng đích lưu lại hoàn toàn khác nhau. Nhờ gắn nhãn nguồn và liên kết đĩa, người dùng luôn biết lệnh Lưu sẽ ghi dữ liệu vào đâu. Khi tệp gốc bị đổi hoặc xóa bên ngoài, danh sách tự cập nhật lại trạng thái thay vì giữ hiển thị cũ.

Ứng dụng tách bạch hoàn toàn giữa thao tác gỡ khỏi danh sách gần đây và thao tác xóa tệp thật trên ổ đĩa. Dọn dẹp danh sách chỉ làm gọn giao diện, không đụng tới dữ liệu gốc; ngược lại, lệnh xóa thực sự luôn ghi rõ phạm vi ảnh hưởng trước khi chạy. Tiêu chí này được áp dụng thống nhất trên mọi menu ngữ cảnh theo từng nguồn tệp.

Luồng quản lý tệp đạt yêu cầu khi người dùng tìm thấy, mở đúng bản cần làm việc và lưu về đúng đích. Số lượng tệp hiển thị chỉ là phần phụ; sự chính xác của liên kết nguồn và đường dẫn lưu mới là yếu tố quyết định.

<a id="32-trình-xem-pdf-và-tổ-chức-trang"></a>

### 3.2 Trình xem PDF và tổ chức trang

Phần lớn thời gian thao tác diễn ra ngay trong trình xem PDF. Người dùng liên tục lật trang, thu phóng, tìm kiếm từ khóa và xem lại chú thích mà không muốn bị mất vị trí đọc. EmbedPDF đảm nhiệm lõi kết xuất và các plugin nền tảng, còn HVH PDF tổ chức thanh điều khiển cùng các bảng phụ bên ngoài. Nhóm xây dựng các bridge trung gian để nối API của plugin với từng thành phần giao diện tương ứng.

Ô nhập số trang kiểm soát chặt giới hạn từ trang đầu đến trang cuối và báo ngay nếu người dùng gõ sai. Cây dấu trang nhảy thẳng tới mục lục tương ứng, còn công cụ tìm kiếm đưa màn hình về đúng vị trí chứa từ khóa. Với các liên kết trang do AI gợi ý, trình xem chỉ thực hiện điều hướng nội bộ theo định dạng đã quy định; người dùng vẫn tự đọc lại trang đó để kiểm chứng thông tin.

<a id="bảng-17-các-chức-năng-trình-xem-và-điểm-cần-kiểm-tra"></a>

**Bảng 17. Các chức năng trình xem và điểm cần kiểm tra**

| Chức năng | Hành vi mong đợi | Tiêu chí đối chiếu |
| --- | --- | --- |
| Chuyển trang | Đến trang được chọn | Không vượt phạm vi và giữ tài liệu đúng |
| Thu phóng | Thay đổi kích thước hiển thị | Không làm sai tọa độ tương tác |
| Tìm kiếm | Hiện và chuyển kết quả | Kết quả thuộc bản hiện tại |
| Dấu trang | Điều hướng theo cấu trúc tài liệu | Đích đến còn hợp lệ sau thao tác |
| Tệp đính kèm | Xem danh sách và thao tác phù hợp | Có kiểm soát tên và kiểu dữ liệu |
| In | Gọi luồng in native | Xác định đúng tài liệu và phạm vi |

Chú thích và nét chữ ký tay trên trình xem mang bản chất đồ họa hiển thị trực tiếp lên trang PDF. Tính năng này phục vụ nhu cầu điền nhanh tài liệu hằng ngày, khác hoàn toàn với chữ ký số dùng chứng thư điện tử, xác thực danh tính người ký hay kiểm tra tính toàn vẹn mật mã.

Mọi chú thích vừa vẽ trên màn hình phải còn nguyên vẹn khi xuất tệp. Chính vì thế, luồng xuất lấy dữ liệu trực tiếp từ trạng thái hiện tại của trình xem chứ không đọc lại tệp gốc trên đĩa. Nguyên tắc này được áp dụng đồng bộ cho cả nút lưu tệp, các công cụ biến đổi PDF lẫn trợ lý AI (được kiểm tra qua bộ kiểm thử thành phần AI).

Trình xem vẫn mở và đọc tài liệu bình thường kể cả khi backend Java chưa sẵn sàng. Lúc đó, giao diện chỉ khóa và giải thích riêng nhóm công cụ cần gọi server. Cách xử lý này phát huy ưu điểm của kiến trúc lai, tránh để sự cố một dịch vụ nền làm tê liệt toàn bộ cửa sổ làm việc.

Khi cần biên tập ở mức tập trang thay vì đọc tuần tự, người dùng chuyển sang trình tổ chức trang. Các dải trang thu nhỏ cho phép chọn nhiều trang cùng lúc, kéo thả đổi thứ tự hoặc tách thành bản mới; nếu ghép nhiều tài liệu, mỗi tệp nằm trên một dải riêng để tránh nhầm nguồn.

Việc chọn trang hỗ trợ song song cả thao tác trực quan lẫn nhập chuỗi số. Kéo thả nhanh gọn với tài liệu ngắn, còn gõ khoảng trang tiện hơn nhiều khi xử lý tệp hàng trăm trang. Cả hai cách đều quy về một mô hình dữ liệu thống nhất với quy tắc rõ ràng cho thứ tự và trang lặp, khớp trực tiếp với lớp PageSelectionParser ở backend.

<a id="hình-8-mô-hình-chọn-trang-từ-nhiều-tài-liệu-để-tạo-đầu-ra-mới"></a>

```mermaid
flowchart LR
    DocA["Tài liệu A (Dải trang 1..n)"] --> Sel["Mô hình chọn trang thống nhất<br/>(Kéo thả trực quan hoặc Chuỗi trang)"]
    DocB["Tài liệu B (Dải trang 1..m)"] --> Sel
    Sel --> Snap["Chốt bản chụp lựa chọn + Mã tài liệu"]
    Snap --> Parser["PageSelectionParser (Backend)"]
    Parser --> Out["Xuất tệp PDF mới (Giữ nguyên tệp gốc)"]
```

*Hình 8. Mô hình chọn trang từ nhiều tài liệu để tạo đầu ra mới*

Thêm, xóa hay đảo trang đều có thể làm lệch dấu trang, liên kết nội bộ hoặc tệp đính kèm. Giao diện không ép người dùng phải hiểu sâu cấu trúc bên trong của PDF, nhưng luôn cho xem lại kết quả trước khi ghi đè bản đang dùng. Giữ nguyên tệp gốc và xuất ra bản mới là cách đơn giản nhất để người dùng yên tâm khôi phục nếu lỡ chọn nhầm.

Một tình huống dễ phát sinh lỗi là người dùng đổi vùng chọn trang trong lúc lệnh cũ vẫn đang chạy. Để tránh nhầm lẫn, mỗi yêu cầu gửi đi đều chốt một bản chụp lựa chọn tại thời điểm bấm nút, gắn kèm mã tài liệu tương ứng. Các thao tác chọn thêm ngay sau đó không làm sai lệch ý nghĩa của kết quả đang chờ trả về.

<a id="33-danh-mục-công-cụ-và-biểu-mẫu-tham-số"></a>

### 3.3 Danh mục công cụ và biểu mẫu tham số

Nhóm sắp xếp danh mục công cụ theo mục tiêu sử dụng như ký tên, bảo vệ, định dạng trang, trích xuất, loại bỏ và chuyển đổi. Cách phân nhóm này sát với thói quen thực tế hơn là chia theo tên thư viện kỹ thuật. Người muốn tách một chương tài liệu chỉ cần tìm đúng thao tác mà không phải quan tâm service Java nào chạy phía sau. Tùy diện tích màn hình, danh mục có thể thu gọn trong bảng phải hoặc mở rộng toàn khung.

Mỗi biểu mẫu công cụ hiển thị rõ tài liệu đích, các tham số bắt buộc và kiểu đầu ra dự kiến. Xoay trang yêu cầu chọn tập trang và góc xoay; đánh số trang yêu cầu vị trí, định dạng chuỗi và phạm vi áp dụng; chuyển đổi yêu cầu định dạng đích kèm các giới hạn kỹ thuật. Giao diện kiểm tra sớm để chặn lỗi nhập liệu ngay từ đầu, nhưng backend vẫn kiểm tra lại lần nữa trước khi thực thi.

<a id="bảng-18-ánh-xạ-ý-định-người-dùng-tới-nhóm-công-cụ"></a>

**Bảng 18. Ánh xạ ý định người dùng tới nhóm công cụ**

| Ý định | Nhóm công cụ | Thông tin cần hiển thị trước khi chạy |
| --- | --- | --- |
| Gộp tài liệu | Ghép PDF | Thứ tự tệp và tập trang |
| Chia hồ sơ | Tách PDF | Ranh giới hoặc phương thức chia |
| Thay bố cục | Cắt, xoay, co giãn | Phạm vi trang và tham số hình học |
| Chuẩn bị chia sẻ | Nén, watermark, mật khẩu | Chất lượng hoặc thuộc tính sẽ thay đổi |
| Lấy dữ liệu | Trích văn bản, ảnh, đính kèm | Loại nội dung và dạng đầu ra |
| Đổi định dạng | PDF và Office, ảnh, Markdown | Định dạng đích và giới hạn bảo toàn |

Trạng thái bật hay tắt của từng công cụ phụ thuộc đồng thời vào hai điều kiện: đã có tài liệu hợp lệ và môi trường thực thi đang sẵn sàng. Chưa mở tệp thì nút chạy bị vô hiệu hóa để tránh gửi yêu cầu rỗng. Nếu backend tạm ngắt, giao diện báo ngay nguyên nhân thay vì chờ người dùng điền xong biểu mẫu rồi mới hiện lỗi. Riêng các công cụ chạy cục bộ vẫn hoạt động độc lập, không bị ảnh hưởng bởi trạng thái server.

Hệ thống phân tách rõ ba trạng thái phản hồi: đang nạp dữ liệu, đang xử lý và đã có kết quả. Với tệp dung lượng lớn, thanh trạng thái cho thấy tên tác vụ, nút hủy và thời gian chờ hợp lý để người dùng biết ứng dụng không bị treo. Nhóm cố ý không hiển thị phần trăm tiến độ giả khi backend chưa cung cấp số liệu đo thực tế.

Hiệu quả của thanh công cụ nằm ở việc người dùng tìm đúng tính năng trong ít thao tác nhất. Một danh mục dài nhiều nút bấm nhưng sắp xếp rối mắt vẫn sẽ làm chậm quy trình làm việc hằng ngày.

<a id="34-giao-diện-trợ-lý-ai-và-cấu-hình-kết-nối"></a>

### 3.4 Giao diện trợ lý AI và cấu hình kết nối

Bảng trợ lý AI đặt ngay cạnh khung đọc để người dùng vừa theo dõi câu trả lời vừa đối chiếu trực tiếp trên trang PDF. Khu vực này hiển thị tên tệp đang mở, lịch sử hội thoại và ô nhập câu hỏi; nhãn “chỉ tài liệu hiện tại” được ràng buộc trực tiếp bằng mã định danh và phiên bản sửa đổi của tài liệu trong mã nguồn.

<a id="hình-9-trợ-lý-ai-đặt-cạnh-tài-liệu-và-liên-kết-điều-hướng-theo-trang"></a>

![Hình 9. Trợ lý AI đặt cạnh tài liệu và liên kết điều hướng theo trang](./frontend/5.png)

*Hình 9. Trợ lý AI đặt cạnh tài liệu và liên kết điều hướng theo trang*

Khi bôi đen một đoạn văn bản để hỏi, phạm vi đầu vào hẹp hơn hẳn so với hỏi toàn tệp. Giao diện hiển thị rõ ngữ cảnh trích đoạn để tránh hiểu nhầm câu trả lời đó đại diện cho cả tài liệu. Lúc chuyển sang tệp khác, hệ thống tự hủy yêu cầu cũ và tách riêng lịch sử hội thoại theo từng tài liệu; các ca kiểm thử của PdfAiAssistant đã bao phủ sẵn kịch bản đổi tệp, chỉnh sửa nội dung và gửi lại câu hỏi lỗi.

<a id="bảng-19-trạng-thái-ai-và-phản-hồi-cần-có"></a>

**Bảng 19. Trạng thái AI và phản hồi cần có**

| Trạng thái | Nội dung người dùng cần biết | Hành vi phù hợp |
| --- | --- | --- |
| Chưa kết nối | Chưa có cấu hình AI sẵn sàng | Dẫn tới khu vực kết nối |
| Đang hỏi | Tác vụ thuộc tài liệu nào | Có nút Dừng và giữ câu hỏi |
| Có câu trả lời | Nội dung và trang được nhắc tới | Cho đối chiếu tài liệu gốc |
| Có tệp kết quả | Đã tạo đầu ra mới | Mở xem trước, chưa tự tải |
| Thất bại | Lỗi kết nối, hạn mức hoặc định dạng | Giữ câu hỏi để thử lại |

Mỗi khi trợ lý AI sinh ra tệp PDF hoặc gói ZIP mới, PdfAiResultPreview mở một không gian xem trước tách biệt. Bước kiểm tra này rất cần thiết vì câu lệnh ngôn ngữ tự nhiên đôi khi bị mô hình hiểu lệch ý. Tuy nhiên, đây là cơ chế duyệt kết quả sau khi chạy xong, khác với cơ chế hỏi xác nhận trước khi thực thi từng công cụ riêng lẻ.

Màn hình cài đặt AI tập trung toàn bộ phần kết nối tài khoản, chọn model, chỉnh mức suy luận và thử kết nối. Giao diện hỗ trợ đăng nhập bằng tài khoản Google và hiển thị thông tin phiên đã liên kết. Danh sách model được nạp động từ CLI thay vì gắn cứng trong mã giao diện, nhờ vậy luôn khớp với các model mà tài khoản và runtime hiện tại thực sự hỗ trợ.

<a id="hình-10-khu-vực-cấu-hình-tài-khoản-model-và-mức-suy-luận-của-trợ-lý-ai"></a>

![Hình 10. Khu vực cấu hình tài khoản model và mức suy luận của trợ lý AI](./frontend/4.png)

*Hình 10. Khu vực cấu hình tài khoản model và mức suy luận của trợ lý AI*

Ứng dụng phân biệt rạch ròi giữa trạng thái “đã cấu hình” và “đang hoạt động”. Thông tin cấu hình có thể vẫn nằm trên máy nhưng phiên đăng nhập đã hết hạn hoặc dịch vụ tạm gián đoạn. Nút kiểm tra kết nối chỉ xác nhận một yêu cầu thử thành công tại đúng thời điểm bấm, chứ chưa bảo đảm mọi lần hỏi hay mọi tệp nặng sau đó đều thông suốt; thông điệp phản hồi trên màn hình cũng diễn đạt đúng phạm vi này.

Thông báo phạm vi gửi dữ liệu sang dịch vụ AI được đặt sát khu vực cấu hình và khung chat để người dùng chủ động cân nhắc trước khi sử dụng. Các điều kiện vận hành như tài khoản hợp lệ, kết nối mạng và hạn mức mô hình cũng được nêu trực tiếp ngay tại màn hình cài đặt.

<a id="35-giao-diện-google-drive-và-chọn-tệp-được-cấp-quyền"></a>

### 3.5 Giao diện Google Drive và chọn tệp được cấp quyền

Mục Google Drive đặt ngay cạnh tệp gần đây để đóng vai trò như một nguồn tài liệu bình thường trong cùng luồng làm việc. Giao diện cung cấp đủ các nút chọn tệp từ Drive, tìm kiếm, tải lên, làm mới danh sách và ngắt kết nối. Ngay đầu danh sách có dòng giải thích chỉ hiện tệp do ứng dụng tạo hoặc tệp người dùng chủ động chọn, giúp làm rõ phạm vi quyền của scope drive.file tại đúng nơi thao tác.

<a id="hình-11-danh-sách-drive-giới-hạn-theo-quyền-tệp-đã-cấp-cho-ứng-dụng"></a>

![Hình 11. Danh sách Drive giới hạn theo quyền tệp đã cấp cho ứng dụng](./frontend/3.png)

*Hình 11. Danh sách Drive giới hạn theo quyền tệp đã cấp cho ứng dụng*

Hai nút Mở và Nhập được thiết kế thống nhất với mô hình lưu trữ chung. Mở đưa tài liệu thẳng vào trình xem, còn Nhập kéo bản sao về thư viện cục bộ kèm trạng thái phân biệt rõ ràng. Khi tải lên tạo tệp mới, ứng dụng báo tên và vị trí lưu; còn nếu ghi đè một tệp có sẵn trên Drive, hệ thống kiểm tra đúng đích và phiên tài khoản hiện tại để tránh ghi nhầm.

<a id="bảng-20-các-tình-huống-sử-dụng-drive"></a>

**Bảng 20. Các tình huống sử dụng Drive**

| Tình huống | Phản hồi cần có | Điều kiện kiểm chứng |
| --- | --- | --- |
| Chưa kết nối | Hiện hành động cấp quyền | Không gửi yêu cầu với phiên thiếu |
| Không có tệp | Giải thích phạm vi và cho chọn tệp | Không mô tả là Drive hoàn toàn trống |
| Đã chọn tệp | Thêm vào phạm vi được phép | Mở đúng nhận diện tệp |
| Tải thất bại | Hiện lỗi và cho thử lại | Giữ công việc đang mở |
| Đổi tài khoản | Làm mới trạng thái danh sách | Không dùng dữ liệu cũ nhầm tài khoản |

Làm việc với tệp từ Drive vẫn tuân theo quy trình kiểm duyệt kết quả như tệp cục bộ. Sau khi chạy công cụ chỉnh sửa PDF, người dùng xem lại đầu ra rồi mới quyết định nơi lưu. Ứng dụng không tự ý ghi đè ngược lên đám mây chỉ vì tệp gốc xuất phát từ Google Drive.

Nhóm cũng tính đến trường hợp người dùng thu hồi quyền truy cập trực tiếp từ trang quản lý tài khoản Google. Ở lần gọi API kế tiếp, ứng dụng desktop bắt lỗi xác thực, xóa trạng thái cũ và mời kết nối lại thay vì tin vào cờ đã đăng nhập lưu cục bộ ở client.

<a id="36-trạng-thái-phản-hồi-khả-năng-tiếp-cận-và-ánh-xạ-kỹ-thuật"></a>

### 3.6 Trạng thái phản hồi, khả năng tiếp cận và ánh xạ kỹ thuật

Với một phần mềm nhiều công cụ, cách báo trạng thái phải thống nhất xuyên suốt các màn hình. Trạng thái đang tải báo tác vụ còn chạy; màn hình trống giải thích lý do chưa có dữ liệu; hộp báo lỗi nêu rõ nguyên nhân kèm hướng xử lý tiếp theo; còn hộp thoại xác nhận đóng tệp giúp giữ lại các chỉnh sửa chưa lưu. Cách thể hiện đồng nhất giúp người dùng nhanh chóng quen nhịp thao tác.

Khả năng tiếp cận được chú ý ngay từ các chi tiết tương tác nhỏ: nút chỉ có biểu tượng đều gắn nhãn đọc cho trình đọc màn hình, tiêu điểm bàn phím tự động di chuyển vào trong hộp thoại khi mở và trả về vị trí cũ lúc đóng. Trạng thái tải hay lỗi luôn kèm văn bản mô tả bên cạnh màu sắc, còn hệ thống phím tắt hỗ trợ thao tác nhanh song song với chuột.

Dự án đã tách sẵn cấu trúc bản địa hóa kèm gói ngôn ngữ tiếng Việt, hướng dẫn khởi đầu và bảng phím tắt. Các thành phần giao diện cũng được kiểm tra trên nhiều kích thước cửa sổ — kể cả cửa sổ thu nhỏ, màn hình độ phân giải cao và tài liệu khổ ngang — với chiều rộng tối thiểu cố định cho từng phân khu kéo giãn để tránh che khuất trang PDF.

Mọi lỗi kỹ thuật từ tầng dưới đều đi qua lớp ánh xạ chung để người dùng không phải nhìn thấy chuỗi JSON thô hay mã lỗi khó hiểu. Tiện ích aiError bóc tách thông điệp từ nhiều định dạng phản hồi khác nhau và dùng câu mặc định khi không đọc được nội dung. Nhóm cũng rà soát kỹ để thông báo đủ rõ cho việc khắc phục nhưng không đẩy nguyên log tiến trình hay dữ liệu nhạy cảm lên giao diện.

Một giao diện rõ ràng phải giúp người dùng trả lời ngay ba câu hỏi sau mỗi thao tác: mình đang sửa tài liệu nào, tệp kết quả đang nằm ở đâu và bước tiếp theo có thể làm gì. Khi ba thông tin này hiển thị minh bạch, tỷ lệ bấm nhầm giảm đi rõ rệt.

Để bảo đảm mỗi điều khiển trên màn hình nối đúng tới lớp xử lý phía sau, bảng dưới đây tóm lược ánh xạ giữa các khu vực giao diện và đầu mối kỹ thuật tương ứng (danh sách tệp mã nguồn đầy đủ được tra cứu ở Phụ lục C).

<a id="bảng-21-ánh-xạ-khu-vực-giao-diện-tới-trách-nhiệm-xử-lý"></a>

**Bảng 21. Ánh xạ khu vực giao diện tới trách nhiệm xử lý**

| Khu vực hoặc hành động | Đầu mối điều phối | Môi trường liên quan |
| --- | --- | --- |
| Mở tài liệu | File open, import và launch service | WebView và Rust |
| Xem, tìm kiếm, chú thích | Viewer và các API bridge | PDFium WASM trong client |
| Lưu và xử lý xung đột | Local file save, disk sync | Client và hệ điều hành |
| Công cụ PDF | Hook công cụ và apiClient | Client cùng backend Java |
| Hỏi AI toàn tệp | aiService và aiCliService | IPC, Rust và CLI |
| Tệp kết quả AI | aiResultService và preview | Giao diện và dữ liệu đầu ra |
| Drive | Google Drive service và transport | Desktop và Google |
| Cài đặt AI | Credential store và Tauri commands | Kho khóa, PTY và CLI |

Để kiểm chứng độ ăn khớp giữa các phân khu, nhóm thực hiện kịch bản xuyên suốt: mở tài liệu, thêm chú thích, hỏi trợ lý AI trên bản vừa sửa, yêu cầu xoay một trang, xem trước kết quả rồi lưu thành tệp mới. Kịch bản này đi qua đồng thời trình xem, cơ chế xuất dữ liệu, kênh IPC, công cụ PDF và luồng ghi đĩa.

<a id="chương-4-các-phân-hệ-xử-lý-và-tích-hợp"></a>

## CHƯƠNG 4 CÁC PHÂN HỆ XỬ LÝ VÀ TÍCH HỢP

<a id="41-khởi-động-mở-tệp-và-quản-lý-phiên-làm-việc"></a>

### 4.1 Khởi động, mở tệp và quản lý phiên làm việc

Khi khởi động, ứng dụng chuẩn bị đủ môi trường làm việc cốt lõi mà không tự trói mình vào các dịch vụ bên ngoài. Tauri nạp plugin và đăng ký lệnh native; frontend khởi tạo cấu hình, phiên làm việc cùng trạng thái kết nối. Tệp mở từ hệ điều hành hay kéo thả vào cửa sổ đều đi chung một cửa nhập liệu để áp dụng cùng một bộ quy tắc kiểm tra.

Backend Java được theo dõi liên tục qua health monitor để quyết định khi nào bật nhóm công cụ cần server. Tuy vậy, trạng thái server đang chạy mới chỉ xác nhận tiến trình đã khởi động xong, chưa bảo đảm mọi phép chuyển đổi đều thành công vì còn phụ thuộc engine, phông chữ và tính hợp lệ của tệp đầu vào. Nhóm tách biệt hai mức kiểm tra này trong thiết kế xử lý lỗi.

<a id="bảng-22-phiếu-chức-năng-mở-tài-liệu-và-khôi-phục-phiên"></a>

**Bảng 22. Phiếu chức năng mở tài liệu và khôi phục phiên**

| Mục | Nội dung |
| --- | --- |
| Mục đích | Đưa tài liệu người dùng chọn vào đúng không gian làm việc |
| Tác nhân | Người dùng desktop và hệ điều hành |
| Điều kiện đầu vào | Có tệp được chọn, kéo thả hoặc gửi từ liên kết hệ thống |
| Luồng chính | Nạp cấu hình; nhận tệp; kiểm tra; tạo mục tài liệu; mở trình xem |
| Ngoại lệ | Tệp mất, không có quyền đọc, định dạng lỗi hoặc backend chưa sẵn sàng |
| Thành phần tham gia | Tauri lib, launch files, file open, Workbench và health monitor |
| Dữ liệu vào ra | Đường dẫn hoặc byte tệp vào; tài liệu và trạng thái nguồn ra |
| Kết quả | Người dùng thấy đúng tệp và có thể thao tác các chức năng khả dụng |

Lúc khôi phục phiên làm việc cũ, ứng dụng luôn kiểm tra lại xem tệp gốc còn tồn tại hay không. Nếu một đường dẫn đã bị xóa khỏi ổ đĩa, HVH PDF chỉ đánh dấu mục đó để người dùng chọn lại chứ không làm gián đoạn quá trình khởi động. Với những bản đã lưu tạm trong bộ nhớ cục bộ của ứng dụng, chính sách khôi phục chỉ rõ đâu là bản nháp trong app và đâu là tệp gốc trên đĩa.

Trường hợp mở trùng một tài liệu hai lần cũng có quy tắc xử lý dứt khoát: ứng dụng chuyển tiêu điểm sang tab đang mở hoặc tách thành bản làm việc mới theo cấu hình, tuyệt đối không để hai tab sửa độc lập rồi ghi đè lẫn nhau. Quy tắc này được kiểm tra xuyên suốt từ thao tác mở tệp trên hệ điều hành đến lúc hiển thị trên màn hình.

<a id="42-xem-chú-thích-ký-tay-và-lưu-bản-hiện-hành"></a>

### 4.2 Xem, chú thích, ký tay và lưu bản hiện hành

Phân hệ trình xem kết hợp lõi đọc PDF với các bridge phục vụ tìm kiếm, chú thích, dấu trang, tệp đính kèm và chữ ký tay. Mỗi thao tác trên giao diện được chuyển thành lệnh gọi API tương ứng, và khi cần lưu hoặc đẩy sang công cụ khác, trình xem xuất trực tiếp trạng thái tài liệu đang hiển thị để dữ liệu luôn khớp với những gì người dùng nhìn thấy.

Luồng lưu cục bộ đi qua lớp service và các lệnh native của Tauri. Trước khi ghi đè một tệp có liên kết ổ đĩa, ứng dụng kiểm tra xem tệp đó có bị phần mềm khác sửa đổi bên ngoài hay không. Với tệp nhập từ nguồn khác chưa có đường dẫn cố định, hộp thoại chọn nơi lưu sẽ hiện ra. Trạng thái “đã lưu” chỉ bật lên sau khi tầng ghi đĩa xác nhận xong; nếu xảy ra lỗi ghi, dấu hiệu thay đổi chưa lưu vẫn được giữ nguyên.

<a id="bảng-23-phiếu-chức-năng-chú-thích-ký-tên-và-lưu-pdf"></a>

**Bảng 23. Phiếu chức năng chú thích ký tên và lưu PDF**

| Mục | Nội dung |
| --- | --- |
| Mục đích | Bổ sung ghi chú hoặc nét ký và giữ thay đổi vào tài liệu |
| Tác nhân | Người dùng đang xem PDF |
| Điều kiện đầu vào | Tài liệu mở được và quyền cho phép thao tác liên quan |
| Luồng chính | Chọn công cụ; đặt đối tượng; kiểm tra; xuất bản hiện tại; ghi theo đích |
| Ngoại lệ | Export thất bại, tệp bị khóa, xung đột đĩa hoặc người dùng hủy |
| Thành phần tham gia | Viewer, AnnotationAPIBridge, SignatureAPIBridge và local save |
| Dữ liệu vào ra | PDF cùng đối tượng sửa vào; PDF đã xuất và trạng thái lưu ra |
| Kết quả | Mở lại đầu ra và quan sát được thay đổi đã chọn |

Để kiểm tra chắc chắn luồng chú thích, nhóm thực hiện kịch bản thêm ghi chú ở một trang bất kỳ sau trang đầu, đổi tỷ lệ thu phóng, lưu tệp rồi mở lại bằng một trình đọc PDF độc lập. Cách thử này xác nhận đúng cả tọa độ, số trang lẫn việc ghi dữ liệu xuống tệp, tránh trường hợp chú thích chỉ hiện trên lớp phủ WebView nhưng biến mất khi xuất file.

Trong phạm vi hiện tại, tính năng ký tên dừng ở việc tạo và chèn nét chữ ký tay trực quan lên trang tài liệu. Nếu mở rộng sang ký số pháp lý ở các phiên bản sau, hệ thống sẽ cần thiết kế riêng phân hệ quản lý khóa, chứng thư số và xác thực chữ ký theo thư viện mật mã chuyên dụng.

Cơ chế theo dõi tệp trên ổ đĩa giúp phát hiện sớm thay đổi từ bên ngoài, nhưng chính thao tác lưu của HVH PDF cũng phát sinh sự kiện hệ thống tệp. Lớp đồng bộ phân biệt sự kiện do bản thân ứng dụng vừa ghi với thay đổi từ tiến trình khác để tránh bật cảnh báo xung đột giả.

<a id="43-biến-đổi-cấu-trúc-hình-học-và-tách-tài-liệu"></a>

### 4.3 Biến đổi cấu trúc, hình học và tách tài liệu

PdfPageService gom toàn bộ các phép biến đổi cấu trúc và hình học trang gồm ghép, sắp xếp, xóa, xoay, cắt và chia bố cục. Điểm chung là đầu ra vẫn giữ định dạng PDF nhưng tập trang hoặc khung hiển thị đã thay đổi. Controller nhận tham số, bộ phân tích chuyển chuỗi chọn trang thành danh sách chỉ số hợp lệ, rồi service thao tác trên tài liệu qua lớp nạp dùng chung.

Các phép xử lý hình học đòi hỏi tính toán cẩn thận trên thuộc tính xoay sẵn có, MediaBox, CropBox và hệ tọa độ nội dung. Một khung cắt trông chuẩn trên trang đứng có thể bị lệch hoàn toàn trên trang xoay 90 độ nếu không quy đổi hệ tọa độ nhất quán. Bộ kiểm thử PdfPageAndSplitServiceTests đã bao phủ nhiều ca cắt trang, trang xoay và đổi bố cục để giữ ổn định các phép tính này.

<a id="bảng-24-phiếu-chức-năng-biên-tập-tập-trang-và-tách-tài-liệu-pdf"></a>

**Bảng 24. Phiếu chức năng biên tập tập trang và tách tài liệu PDF**

| Mục | Nội dung |
| --- | --- |
| Mục đích | Tạo bản PDF theo tập trang hoặc bố cục người dùng yêu cầu |
| Tác nhân | Người dùng và công cụ điều phối hợp lệ |
| Điều kiện đầu vào | PDF mở được, tham số trang hợp lệ và có quyền phù hợp |
| Luồng chính | Phân tích lựa chọn; kiểm tra giới hạn; biến đổi; tạo phản hồi PDF |
| Ngoại lệ | Sai khoảng trang, góc hoặc lưới bố cục; tài liệu lỗi; đầu ra không hợp lệ |
| Thành phần tham gia | PdfGeneralController, PdfPageService và PageSelectionParser |
| Dữ liệu vào ra | PDF và tham số vào; PDF mới cùng tên tải ra |
| Kết quả | Số trang, thứ tự và hình học phù hợp yêu cầu |

Với lệnh sắp xếp lại trang, thứ tự người dùng nhập phải được tôn trọng tuyệt đối: chuỗi 3,1,2 sẽ đảo trang theo đúng thứ tự đó chứ không tự sắp tăng dần. Các chế độ đặc thù như đảo ngược toàn bộ, sắp hai mặt hay đóng quyển booklet đều có quy tắc đầu ra rõ ràng kèm tệp mẫu để kiểm tra trực quan bằng mắt.

Ở thao tác cắt trang, nhóm lưu ý tách bạch giữa việc thu hẹp khung nhìn (CropBox) và việc xóa bỏ thực sự dữ liệu nằm ngoài khung cắt. Nếu người dùng muốn ẩn thông tin nhạy cảm, tài liệu hướng dẫn và giao diện nêu rõ giới hạn này để tránh nhầm lẫn rằng nội dung bên ngoài đã bị xóa sạch khỏi cấu trúc tệp.

Mọi biến đổi đều ghi kết quả ra một bản tách biệt khỏi tệp đầu vào trong suốt quá trình xử lý. Bản làm việc hiện tại chỉ cập nhật sau khi người dùng xem trước và xác nhận lưu, giúp dễ dàng quay lại trạng thái cũ nếu tham số nhập chưa như ý.

Bên cạnh biến đổi trực tiếp trên tập trang, nhóm chức năng tách tài liệu nằm trong PdfSplitService với nhiều chế độ: tách theo trang, theo vùng, theo dung lượng hoặc số tệp, theo chương (dựa trên cây dấu trang) và in poster. Khi đầu ra gồm nhiều tệp con, ZipOutputService đóng gói thành một tệp ZIP duy nhất, tự động đặt tên theo khoảng trang và xử lý trùng tên.

Mỗi kiểu tách phù hợp một nhu cầu riêng. Tách sau một trang chia tài liệu thành hai đoạn liên tiếp; tách theo chương dựa vào cây dấu trang có sẵn nếu tệp có cấu trúc mục lục. Riêng tách theo dung lượng phải ước lượng kích thước từng phần và chịu ảnh hưởng từ tài nguyên dùng chung như phông chữ hay ảnh nền trong PDF, nên kích thước đầu ra mang tính xấp xỉ chứ không cam kết chính xác tuyệt đối từng byte.

Chẳng hạn, với một tệp 8 trang, lệnh tách sau trang 5 phải trả về phần đầu từ trang 1 đến 5 và phần sau từ trang 6 đến 8. Ca này nằm sẵn trong bộ kiểm thử công cụ AI phía Java nhằm kiểm tra cả tính đúng đắn của tệp xuất lẫn việc không đẩy byte nhị phân vào prompt mô hình. Ngược lại, yêu cầu tách sau trang cuối cùng bị từ chối ngay vì phần thứ hai sẽ rỗng.

Khi xem trước gói ZIP, giao diện kiểm tra định dạng từng tệp bên trong thay vì mặc định mọi mục đều là PDF. Tên tệp con ghi rõ khoảng trang hoặc số thứ tự để dễ kiểm tra. Nếu có tệp con bị lỗi không mở được, ứng dụng hiển thị cảnh báo rõ ràng chứ không báo thành công toàn phần.

Gói kết quả tách chỉ tồn tại tạm thời trong phiên làm việc. Ngay khi người dùng đóng khung xem trước hoặc chuyển sang tác vụ khác, phía client chủ động giải phóng các URL đối tượng và bộ nhớ đệm không còn dùng tới, đặc biệt quan trọng khi tách tài liệu dài nhiều lần liên tiếp.

<a id="44-tối-ưu-hóa-bổ-sung-nội-dung-và-tệp-đính-kèm"></a>

### 4.4 Tối ưu hóa, bổ sung nội dung và tệp đính kèm

PdfContentService đảm nhận các tác vụ đánh số trang, lọc trang trắng, trích xuất ảnh, nén tệp và phân tích hướng trang. Kiểu đầu ra của nhóm này khá đa dạng: có thể là một PDF mới, một gói ảnh nén ZIP hoặc dữ liệu JSON mô tả kết quả phân tích. Riêng tính năng tự động xoay hỗ trợ chế độ chạy thử (dry run) trả về JSON trước khi sửa thật, nên frontend dựa vào định dạng trao đổi của từng thao tác để chọn cách hiển thị phù hợp.

Thuật toán phát hiện trang trắng phải xử lý thận trọng những trang có chữ mờ, ảnh nhỏ hoặc nội dung thừa kế từ tài nguyên dùng chung. Một ngưỡng điểm ảnh đơn lẻ rất dễ bắt nhầm. Bộ kiểm thử PdfBlankPagesTests kiểm tra kỹ các tình huống giữ lại trang có chữ và ảnh, chặn việc sinh tệp rỗng khi mọi trang đều bị nhận là trắng, và chỉ tách phần bị loại ra khi người dùng có yêu cầu.

<a id="bảng-25-phiếu-chức-năng-tối-ưu-hoặc-bổ-sung-nội-dung-pdf"></a>

**Bảng 25. Phiếu chức năng tối ưu hoặc bổ sung nội dung PDF**

| Mục | Nội dung |
| --- | --- |
| Mục đích | Điều chỉnh dung lượng hoặc bổ sung thông tin hiển thị trên tài liệu |
| Tác nhân | Người dùng hoặc công cụ điều phối |
| Điều kiện đầu vào | Có PDF và tham số nằm trong phạm vi hỗ trợ |
| Luồng chính | Chọn tác vụ; kiểm tra; xử lý; kiểm tra đầu ra; trả kết quả phù hợp |
| Ngoại lệ | Ngưỡng gây loại nhầm, phông chữ thiếu, công cụ ngoài lỗi hoặc timeout |
| Thành phần tham gia | PdfMiscController, PdfContentService và engine liên quan |
| Dữ liệu vào ra | PDF và tham số vào; PDF, ảnh, ZIP hoặc JSON ra |
| Kết quả | Đầu ra đáp ứng tiêu chí của tác vụ và có thể kiểm tra lại |

Hiệu quả nén PDF luôn là bài toán cân bằng giữa dung lượng và độ sắc nét. Giảm dung lượng mạnh nhưng làm mờ biểu đồ hay chữ nhỏ sẽ mất giá trị sử dụng; ngược lại, tệp vốn đã tối ưu sẵn sẽ giảm rất ít hoặc gần như giữ nguyên. Nhóm không đưa ra một con số tỷ lệ nén cố định chung cho mọi loại tài liệu, mà cấu hình các nhánh biến đổi cụ thể qua qpdf tùy theo mức nén người dùng chọn [6].

Các tệp đính kèm trong PDF được quản lý bởi PdfAttachmentService với đủ thao tác liệt kê, thêm mới, đổi tên, xóa và trích xuất. Những ngoại lệ chính cần chặn là trùng tên tệp và kiểu dữ liệu không hợp lệ. Vì tệp đính kèm không hiển thị trên mặt trang, việc kiểm tra sau khi sửa phải mở lại danh sách đính kèm của PDF đầu ra chứ không nhìn mỗi ảnh xem trước.

Toàn bộ nhóm công cụ nội dung dùng chung một quy ước đặt tên tệp xuất và định dạng báo lỗi. Sự đồng bộ này giúp người dùng dễ nhận ra bản vừa tạo, đồng thời giúp khung xem trước xử lý kết quả thống nhất mà không phải đoán hành vi theo từng endpoint.

<a id="45-chuyển-đổi-tài-liệu-office-sang-pdf"></a>

### 4.5 Chuyển đổi tài liệu Office sang PDF

OfficeConversionService điều phối quá trình chuyển tài liệu văn phòng sang PDF thông qua LibreOffice. Mỗi yêu cầu chạy trong một thư mục tạm riêng với bộ lọc xuất tương ứng định dạng đầu vào. LibreOfficeProcessRunner kiểm soát số tiến trình chạy song song cùng thời gian chờ tối đa, còn LibreOfficeProfileFactory cấp một thư mục cấu hình độc lập cho từng lượt chạy để các tác vụ không tranh chấp cùng một profile mặc định.

Sau khi tiến trình kết thúc, dịch vụ xác minh trực tiếp sự tồn tại của tệp PDF đích song song với việc kiểm tra mã thoát (exit code). Thư mục tạm và profile riêng luôn được dọn sạch trong cả nhánh thành công lẫn nhánh lỗi; khi vượt timeout, hệ thống chủ động dừng tiến trình con để tránh rò rỉ tài nguyên sau khi HTTP đã trả lỗi về client.

<a id="bảng-26-phiếu-chức-năng-chuyển-tài-liệu-office-thành-pdf"></a>

**Bảng 26. Phiếu chức năng chuyển tài liệu Office thành PDF**

| Mục | Nội dung |
| --- | --- |
| Mục đích | Tạo bản PDF có thể xem và chia sẻ từ tài liệu văn phòng |
| Tác nhân | Người dùng chọn tệp Office |
| Điều kiện đầu vào | Định dạng được hỗ trợ và môi trường có LibreOffice phù hợp |
| Luồng chính | Kiểm tra tệp; tạo workspace và profile; chạy chuyển đổi; đọc PDF; dọn |
| Ngoại lệ | Định dạng không hỗ trợ, thiếu phông, quá tải, timeout hoặc không sinh đầu ra |
| Thành phần tham gia | Convert controller, OfficeConversionService, process runner và profile factory |
| Dữ liệu vào ra | DOCX, XLSX, PPTX hoặc loại được hỗ trợ vào; PDF ra |
| Kết quả | PDF mở được và bố cục được đối chiếu với mục đích sử dụng |

Với tệp DOCX, lớp DocxFieldFlattener làm phẳng một số trường động dựa trên giá trị hiển thị đã lưu sẵn (cached value) nhằm giữ nguyên tiêu đề chạy hoặc đánh số khi xuất sang PDF, thay vì tính toán lại toàn bộ công thức trường của Word. Bộ kiểm thử tương ứng xác nhận xử lý đúng các trường STYLEREF và SEQ, giữ nguyên các trường khác và bỏ qua an toàn nếu thiếu giá trị cache.

Trong phiên bản hiện tại, tùy chọn chuyển đổi Office qua đám mây bị chặn lại và trả về mã lỗi riêng vì hệ thống chỉ chạy chuyển đổi cục bộ qua LibreOffice. Giao diện cũng tách biệt rõ điểm này để người dùng không bấm vào phương án chưa hỗ trợ.

Chuyển đổi bảng tính và bài trình chiếu đòi hỏi bộ tệp mẫu riêng để kiểm tra. Kết quả từ Excel phụ thuộc lớn vào vùng in và tỷ lệ co giãn, còn slide PowerPoint dễ gặp lệch phông chữ hoặc đối tượng đồ họa đặc thù. Nhóm mở trực tiếp tệp PDF xuất ra bằng trình đọc độc lập để so sánh từng trang đại diện chứ không dừng ở việc kiểm tra phản hồi HTTP hợp lệ.

<a id="46-xuất-pdf-sang-định-dạng-office-ảnh-và-văn-bản"></a>

### 4.6 Xuất PDF sang định dạng Office, ảnh và văn bản

Chiều chuyển đổi ngược từ PDF được tách thành hai dịch vụ chính theo bản chất dữ liệu. PdfTextAndTableConvertService xử lý nhóm đầu ra có cấu trúc như TXT, RTF, CSV, XLSX, Markdown, XML, Word và trình chiếu. Trong khi đó, PdfImageAndDocumentConvertService đảm nhiệm kết xuất trang thành ảnh và các định dạng tài liệu liên quan.

Mỗi định dạng đích đều có đánh đổi riêng. Trích xuất văn bản chịu ảnh hưởng của thứ tự đọc, bảng mã phông chữ và sẽ bỏ sót nội dung nếu gặp PDF dạng ảnh scan. Trích bảng phải ước lượng hàng cột từ tọa độ chữ nên bảng gộp ô phức tạp thường cần chỉnh tay lại chút ít. Chuyển sang ảnh giữ nguyên vẹn bố cục trang nhưng không còn bôi đen hay tìm kiếm chữ được nữa.

Khi xuất ảnh từ PDF, thông số DPI và kích thước trang tác động trực tiếp đến mức tiêu thụ RAM và dung lượng tệp. Tăng DPI giúp đường nét rõ hơn nhưng không thể tái tạo chi tiết vốn đã mất ở ảnh gốc độ phân giải thấp. Lúc xuất nhiều trang cùng lúc, hệ thống gom vào gói nén với quy tắc đánh số thứ tự cố định để người dùng dễ sắp xếp hoặc ghép lại.

Đầu ra Markdown và XML hướng tới việc tái sử dụng nội dung văn bản hơn là sao chép y nguyên trình bày gốc. Các dấu phân trang và thẻ cấu trúc giúp giữ mạch tài liệu, song tệp văn bản thuần khó bảo toàn trọn vẹn các bảng biểu phức tạp, công thức toán học hay chú thích đồ họa.

Bộ kiểm thử tự động hiện có xác nhận tính hợp lệ của tệp xuất và khả năng bảo toàn định dạng ở các tình huống hồi quy chính, kết hợp với bước mở kiểm tra thủ công trên phần mềm văn phòng để đánh giá mức độ chỉnh sửa được của tài liệu đầu ra.

<a id="47-bảo-vệ-tài-liệu-watermark-và-quyền-thao-tác"></a>

### 4.7 Bảo vệ tài liệu, watermark và quyền thao tác

Phân hệ bảo vệ tài liệu dùng PdfSecurityService cùng thư viện chuẩn để đặt hoặc gỡ mật khẩu khi người dùng cung cấp đúng thông tin xác thực. Tính năng watermark đi theo một mục đích khác: in dấu chữ hoặc hình mờ trực tiếp lên mặt trang để đánh dấu bản quyền hoặc trạng thái tài liệu, trong khi mật khẩu và cờ quyền kiểm soát quyền mở, in hoặc chỉnh sửa tệp PDF.

Hai luồng prepare-pdf-session và restore-pdf-protection cho phép mở khóa tạm một tệp PDF có bảo vệ để biên tập rồi khôi phục lại thuộc tính bảo vệ khi lưu. Hệ thống xử lý rõ các điều kiện biên vì không phải lúc nào mật khẩu người dùng nhập cũng đủ quyền khôi phục toàn bộ thiết lập ban đầu. Bộ kiểm thử bảo vệ tài liệu đã kiểm tra kỹ giới hạn này trong trường hợp mật khẩu người dùng (user password) và mật khẩu chủ sở hữu (owner password) tách riêng.

<a id="bảng-27-phiếu-chức-năng-bảo-vệ-tài-liệu-theo-quyền-hợp-lệ"></a>

**Bảng 27. Phiếu chức năng bảo vệ tài liệu theo quyền hợp lệ**

| Mục | Nội dung |
| --- | --- |
| Mục đích | Thiết lập thuộc tính bảo vệ hoặc dấu hiển thị cho bản PDF |
| Tác nhân | Người dùng có quyền thao tác với tài liệu |
| Điều kiện đầu vào | PDF hợp lệ và mật khẩu hoặc thông tin cần thiết nếu có |
| Luồng chính | Kiểm tra quyền; áp dụng cấu hình; tạo bản mới; xem và kiểm tra lại |
| Ngoại lệ | Sai mật khẩu, thiếu quyền, không phục hồi được thuộc tính hoặc tham số sai |
| Thành phần tham gia | PdfSecurityController, PdfSecurityService và PDFBox |
| Dữ liệu vào ra | PDF, mật khẩu và tùy chọn vào; PDF kết quả ra |
| Kết quả | Mở và thao tác đầu ra theo các thuộc tính đã được thiết lập |

Với watermark, nhóm kiểm tra năm yếu tố chính: nội dung, độ mờ, góc xoay, cỡ chữ và phạm vi trang áp dụng. Độ mờ quá cao sẽ che khuất chữ bên dưới, còn quá nhạt sẽ khó nhìn khi in ra giấy. Chức năng này phục vụ đánh dấu hiển thị trực quan chứ không ngăn sao chép hay xác thực nguồn gốc tài liệu.

Mật khẩu không được phép lọt vào tệp log, tên tệp xuất hay chuỗi thông báo lỗi. Khi người dùng gõ mật khẩu trực tiếp trong câu lệnh hỏi trợ lý AI, dữ liệu nhạy cảm có nguy cơ bị gửi sang mô hình và lưu lại trong lịch sử trò chuyện. Ở các bản nâng cấp tiếp theo, nhóm hướng tới dùng hộp thoại nhập mật khẩu tách riêng và truyền tham số trực tiếp qua luồng ứng dụng.

Khi nghiệm thu phân hệ bảo vệ, nhóm mở lại tệp kết quả bằng cả mật khẩu đúng lẫn mật khẩu sai, kiểm tra các cờ quyền đã thiết lập và xác nhận tệp gốc không bị hỏng. Các bước này kiểm chứng đúng cách gọi thư viện và logic ứng dụng, nằm ngoài việc đánh giá độ an toàn toán học của bản thân thuật toán mã hóa.

<a id="48-đăng-nhập-cli-hỏi-đáp-và-điều-phối-công-cụ-ai"></a>

### 4.8 Đăng nhập CLI, hỏi đáp và điều phối công cụ AI

Luồng đăng nhập AI CLI chạy qua phiên PTY gắn chặt với từng cửa sổ ứng dụng. Tầng native đọc luồng xuất terminal, lọc sạch mã điều khiển ANSI và chỉ bóc tách đường dẫn thuộc danh sách miền đăng nhập được phép. Người dùng hoàn tất xác thực trên trình duyệt mặc định rồi nhập lại mã xác nhận nếu cần. Các lệnh kiểm tra trạng thái, hủy phiên và đọc thông tin tài khoản giúp giao diện thao tác gọn gàng mà không phải quản lý tiến trình trực tiếp.

Với chế độ hỏi toàn bộ tài liệu, dữ liệu PDF đang mở được chuyển sang Rust để ghi ra tệp tạm cục bộ. Rust chạy tiến trình CLI ở chế độ đọc workspace, đọc luồng stream-json và chỉ chốt kết quả khi nhận tín hiệu thành công. Riêng chế độ hỏi theo đoạn bôi đen, prompt chỉ gửi phần văn bản vừa chọn kèm một đoạn lịch sử hội thoại giới hạn. Cả hai nhánh đều gắn mã yêu cầu riêng để hỗ trợ hủy ngang xuống tầng native; trước khi cập nhật giao diện, frontend luôn kiểm tra lại cờ hủy nhằm bỏ qua phản hồi đến trễ.

<a id="bảng-28-phiếu-chức-năng-hỏi-ai-và-xử-lý-công-cụ-tài-liệu"></a>

**Bảng 28. Phiếu chức năng hỏi AI và xử lý công cụ tài liệu**

| Mục | Nội dung |
| --- | --- |
| Mục đích | Trả lời câu hỏi hoặc tạo kết quả biến đổi theo tài liệu hiện tại |
| Tác nhân | Người dùng đã kết nối CLI và dịch vụ mô hình |
| Điều kiện đầu vào | Cấu hình hợp lệ, chính sách cho phép và có PDF hoặc trích đoạn |
| Luồng chính | Chụp ngữ cảnh; chạy CLI; parse; gọi công cụ cho phép; mở câu trả lời hoặc preview |
| Ngoại lệ | Hủy, timeout, hết phiên, sai JSON, công cụ ngoài danh sách hoặc backend lỗi |
| Thành phần tham gia | PdfAiAssistant, aiCliService, ai_cli.rs, edit tools và preview |
| Dữ liệu vào ra | Tài liệu hoặc trích đoạn cùng câu hỏi vào; văn bản hoặc artifact ra |
| Kết quả | Có phản hồi đúng ngữ cảnh hoặc đầu ra có thể kiểm tra trước khi lưu |

Danh sách công cụ chỉnh sửa trong aiEditTools hiện gồm 12 thao tác: xoay, xóa, sắp xếp, nén, đánh số, watermark, trang trắng, tự xoay, mật khẩu, dấu trang và chuyển đổi. Bộ phân tích cú pháp còn nhận diện thêm tên một số công cụ PDF lõi khác, dù nhánh chat hiện tại chưa mở vòng gọi lặp qua backend cho toàn bộ danh sách đó. Khoảng chênh giữa tập tên parser chấp nhận và tập công cụ thực thi thực tế là điểm nhóm ghi nhận để đồng bộ lại ở bước chuẩn hóa định dạng trao đổi.

Khi người dùng yêu cầu nhiều bước sửa liên tiếp, hệ thống thực thi tuần tự từng công cụ trên tệp PDF đầu ra của bước liền trước. Nếu một bước giữa chừng bị lỗi, ứng dụng dừng chuỗi và báo đúng điểm lỗi thay vì thông báo hoàn tất chung chung. Trạng thái hoàn thành trên giao diện luôn căn cứ vào kết quả trả về thực tế từ công cụ ứng dụng, không dựa vào lời diễn giải bằng chữ của mô hình.

<a id="49-mở-lưu-google-drive-và-xử-lý-lỗi-xuyên-tầng"></a>

### 4.9 Mở lưu Google Drive và xử lý lỗi xuyên tầng

Tích hợp Google Drive nối thông các lệnh OAuth native, lớp transport và service frontend vào thẳng Workbench. Sau khi được cấp quyền, ứng dụng liệt kê hoặc mở bộ chọn cho các tệp hợp lệ, tải dữ liệu về và đưa vào chung luồng xử lý PDF cục bộ. Lúc lưu ngược lên Drive, yêu cầu luôn gắn mã định danh tệp đích cùng phiên tài khoản tương ứng; nếu tài khoản thay đổi trong lúc tài liệu vẫn mở, hệ thống chặn lại để tránh ghi nhầm nguồn.

Khi xử lý lỗi xuyên nhiều tầng, nguyên tắc quan trọng nhất là giữ đúng nguyên nhân gốc để người dùng biết cách khắc phục. Lỗi kết nối HTTP khi backend chưa khởi động không thể bị gộp thành thông báo “tệp PDF hỏng”, và lỗi từ CLI cũng không được điều hướng sang màn hình kết nối lại Drive. Lớp ánh xạ lỗi chung đọc thống nhất ProblemDetail từ Java, thông điệp native từ Rust và lỗi đường truyền, đồng thời giữ nguyên ngữ cảnh của tác vụ đang chạy.

Việc giải phóng tài nguyên cũng phải phối hợp xuyên suốt các tầng: frontend hủy yêu cầu, Rust dừng tiến trình con và backend đóng tệp đang mở theo đúng cơ chế hỗ trợ. Vì một nút Dừng ở giao diện chưa chắc ép được mọi dịch vụ bên ngoài ngừng ngay lập tức, nhóm kiểm tra thực tế danh sách tiến trình và thư mục tạm sau khi hủy, đồng thời để UI tự bỏ qua mọi phản hồi đến muộn.

<a id="chương-5-kiểm-chứng-đánh-giá-và-hướng-phát-triển"></a>

## CHƯƠNG 5 KIỂM CHỨNG ĐÁNH GIÁ VÀ HƯỚNG PHÁT TRIỂN

<a id="51-phạm-vi-đánh-giá-và-nguồn-bằng-chứng"></a>

### 5.1 Phạm vi đánh giá và nguồn bằng chứng

Quá trình đánh giá HVH PDF xoay quanh hai câu hỏi cốt lõi: những luồng nghiệp vụ nào đã hoàn thiện và mức độ tin cậy của từng phần đến đâu. Nhóm 10 tổng hợp hiện trạng từ mã nguồn, tệp cấu hình, kết quả chạy kiểm thử tự động và ảnh chụp giao diện, đồng thời tách rõ phần đã kiểm chứng trong môi trường phát triển với các hạng mục thuộc kế hoạch kiểm thử thực tế.

Tại thời điểm hoàn thành báo cáo, phía frontend đạt 64/64 ca kiểm thử Vitest trên 15 tệp, sạch lỗi kiểm tra kiểu TypeScript, vượt qua 4/4 kịch bản đóng gói runtime AI và 3/3 kịch bản cấu hình Google Drive. Ở phía backend, kho mã có 11 lớp kiểm thử JUnit bao phủ các nhóm dịch vụ chính; phần đánh giá tải nặng và cài đặt trọn gói đa hệ điều hành được đặt trong kế hoạch ở các mục tiếp theo.

<a id="bảng-29-nguồn-bằng-chứng-và-giới-hạn-sử-dụng"></a>

**Bảng 29. Nguồn bằng chứng và giới hạn sử dụng**

| Nguồn | Thông tin có thể rút ra | Giới hạn |
| --- | --- | --- |
| Mã nguồn đang triển khai | Đường đi dữ liệu và thành phần thực thi | Không xác nhận môi trường chạy có đủ phụ thuộc |
| Cấu hình build | Phiên bản khai báo và mục tiêu đóng gói | Không chứng minh build cuối đã thành công |
| Test Java, TypeScript, Rust | Các ca kiểm thử đã xây dựng trong dự án | Frontend đã chạy đạt 64/64 ca Vitest; backend đã có 11 lớp JUnit |
| Ảnh giao diện | Bố cục và trạng thái được ghi lại | Không chứng minh tất cả thao tác đang hoạt động |
| Tài liệu hướng dẫn | Ý định vận hành và bước cài đặt | Cần đối chiếu khi source đã thay đổi |

Mỗi ca nghiệm thu khi chạy đều phải ghi rõ phiên bản mã nguồn, môi trường máy, dữ liệu đầu vào, trình tự thao tác và kết quả thu được. Với tệp nhị phân như PDF hay DOCX, nhóm lưu kèm tên bộ mẫu hoặc mã băm để dễ dàng lặp lại khi cần. Ảnh chụp màn hình cũng ghi chú thời điểm và ngữ cảnh cụ thể, tránh tình trạng lấy một màn hình chạy trơn tru để đánh giá chung cho cả nhóm tính năng.

Tiêu chí chất lượng của nhóm chia làm bốn mặt: đúng nghiệp vụ, giữ nguyên thuộc tính tài liệu, khôi phục an toàn khi gặp lỗi và thao tác thuận tiện trên giao diện. Một công cụ chỉ tính là đạt khi vượt qua đủ các yêu cầu trong nhóm của nó. Lấy ví dụ tính năng xuất DOCX: mở được tệp trên Word mới là điều kiện đầu tiên, quan trọng hơn là nội dung chữ, bảng biểu và bố cục có còn chỉnh sửa thuận tiện hay không.

Cách đánh giá tách bạch này giúp các điểm tồn đọng hiện ra rất cụ thể. Nhóm không dừng ở nhận xét chung chung kiểu hệ thống còn thiếu kiểm thử, mà chỉ rõ từng loại tài liệu, nền tảng cài đặt và tình huống lỗi cần bổ sung trong giai đoạn kế tiếp.

<a id="52-hiện-trạng-kiểm-thử-trên-ba-tầng"></a>

### 5.2 Hiện trạng kiểm thử trên ba tầng

Thư mục kiểm thử Java của backend hiện có 11 lớp JUnit mang hậu tố Tests. Bộ test này phủ từ cấu hình khởi chạy, API công khai, lớp controller cho tới các dịch vụ tách ghép trang, bảo mật, chỉnh sửa nội dung và đính kèm. Ngoài ra còn có kiểm thử cho chuyển đổi định dạng, xử lý trang trắng, trường DOCX, hạ tầng dùng chung và luồng AI. Đây là khung kiểm thử cốt lõi giúp nhóm kiểm soát hồi quy mỗi khi sửa dịch vụ.

Hai lớp PublicApiTests và PdfControllersWebMvcTests đảm nhận hai vai trò bổ trợ nhau khá rõ. PublicApiTests xác nhận ứng dụng khởi động gọn nhẹ không cần cơ sở dữ liệu hay JWT, cho phép gọi trực tiếp các tác vụ PDF mà không vướng bearer token hay cookie phiên. Trong khi đó, PdfControllersWebMvcTests tập trung vào tầng HTTP để kiểm tra định dạng phản hồi PDF, ZIP, JSON và cách báo lỗi khi đầu vào sai chuẩn.

<a id="bảng-30-nhóm-kiểm-thử-java-và-hành-vi-được-thể-hiện-trong-mã-test"></a>

**Bảng 30. Nhóm kiểm thử Java và hành vi được thể hiện trong mã test**

| Nhóm | Lớp đại diện | Nội dung kiểm tra |
| --- | --- | --- |
| Cấu hình và API | PublicApiTests, ConfigurationPropertiesTests | Không cần tài khoản, giới hạn cấu hình |
| Biên HTTP | PdfControllersWebMvcTests | Tệp kết quả, header, JSON và lỗi |
| Trang và tách | PdfPageAndSplitServiceTests | Thứ tự, xoay, crop và bố cục |
| Bảo vệ, nội dung | PdfSecurityAndContentServiceTests | Quyền, watermark và công cụ nội dung |
| Trang trắng | PdfBlankPagesTests | Giữ nội dung và xử lý trường hợp biên |
| Chuyển đổi | PdfAttachmentAndConvertServiceTests | Đầu ra tài liệu, ảnh và đính kèm |
| DOCX và hạ tầng | DocxFieldFlattenerTests, PdfInfrastructureTests | Trường, workspace, ZIP và font |
| AI Java | PdfAiToolsTests, AiCliContextServiceTests | Giới hạn, trang và tool cho phép |

Nhóm rất chú trọng các lớp test hạ tầng vì lỗi thực tế hay phát sinh ở tầng dùng chung: đặt tên tệp, quản lý thư mục tạm, thứ tự trang hay header tải xuống. Chỉ một sai sót nhỏ ở đây cũng có thể kéo theo hàng loạt công cụ chạy lệch dù thuật toán cốt lõi vẫn đúng. Kiểm tra kỹ tên mục trong gói ZIP và cơ chế chống trùng tên cũng giúp người dùng nhận diện tệp đầu ra ngay sau khi tải về.

Một điểm cần lưu ý là các ca kiểm thử không gọi trực tiếp tệp thực thi LibreOffice thật chỉ mới kiểm tra được cách dựng tham số và các nhánh mô phỏng. Muốn chắc chắn khả năng chuyển đổi tài liệu Office hoạt động ổn định trên máy triển khai, nhóm cần chạy thêm nhóm test tích hợp có cài sẵn engine thật, đủ bộ phông chữ và khóa phiên bản tài liệu mẫu.

Mỗi lần chạy bộ kiểm thử backend, nhóm lưu đầy đủ nhật ký Maven gồm số ca thực thi, số ca bỏ qua và chi tiết ngoại lệ nếu có, tránh trường hợp cấu hình build bỏ qua bước chạy test nhưng vẫn báo biên dịch thành công.

Ở phía giao diện, thư mục frontend/src có 15 tệp kiểm thử Vitest (64 ca kiểm thử đều đạt) cùng bước kiểm tra kiểu TypeScript sạch lỗi. Ngoài ra, thư mục frontend/scripts còn hai kịch bản kiểm tra riêng cho cấu hình Google Drive (3/3 đạt) và quy trình đóng gói runtime AI (4/4 đạt). Nội dung kiểm thử xoay quanh các lớp service, thành phần trợ lý AI, màn hình xem trước, kết nối Drive, bố cục kéo giãn, dấu trang và xác thực ảnh.

Trong nhóm này, aiCliService.test kiểm tra bộ phân tích phản hồi, mã hóa bản PDF hiện tại sang Base64, hủy tiến trình, nhận tệp kết quả và chạy chuỗi thao tác sửa. Còn PdfAiAssistant.test tập trung vào thao tác thực tế của người dùng. Nó kiểm tra việc xuất đúng bản tài liệu vừa chỉnh, đổi tệp lúc đang chờ AI, đặt lại ngữ cảnh sau khi sửa và giữ câu hỏi lỗi để thử lại. Những lỗi lệch ngữ cảnh kiểu này rất khó lộ ra nếu chỉ thử một tệp đơn giản.

<a id="bảng-31-bằng-chứng-kiểm-thử-client-và-rủi-ro-tương-ứng"></a>

**Bảng 31. Bằng chứng kiểm thử client và rủi ro tương ứng**

| Nhóm test | Hành vi có trong test | Rủi ro được nhắm tới |
| --- | --- | --- |
| CLI service | Parse và truyền dữ liệu PDF | Sai giao thức hoặc dùng nhầm nguồn |
| Hủy AI | Hủy native và bỏ phản hồi muộn | Câu trả lời xuất hiện sau khi đã đổi ngữ cảnh |
| Assistant | Đổi tệp, sửa tệp, giữ lịch sử phù hợp | Trộn nội dung hai tài liệu |
| Result preview | Mở kết quả và không tự tải | Lưu đầu ra khi chưa kiểm tra |
| Drive | Service và trạng thái khu vực tệp | Sai phạm vi hoặc luồng kết nối |
| Bố cục | Resize handle và hook | Phân khu khó dùng hoặc kích thước sai |
| Dấu trang, ảnh | Quy tắc nội dung chuyên biệt | Sai đích trang hoặc điều kiện công cụ |

Kiểm thử thành phần trên Vitest giả lập nhanh lời gọi invoke, mạng và dữ liệu để bắt lỗi giao diện, nhưng không chạy trực tiếp tiến trình Tauri hay CLI thật. Do đó, các ca kiểm thử xác nhận lệnh ai_cli_cancel ở frontend được bổ trợ bằng bộ test native ở tầng Rust để kiểm tra trực tiếp việc quản lý tiến trình con.

Một khía cạnh nhóm đặc biệt theo sát là tính đồng nhất khi dữ liệu đang biến động. Người dùng vừa thêm chú thích xong mà hỏi AI ngay thì hệ thống phải gửi đúng bản có chú thích đó. Nếu họ chuyển sang tài liệu khác, tác vụ cũ phải bị hủy hiệu lực lập tức; đóng rồi mở lại khung AI trên cùng bản sửa cũng phải giữ quy tắc lịch sử nhất quán. Bộ test Vitest giúp nhóm chuyển hóa các yêu cầu này thành kịch bản nghiệm thu rõ ràng.

Khi ghi nhận kết quả phía frontend, nhóm lưu kèm lệnh chạy, môi trường Node và cấu hình giả lập đi kèm. Mỗi khi có lỗi thực tế phát sinh hoặc thay đổi luồng truyền dữ liệu, nhóm ưu tiên viết thêm test chặn đúng lỗi đó hơn là chạy theo số lượng tệp cho đẹp mắt.

Ở tầng Rust native, các bài test trong ai_cli.rs kiểm tra trực tiếp những phần web mô phỏng không chạm tới được: tìm tệp thực thi đóng gói, lọc miền URL đăng nhập, loại bỏ mã màu terminal ANSI, hủy yêu cầu trước khi chạy và phân tích luồng stream-json. Song song đó, gói runtime AI được chuẩn bị qua script có tệp manifest khóa phiên bản và mã băm checksum để phát hiện sớm tệp tải về bị sai lệch.

Quyền read_file của CLI phải được kiểm chứng trực tiếp trên đúng bản runtime đã đóng gói, đặt trong workspace riêng của tác vụ với dữ liệu thử có kiểm soát. Thiết lập allowNonWorkspaceAccess và danh sách từ chối thể hiện chủ đích khóa phạm vi truy cập của nhóm, song không thể coi đó là bảo chứng tuyệt đối nếu chưa chạy thử thực tế. Khi bản cập nhật runtime thay đổi cách đọc cấu hình, bộ kịch bản nghiệm thu phải lập tức phát hiện ra độ lệch này.

Các bài test đụng tới hệ thống tệp và quản lý tiến trình cần chạy đủ trên Windows, macOS và Linux theo đúng phạm vi phát hành. Dữ liệu thử bắt buộc có tên tệp chứa dấu tiếng Việt, khoảng trắng và đường dẫn dài. Riêng trên Windows, nhóm kiểm tra kỹ việc không bật lên cửa sổ console thừa, đồng thời xác nhận thao tác hủy hoặc tắt ứng dụng đều thu dọn gọn tiến trình con.

Khi kiểm tra trên hệ điều hành đích (Windows, macOS, Linux), bộ dữ liệu thử cần bao gồm tên tệp có dấu tiếng Việt, khoảng trắng và đường dẫn dài. Riêng trên Windows, cần xác nhận ứng dụng không mở cửa sổ console thừa và thu dọn gọn tiến trình con khi hủy hoặc đóng ứng dụng.

<a id="53-kế-hoạch-đánh-giá-chất-lượng-tài-liệu-đầu-ra"></a>

### 5.3 Kế hoạch đánh giá chất lượng tài liệu đầu ra

Chất lượng tệp đầu ra phải đánh giá riêng theo từng nhóm tài liệu mẫu. Văn bản thuần dùng để kiểm tra thứ tự đọc và dấu tiếng Việt. Tài liệu nhiều cột thử thách thuật toán phân đoạn và nối dòng. Mẫu có bảng, ảnh và công thức đánh giá độ giữ bố cục; riêng PDF ảnh quét phải tách nhóm riêng vì không có lớp chữ gốc để trích xuất trực tiếp.

Mỗi tệp mẫu đều gắn với một mục tiêu quan sát cụ thể. Với tính năng ghép và tách, nhóm dùng tài liệu đánh số trang cỡ lớn để soát thứ tự ngay bằng mắt thường. Với cắt lề, bộ mẫu có nội dung sát mép kèm trang bị xoay; còn nhóm Office dùng tệp có tiêu đề đầu trang, chú thích, bảng dài nhiều dòng, ảnh và trường động. Trong suốt quá trình so sánh giữa các phiên bản, nhóm cố định phiên bản engine và bộ phông chữ để tránh nhầm lẫn giữa khác biệt môi trường và thay đổi thuật toán.

<a id="bảng-32-bộ-dữ-liệu-nghiệm-thu-đề-xuất"></a>

**Bảng 32. Bộ dữ liệu nghiệm thu đề xuất**

| Nhóm mẫu | Đặc điểm | Tiêu chí chính |
| --- | --- | --- |
| Văn bản tiếng Việt | Dấu đầy đủ, nhiều đoạn và tiêu đề | Không mất chữ, thứ tự đọc hợp lý |
| PDF nhiều cột | Cột song song và chú thích | Không trộn dòng giữa các cột |
| Bảng phức tạp | Gộp ô, tiêu đề dài, nhiều trang | Cấu trúc và dữ liệu có thể đối chiếu |
| Ảnh và scan | Ảnh lớn, ít hoặc không có lớp text | Giải thích đúng giới hạn trích xuất |
| Trang hình học | Trang ngang, xoay, crop box | Vị trí và kích thước đúng |
| Office có trường | SEQ, STYLEREF, hình và bảng | Giá trị hiển thị và bố cục phù hợp |
| Tài liệu có quyền | Mật khẩu hợp lệ và hạn chế thao tác | Từ chối hoặc cho phép đúng chính sách |

Khi phân loại lỗi chuyển đổi định dạng, nhóm tách thành bốn nhóm: mất nội dung, đảo thứ tự, vỡ bố cục và không chỉnh sửa được. Cách tách này tránh tình trạng một thang điểm gộp che lấp lỗi nghiêm trọng — chẳng hạn chữ còn nguyên nhưng cột trong bảng bị xô lệch làm sai lệch số liệu.

Với công cụ nén PDF, nhóm đối chiếu dung lượng trước và sau khi nén kèm ảnh chụp vùng chi tiết ở cùng tỷ lệ phóng đại; với xuất ảnh thì lưu kèm mật độ DPI và tổng số trang. Riêng tệp Word hoặc Excel xuất ra được mở thử bằng phần mềm văn phòng độc lập và gõ chỉnh sửa trực tiếp để đánh giá tính khả dụng thực sự.

Ở thời điểm nộp báo cáo, nhóm chưa chạy hết biên bản nghiệm thu cho toàn bộ các nhóm mẫu này. Danh mục trong bảng đóng vai trò kế hoạch kiểm thử cụ thể cho giai đoạn hoàn thiện và có thể chuyển thẳng thành bộ dữ liệu hồi quy về sau.

<a id="54-kế-hoạch-kiểm-thử-tài-nguyên-riêng-tư-và-khôi-phục"></a>

### 5.4 Kế hoạch kiểm thử tài nguyên, riêng tư và khôi phục

Các tác vụ nặng phải được đo cả khi chạy đơn lẻ lẫn khi thực thi đồng thời. Một tệp PDF lớn dễ tạo ra nhiều bản sao trong RAM do quá trình mã hóa Base64, giải mã và dựng trang trong engine hiển thị. LibreOffice lại chạy trên tiến trình độc lập với mức ngốn bộ nhớ riêng. Nếu chỉ nhìn vào heap của Java hay dung lượng RAM của WebView thì sẽ bỏ sót phần lớn tài nguyên thực tế của cả luồng.

Kế hoạch đo hiệu năng giữ cố định phần cứng, hệ điều hành, phiên bản engine và tập mẫu. Nhóm ghi tách bạch thời gian mở trang đầu, tổng thời gian xử lý, mức RAM đỉnh và dung lượng thư mục tạm. Do chưa có bộ số đo nền đầy đủ, các ngưỡng timeout 90 giây hay 250 giây trong cấu hình chỉ đóng vai trò bảo vệ tiến trình. Chúng không phản ánh thời gian phản hồi trung bình của hệ thống.

<a id="bảng-33-kịch-bản-kiểm-thử-phi-chức-năng-đề-xuất"></a>

**Bảng 33. Kịch bản kiểm thử phi chức năng đề xuất**

| Kịch bản | Quan sát cần ghi | Điều kiện đạt theo nghiệp vụ |
| --- | --- | --- |
| Chạy chuyển đổi đồng thời | Số tiến trình, thời gian chờ và lỗi | Không vượt cấu hình, lỗi có hướng xử lý |
| Hủy tác vụ dài | Tiến trình, tệp tạm và UI | Không nhận kết quả muộn như tác vụ mới |
| Mất backend | Trạng thái trình xem và công cụ | Giữ chức năng cục bộ, báo đúng nguyên nhân |
| Đổi tài liệu khi hỏi AI | Mã yêu cầu và lịch sử | Không đưa phản hồi cũ vào tài liệu mới |
| Chế độ cục bộ | Các yêu cầu mạng và lệnh native | Luồng bị chặn đúng chính sách đã công bố |
| Tệp bị sửa ngoài ứng dụng | Nội dung đĩa và bản hiện tại | Không ghi đè âm thầm |
| Đóng bất thường | Dữ liệu khôi phục và vùng tạm | Có quy tắc phục hồi, không lẫn tác vụ |

Đánh giá quyền riêng tư cần theo sát luồng dữ liệu thật xuyên qua WebView, tầng Rust, backend và runtime AI. Một dòng thông báo trên giao diện không đủ để khẳng định dữ liệu chỉ nằm cục bộ. Trong môi trường thử nghiệm kiểm soát, nhóm theo dõi lưu lượng kết nối và rà soát nhật ký đã ẩn thông tin nhạy cảm để kiểm chứng hành vi, tuyệt đối không đưa tài liệu cá nhân thật vào các ca thử nghiệm chưa rõ đường đi.

Khả năng khôi phục khi gặp sự cố phải được thử ngay lúc người dùng đang có thay đổi chưa lưu. Thực tế sử dụng cho thấy người dùng quan tâm công sức chỉnh sửa có bị mất hay không nhiều hơn là mã lỗi kỹ thuật. Khi mô phỏng rớt mạng hoặc hết phiên, nhóm kiểm tra xem nội dung đang nhập, bản PDF hiện tại và đường dẫn lưu đích có được bảo toàn đúng như thiết kế hay không.

Mọi kết quả đo hiệu năng và ổn định đều gắn kèm thông số máy chạy. Một cấu hình chạy mượt không bảo đảm mọi máy khác đều tương tự, nhưng nó tạo ra cột mốc tái lập rõ ràng để nhóm so sánh sau mỗi lần tối ưu.

<a id="55-build-đóng-gói-và-điều-kiện-phát-hành"></a>

### 5.5 Build đóng gói và điều kiện phát hành

Kho mã nguồn đã thiết lập sẵn quy trình build desktop cho Windows, macOS và Linux kèm cấu hình đóng gói của Tauri. Riêng luồng Windows sẽ cài đặt thư viện phụ thuộc, kiểm tra cấu hình Drive, chạy kiểm thử đóng gói AI, chuẩn bị runtime rồi xuất bộ cài NSIS và MSI. Các nền tảng còn lại cũng đã khai báo mục tiêu tương ứng trong cấu hình ứng dụng, còn trạng thái đạt hay lỗi của từng đợt phát hành sẽ bám theo gói artifact và nhật ký CI thực tế.

Runtime AI đóng gói kèm chỉ lo luồng trợ lý, không thay cho backend xử lý PDF. Bản desktop hiện cấu hình trỏ về localhost:8081 nên máy chạy hoặc máy chủ vẫn phải bật sẵn backend tương ứng. Lưu ý rằng backend chạy trực tiếp mặc định mở cổng 8080 nếu không ghi đè. Nhóm phải cấu hình khớp cổng ngay từ bước nghiệm thu để tránh tình trạng cài xong ứng dụng nhưng mọi công cụ server đều báo lỗi kết nối.

<a id="bảng-34-các-lớp-kiểm-tra-trước-phát-hành"></a>

**Bảng 34. Các lớp kiểm tra trước phát hành**

| Lớp | Nội dung kiểm tra | Kết quả cần lưu giữ |
| --- | --- | --- |
| Source và phụ thuộc | Phiên bản, lock file, typecheck và test | Commit cùng log kiểm tra |
| Bundle AI | Đúng nền tảng, checksum và đường dẫn | Manifest, log chuẩn bị và test |
| Bộ cài desktop | Cài mới, mở tệp, lưu và gỡ | Artifact cùng biên bản máy sạch |
| Backend | Engine, phông, cổng và health | Image hoặc gói chạy cùng cấu hình |
| Tích hợp ngoài | OAuth, model và hạn mức | Kịch bản tài khoản thử đã hoàn tất |
| Phân phối | Chữ ký bộ cài và nguồn tải | Thông tin bản phát hành được kiểm chứng |

Việc ký số bộ cài chỉ tính là hoàn tất khi kiểm tra trực tiếp trên gói cài đặt xuất bản. Trong cấu hình hiện tại của nhóm, các trường chứng chỉ ký cho Windows và macOS chưa được điền đầy đủ để tạo bản phát hành có chữ ký. Nhóm xếp bước ký số và xác minh chữ ký vào danh sách điều kiện trước khi phát hành rộng rãi.

Nếu triển khai backend dưới dạng dịch vụ công khai, hệ thống cần đặt sau reverse proxy có HTTPS, giới hạn tần suất gọi, khống chế kích thước tệp tải lên và cấu hình timeout phù hợp. Bản API mở trong mã nguồn chủ yếu phục vụ mô hình chạy nội bộ hoặc cục bộ, chưa tự động an toàn khi phơi trực tiếp ra Internet; đơn vị vận hành cần chọn mô hình phân quyền khớp với nhóm người dùng thực tế.

Các câu lệnh build và hướng dẫn cài đặt chi tiết được trình bày ở Phụ lục A. Trước khi phát hành chính thức, bộ cài cần được cài thử trên máy sạch và chạy trọn vẹn các luồng chính — mở tệp, xử lý PDF qua backend đúng cổng, hỏi trợ lý AI và lưu kết quả — để xác nhận mọi mảnh ghép vận hành ăn khớp.

<a id="56-hạn-chế-hiện-tại-và-bài-học-kinh-nghiệm"></a>

### 5.6 Hạn chế hiện tại và bài học kinh nghiệm

Tổng kết lại, HVH PDF đã thành hình rõ nét ở mức phiên bản thử nghiệm tích hợp: có không gian đọc và chỉnh sửa tài liệu, tập dịch vụ PDF và chuyển đổi định dạng, cầu nối desktop viết bằng Rust, runtime AI đóng gói sẵn cùng kết nối Google Drive. Dự án cũng sở hữu bộ kiểm thử bao phủ dữ liệu giao tiếp, tình huống biên và trạng thái ngữ cảnh AI, tạo đà thuận lợi để chuẩn hóa lên bản phát hành hoàn chỉnh.

Hạn chế dễ thấy đầu tiên là tài liệu kỹ thuật trong kho mã chưa cập nhật kịp với tốc độ sửa code. Tệp README và ghi chú về AI vẫn còn nhắc một số nhánh xử lý và giới hạn cũ, trong khi aiService thực tế chỉ chạy qua Antigravity và nhánh native đọc trực tiếp tệp PDF. Độ vênh này dễ khiến người mới tham gia hiểu sai luồng dữ liệu, nên nhóm cần quy định rõ tài liệu chuẩn và cập nhật đồng thời mỗi khi đổi mã nguồn.

<a id="bảng-35-hạn-chế-và-ảnh-hưởng-đối-với-sử-dụng-hoặc-bảo-trì"></a>

**Bảng 35. Hạn chế và ảnh hưởng đối với sử dụng hoặc bảo trì**

| Hạn chế | Ảnh hưởng | Hướng xử lý |
| --- | --- | --- |
| Tài liệu và source khác nhau | Hiểu sai cấu hình, quyền hoặc khả năng AI | Đồng bộ tài liệu theo luồng thực tế |
| Backend là thành phần riêng | Bộ cài chưa tự bảo đảm công cụ server sẵn sàng | Làm rõ mô hình triển khai và trạng thái |
| Phụ thuộc CLI và tài khoản | Hành vi và hạn mức có thể thay đổi | Khóa runtime, kiểm tra tương thích |
| Chuyển đổi PDF khó bảo toàn | Bảng và bố cục có thể cần sửa lại | Bộ mẫu và tiêu chí chất lượng theo định dạng |
| Chưa hoàn tất nghiệm thu E2E đa nền tảng | Chưa thể kết luận ổn định trên mọi nền tảng | Nghiệm thu trên máy sạch và lưu nhật ký chạy |
| Quy ước tham số công cụ cần thống nhất | Tên được parser nhận có thể khác nhánh xử lý | Định nghĩa schema và test xuyên tầng |

Điểm hạn chế đáng lưu ý thứ hai nằm ở cơ chế trích dẫn của trợ lý AI. Giao diện hiện tách số trang từ câu trả lời để tạo liên kết nhảy trang, nhưng chưa có bước kiểm chứng xem nội dung trên trang đó có thực sự chứng minh cho nhận định của mô hình hay không. Việc kiểm tra số trang hợp lệ khác hẳn với kiểm chứng ngữ nghĩa. Ở phiên bản sau, nhóm dự kiến bổ sung dữ liệu trích dẫn có cấu trúc và hiển thị vùng tài liệu AI đã đọc để người dùng dễ kiểm tra lại.

Từ quá trình triển khai và đối chiếu các hạn chế trên, nhóm rút ra ba bài học kỹ thuật đáng chú ý cho các phiên bản kế tiếp.

Bài học đầu tiên là phải thiết kế quản lý phiên bản dữ liệu song hành với giao diện. Trước mắt người dùng chỉ có một tệp duy nhất. Thế nhưng bên dưới lại tồn tại tệp gốc trên đĩa, bản nạp trong engine, Blob xuất ra, chuỗi Base64, tệp tạm và đầu ra từ backend. Nếu các bản này không gắn chung mã nhận diện lần sửa, màn hình rất dễ hiển thị bản mới trong khi công cụ lại chạy trên bản cũ.

Bài học thứ hai là đóng gói bộ cài không tự động triệt tiêu mọi phụ thuộc bên ngoài. Kèm sẵn runtime AI giúp người dùng bỏ qua bước cài công cụ dòng lệnh, nhưng hệ thống vẫn phụ thuộc vào tài khoản mô hình và dịch vụ backend PDF chạy đúng cổng. Tài liệu triển khai cần nêu thẳng những điều kiện này để tránh lỗi cấu hình khó hiểu.

Bài học thứ ba nằm ở việc ưu tiên viết kiểm thử tại các điểm giao tiếp dễ gãy như bộ phân tích JSON, dữ liệu multipart, header tải tệp, hủy tiến trình và xung đột lưu tệp. Những chi tiết này ảnh hưởng dây chuyền tới nhiều công cụ cùng lúc nên việc giữ test bám sát lỗi thực tế mang lại hiệu quả cao nhất.

<a id="57-lộ-trình-hoàn-thiện-theo-mức-ưu-tiên"></a>

### 5.7 Lộ trình hoàn thiện theo mức ưu tiên

Lộ trình phát triển tiếp theo của nhóm đặt tính nhất quán và kiểm chứng lên trước, rồi mới mở rộng thêm tính năng mới. Nhồi thêm công cụ trong khi cấu trúc gọi hàm giữa các tầng còn vài chỗ lệch nhau sẽ khiến chi phí sửa lỗi hồi quy phình to và khó khoanh vùng nguyên nhân. Việc làm đầu tiên là đồng bộ tài liệu kiến trúc, cấu hình cổng, danh mục tool schema và chốt bộ dữ liệu thử nghiệm dùng chung.

Bước thứ hai tập trung gia cố các luồng đụng chạm trực tiếp tới dữ liệu người dùng: đồng bộ bản PDF đang mở, xử lý xung đột khi lưu đè, chuỗi gọi công cụ AI liên tiếp và xử lý gói kết quả nhiều tệp. Các luồng này phải có tiêu chí đầu ra rõ ràng và kiểm thử xuyên suốt từ giao diện xuống lõi native lẫn backend. Chỉ khi có bộ số đo nền đầy đủ, nhóm mới tiến hành tối ưu tốc độ và bộ nhớ một cách có cơ sở, tránh chỉnh sửa theo cảm tính trên một máy cá nhân.

<a id="bảng-36-lộ-trình-đề-xuất-và-điều-kiện-hoàn-thành"></a>

**Bảng 36. Lộ trình đề xuất và điều kiện hoàn thành**

| Giai đoạn | Trọng tâm | Sản phẩm kiểm chứng |
| --- | --- | --- |
| Ưu tiên 1 | Đồng bộ tài liệu, cổng kết nối và quy ước AI | Tài liệu đồng bộ mã nguồn cùng test kiểm tra schema |
| Ưu tiên 2 | Bộ mẫu PDF và Office đại diện | Danh mục dữ liệu, tiêu chí và kết quả chuẩn |
| Ưu tiên 3 | Luồng lưu, hủy và phản hồi muộn | E2E có mã yêu cầu và biên bản đầu ra |
| Ưu tiên 4 | Bundle và runtime đa nền tảng | Bộ cài máy sạch và log kiểm tra |
| Ưu tiên 5 | Hiệu năng và khả năng phục hồi | Số đo nền và thử tải theo cấu hình |
| Mở rộng | OCR, phản hồi tiến độ và nguồn AI rõ hơn | Đặc tả riêng và tiêu chí chất lượng |

Bổ sung nhận dạng ký tự quang học (OCR) cho PDF dạng ảnh quét là hướng đi rất thực tế, nhưng không thể làm qua loa bằng cách gắn thêm một nút bấm. Nhóm cần chọn đúng engine, gói ngôn ngữ tiếng Việt, cơ chế nhúng lớp chữ ẩn và tiêu chí đánh giá độ chính xác với bảng biểu hay công thức. Tệp ảnh gốc cũng phải được giữ nguyên để người dùng so sánh, bởi sai sót từ khâu OCR có thể kéo theo câu trả lời AI phía sau bị lệch theo.

Cải thiện phản hồi tiến độ và hiển thị từng dòng (streaming) cũng phải thiết kế đồng bộ giữa các tầng. Hiện tại runtime AI đã trả dữ liệu dạng stream-json nhưng tầng Rust mới chỉ gom lấy sự kiện cuối cùng. Muốn chữ hiện dần mượt mà trên màn hình, nhóm cần thiết kế lại kênh phát sự kiện, cơ chế hủy ngang và khóa chống trộn ngữ cảnh, tránh cảnh nội dung đang chạy của tệp cũ tràn sang tệp mới mở.

Các chặng trong lộ trình được nhóm chốt theo tiêu chí hoàn thành cụ thể hơn là ấn định mốc ngày thiếu căn cứ. Khi phân bổ nguồn lực và máy kiểm thử cố định, từng hạng mục có thể dễ dàng chuyển thành lịch trình chi tiết gắn với người phụ trách.

<a id="kết-luận"></a>

## KẾT LUẬN

Nhóm 10 đã xây dựng HVH PDF thành một ứng dụng desktop tích hợp, gom các tác vụ đọc, chú thích và xử lý PDF vào cùng một không gian làm việc. Giao diện React chạy trong WebView của Tauri, tầng Rust lo thao tác hệ thống, còn backend Spring Boot đảm nhiệm xử lý tài liệu chuyên sâu. Các nhóm công cụ về trang, tách ghép, chỉnh sửa nội dung, bảo mật, đính kèm và chuyển đổi đều tách thành dịch vụ riêng. Bên cạnh đó là trợ lý AI và đồng bộ Google Drive với cơ chế phân quyền cùng vòng đời dữ liệu độc lập.

Điểm đáng giá của hệ thống nằm ở sự liền mạch giữa giao diện tương tác và vòng đời tệp: người dùng mở tài liệu, chạy công cụ rồi xem trước ngay kết quả trong cùng một cửa sổ. Các tình huống dễ lỗi như xem trước trung gian, hủy tác vụ, theo dõi thay đổi trên đĩa hay đổi tệp lúc AI đang chạy đều đã có thiết kế và ca kiểm thử tự động đi kèm. Vì backend không giữ tài khoản hay cơ sở dữ liệu, việc quản lý tệp tạm, bộ nhớ và quyền truy cập tại máy cục bộ luôn được đặt ở mức ưu tiên cao.

Trợ lý AI của HVH PDF hiện vận hành qua Antigravity CLI đóng gói sẵn: chế độ hỏi toàn tài liệu chuyển bản PDF đang mở qua IPC xuống Rust để ghi vào workspace tạm, chế độ hỏi trích đoạn thu gọn đúng vùng văn bản bôi đen, còn đề xuất chỉnh sửa được ánh xạ sang công cụ ứng dụng kèm bước xem trước. Phần suy luận vẫn kết nối tới dịch vụ mô hình qua mạng, và các liên kết nhảy trang do AI gợi ý đóng vai trò hỗ trợ tra cứu để người dùng tự đối chiếu.

Các đánh giá trong báo cáo bám sát hiện trạng mã nguồn, cấu hình và bộ kiểm thử nhóm đã triển khai. Phía frontend đạt đủ 64 ca Vitest trên 15 tệp, sạch lỗi kiểm tra kiểu TypeScript, vượt qua 4/4 kịch bản đóng gói runtime AI và 3/3 kịch bản cấu hình Drive. Backend cũng đã có sẵn 11 lớp kiểm thử JUnit. Phần còn thiếu là nhật ký đo tải nặng và biên bản cài đặt trên máy sạch đa hệ điều hành, vốn là bước bắt buộc trước khi phát hành chính thức.

Ở chặng đường tiếp theo, nhóm sẽ ưu tiên đồng bộ tài liệu kỹ thuật với mã nguồn thực tế, thống nhất cấu trúc khai báo các công cụ AI và xây dựng bộ dữ liệu đánh giá dùng lặp lại được. Các thao tác lưu tệp, hủy tiến trình và khôi phục lỗi cũng sẽ được kiểm thử xuyên suốt cả ba tầng. Sau khi có số đo nền ổn định, dự án có thể mở rộng thêm OCR cho PDF quét, cơ chế trích dẫn nguồn có cấu trúc và hiển thị tiến độ theo thời gian thực để nâng cao trải nghiệm thực tế của sản phẩm.

<a id="tài-liệu-tham-khảo"></a>

## TÀI LIỆU THAM KHẢO

[1] International Organization for Standardization (ISO). ISO 32000-2:2020 — Document management — Portable document format — Part 2: PDF 2.0. https://www.iso.org/standard/75839.html.

[2] Tauri. Tauri Architecture. https://v2.tauri.app/concept/architecture/.

[3] Tauri. Security. https://v2.tauri.app/security/.

[4] Apache Software Foundation. PDFBox 3.0 Migration Guide. https://pdfbox.apache.org/3.0/migration.html.

[5] EmbedPDF. React PDF Viewer và Using with React, tài liệu phiên bản 2. https://v2.embedpdf.com/docs/react và https://v2.embedpdf.com/docs/engines/react-integration.

[6] qpdf Project. Running qpdf. https://qpdf.readthedocs.io/en/latest/cli.html.

[7] N. Sakimura, J. Bradley và N. Agarwal. Proof Key for Code Exchange by OAuth Public Clients. RFC 7636, IETF, 2015. https://www.rfc-editor.org/rfc/rfc7636.

[8] W. Denniss và J. Bradley. OAuth 2.0 for Native Apps. RFC 8252, IETF, 2017. https://www.rfc-editor.org/info/rfc8252/.

[9] Google for Developers. Choose Google Drive API scopes. https://developers.google.com/workspace/drive/api/guides/api-specific-auth.

[10] The Document Foundation. Starting the LibreOffice Software With Parameters. https://help.libreoffice.org/latest/en-US/text/shared/guide/start_parameters.html.

[11] Spring. Spring Boot 3.5 Reference, Servlet Web Applications. https://docs.spring.io/spring-boot/3.5/reference/web/servlet.html.

[12] React. Learn React. https://react.dev/learn.

[13] The Rust Project Developers. The Rust Programming Language. https://doc.rust-lang.org/book/.

[14] Microsoft. TypeScript Documentation. https://www.typescriptlang.org/docs/.

[15] Vite. Getting Started with Vite. https://vite.dev/guide/.

[16] Docker. Docker Compose Overview. https://docs.docker.com/compose/.

<a id="phụ-lục-a-môi-trường-và-quy-trình-cài-đặt"></a>

## PHỤ LỤC A MÔI TRƯỜNG VÀ QUY TRÌNH CÀI ĐẶT

<a id="a1-điều-kiện-chuẩn-bị"></a>

### A.1 Điều kiện chuẩn bị

Hướng dẫn dưới đây phục vụ cả môi trường phát triển lẫn triển khai thực tế. Người dùng cuối cài bản desktop không cần tự cài Node hay Python vì tệp thực thi AI đã được đóng gói sẵn trong bộ cài. Dẫu vậy, cấu hình mặc định vẫn đòi hỏi một dịch vụ backend PDF đang hoạt động để xử lý các tác vụ phía server, nên cần xác định rõ mô hình chạy backend cục bộ hay từ xa trước khi phân phối.

<a id="bảng-37-thành-phần-môi-trường-phát-triển-và-vai-trò"></a>

**Bảng 37. Thành phần môi trường phát triển và vai trò**

| Thành phần | Điều kiện theo hướng dẫn dự án | Vai trò |
| --- | --- | --- |
| Node.js và npm | Node 22.12 trở lên | Cài phụ thuộc và build frontend |
| Rust và Cargo | Toolchain phù hợp Tauri | Build lõi desktop native |
| Java | JDK 21 | Chạy backend trực tiếp |
| Docker Compose | Compose v2 khi chọn container | Triển khai backend và engine |
| LibreOffice và qpdf | Có sẵn trong image hoặc cài khi chạy trực tiếp | Chuyển đổi và xử lý PDF |
| Phông chữ | Bộ font phù hợp dữ liệu đầu vào | Giảm sai khác bố cục và mất glyph |
| OAuth Drive | Dự án Google cấu hình đúng ứng dụng desktop | Mở chọn tệp và cấp quyền drive.file |

<a id="a2-chạy-backend-bằng-docker"></a>

### A.2 Chạy backend bằng Docker

Tại thư mục pdf_tools, chạy script khởi tạo tệp môi trường rồi khởi động dịch vụ bằng Docker Compose. Kiến trúc backend hiện tại không sử dụng cơ sở dữ liệu nên bỏ qua hoàn toàn bước cấu hình database. Lưu ý rằng nếu máy từng chạy phiên bản cũ còn lưu container hay volume, lệnh khởi chạy sẽ không tự động xóa dữ liệu tồn đọng đó.

```
cd pdf_tools
bash scripts/init-env.sh
docker compose up -d --build --wait
docker compose logs -f backend
```

<a id="a3-chạy-backend-trực-tiếp"></a>

### A.3 Chạy backend trực tiếp

Để chạy trực tiếp không qua Docker, máy cần cài sẵn JDK 21, LibreOffice và qpdf. Nếu các công cụ này chưa có trong biến PATH hệ thống, cần khai báo đường dẫn cụ thể trong tệp cấu hình. Trên Windows, sử dụng Maven Wrapper với hậu tố .cmd; trên macOS hoặc Linux thì dùng bản wrapper tương ứng của shell.

```
cd pdf_tools
mvnw.cmd spring-boot:run
```

Khi chạy trực tiếp, backend mặc định mở cổng 8080 trong khi ứng dụng desktop đang trỏ tới localhost:8081. Để hai phía giao tiếp được với nhau, cần chỉnh lại biến SERVER_PORT, cổng ánh xạ của Docker Compose hoặc địa chỉ API trên desktop cho trùng khớp. Lúc gọi endpoint kiểm tra sức khỏe (health check), nhớ dùng đúng địa chỉ cổng đã cấu hình thực tế.

<a id="a4-phát-triển-và-build-desktop"></a>

### A.4 Phát triển và build desktop

Các câu lệnh bên dưới tổng hợp từ package.json và tài liệu hướng dẫn trong thư mục frontend. Quá trình build desktop sẽ tự kích hoạt bước chuẩn bị runtime AI theo cấu hình Tauri. Ở lần chạy đầu tiên, máy cần có mạng để tải gói phụ thuộc và công cụ giải nén; nếu xuất hiện báo lỗi checksum thì phải kiểm tra và xử lý dứt điểm trước khi tiếp tục đóng gói.

```
cd frontend
npm ci
npm run desktop:dev
npm run desktop:build
```

<a id="a5-cấu-hình-và-kiểm-tra"></a>

### A.5 Cấu hình và kiểm tra

Tuyệt đối không đưa khóa bí mật thật vào báo cáo hay đẩy lên kho mã nguồn. Các biến cấu hình riêng theo từng máy được đặt trong tệp .env.local hoặc .env.desktop.local theo đúng cơ chế của dự án. Với tính năng Google Drive, cần bật Google Drive API trên console, khai báo thông tin OAuth cho ứng dụng desktop và chỉ xin quyền ở phạm vi drive.file.

<a id="bảng-38-cấu-hình-cần-kiểm-tra-trước-khi-chạy"></a>

**Bảng 38. Cấu hình cần kiểm tra trước khi chạy**

| Tên | Ý nghĩa | Lưu ý |
| --- | --- | --- |
| VITE_DESKTOP_BACKEND_URL | Địa chỉ backend của desktop | Phải khớp môi trường triển khai |
| VITE_DESKTOP_LOCK_SERVER | Chính sách khóa server desktop | Kiểm tra hành vi UI theo bản build |
| SERVER_PORT | Cổng chạy backend trực tiếp | Mặc định 8080 nếu không ghi đè |
| BACKEND_PORT | Cổng host Compose | Khớp URL mà client sử dụng |
| LIBREOFFICE_EXECUTABLE | Đường dẫn executable Office | Dùng khi chạy ngoài image |
| PDF_TEMP_DIRECTORY | Vùng tạm backend | Có quyền ghi và dung lượng phù hợp |
| CORS_ALLOWED_ORIGINS | Origin frontend được phép | Không thay thế xác thực server công khai |
| AI_ENABLED | Cho phép endpoint AI Java | Kiểm tra riêng với chính sách CLI native |

<a id="a6-lệnh-kiểm-tra-hiện-có"></a>

### A.6 Lệnh kiểm tra hiện có

Thực thi từng lệnh ngay trong thư mục của thành phần tương ứng và lưu lại nhật ký chạy gắn với phiên bản mã nguồn đang kiểm tra. Các lệnh này dùng để nhóm và người nghiệm thu tái lập kết quả trên từng môi trường cụ thể.

```
frontend: npm run typecheck
frontend: npm test
frontend: npm run desktop:test-ai-bundle
frontend: node --test scripts/desktopGoogleDriveConfig.test.mjs
pdf_tools: mvnw.cmd test
pdf_tools: mvnw.cmd clean package
```

Sau khi đóng gói xong bộ cài, tiến hành cài mới trên máy sạch rồi chạy thử đủ luồng: mở tệp, đọc trang, lưu thay đổi, chuyển đổi định dạng, hỏi trợ lý AI và kết nối Google Drive bằng tài khoản thử nghiệm. Nếu bật ký số bộ cài, cần xác minh chữ ký trực tiếp trên tệp cài đặt đầu ra.

<a id="phụ-lục-b-danh-mục-nhóm-api"></a>

## PHỤ LỤC B DANH MỤC NHÓM API

Danh mục đường dẫn dưới đây được nhóm tổng hợp trực tiếp từ các annotation trong lớp controller Java. Bảng giúp tra cứu nhanh cấu trúc API trong mã nguồn, còn khi triển khai thực tế nên kết hợp thêm tài liệu OpenAPI sinh trực tiếp từ bản server đang chạy. Trước khi viết client hoặc ca kiểm thử mới, hãy xem lại chữ ký phương thức để chắc chắn tên tham số khớp hoàn toàn.

<a id="b1-aiclicontroller"></a>

### B.1 AiCliController

Nhóm endpoint của AiCliController sử dụng tiền tố chung /api/v1/ai/cli, kết hợp giữa khai báo ở cấp lớp và từng phương thức bên dưới.

<a id="bảng-39-điểm-cuối-trong-aiclicontroller"></a>

**Bảng 39. Điểm cuối trong AiCliController**

| Phương thức | Đường dẫn đầy đủ |
| --- | --- |
| POST | /api/v1/ai/cli/context |

Khi tích hợp phía client vào AiCliController, cần xem kỹ tham số tải tệp multipart, định dạng phản hồi và các ngoại lệ trả về trong lớp controller cũng như service liên quan để tránh lệch kiểu dữ liệu giữa các phiên bản server.

<a id="b2-pdfconvertcontroller"></a>

### B.2 PdfConvertController

Nhóm endpoint chuyển đổi tài liệu thuộc PdfConvertController dùng tiền tố /api/v1/convert, được ghép từ đường dẫn cấp lớp và phương thức như bảng sau.

<a id="bảng-40-điểm-cuối-trong-pdfconvertcontroller"></a>

**Bảng 40. Điểm cuối trong PdfConvertController**

| Phương thức | Đường dẫn đầy đủ |
| --- | --- |
| POST | /api/v1/convert/file/pdf |
| POST | /api/v1/convert/img/pdf |
| POST | /api/v1/convert/pdf/img |
| POST | /api/v1/convert/pdf/text |
| POST | /api/v1/convert/pdf/word |
| POST | /api/v1/convert/pdf/presentation |
| POST | /api/v1/convert/pdf/csv |
| POST | /api/v1/convert/pdf/xlsx |
| POST | /api/v1/convert/pdf/markdown |
| POST | /api/v1/convert/pdf/xml |
| POST | /api/v1/convert/svg/pdf |
| POST | /api/v1/convert/markdown/pdf |
| POST | /api/v1/convert/cbz/pdf |
| POST | /api/v1/convert/pdf/cbz |

Với nhóm API chuyển đổi này, phía gọi dịch vụ cần kiểm tra kỹ tên trường multipart, định dạng tệp đầu ra và mã lỗi ngoại lệ trong controller cùng service chuyển đổi trước khi đóng gói thành kịch bản kiểm thử hoặc client tự động.

<a id="b3-pdfgeneralcontroller"></a>

### B.3 PdfGeneralController

Các tác vụ xử lý trang và tách ghép chung nằm trong PdfGeneralController dưới tiền tố /api/v1/general, chi tiết từng đường dẫn liệt kê ngay sau đây.

<a id="bảng-41-điểm-cuối-trong-pdfgeneralcontroller"></a>

**Bảng 41. Điểm cuối trong PdfGeneralController**

| Phương thức | Đường dẫn đầy đủ |
| --- | --- |
| POST | /api/v1/general/merge-pdfs |
| POST | /api/v1/general/rearrange-pages |
| POST | /api/v1/general/remove-pages |
| POST | /api/v1/general/rotate-pdf |
| POST | /api/v1/general/crop |
| POST | /api/v1/general/scale-pages |
| POST | /api/v1/general/multi-page-layout |
| POST | /api/v1/general/pdf-to-single-page |
| POST | /api/v1/general/remove-image-pdf |
| POST | /api/v1/general/split-pages |
| POST | /api/v1/general/split-pdf-by-sections |
| POST | /api/v1/general/split-by-size-or-count |
| POST | /api/v1/general/split-pdf-by-chapters |
| POST | /api/v1/general/split-for-poster-print |

Trước khi nối giao diện hoặc script kiểm thử vào PdfGeneralController, nên soát lại danh sách tham số multipart, kiểu dữ liệu trả về (PDF hoặc ZIP) và các trường hợp ngoại lệ trong mã nguồn service tương ứng.

<a id="b4-pdfmisccontroller"></a>

### B.4 PdfMiscController

Nhóm tính năng bổ trợ của PdfMiscController khai báo tiền tố /api/v1/misc, với các đường dẫn cụ thể ghép từ annotation phương thức như trong bảng.

<a id="bảng-42-điểm-cuối-trong-pdfmisccontroller"></a>

**Bảng 42. Điểm cuối trong PdfMiscController**

| Phương thức | Đường dẫn đầy đủ |
| --- | --- |
| POST | /api/v1/misc/add-page-numbers |
| POST | /api/v1/misc/remove-blanks |
| POST | /api/v1/misc/extract-images |
| POST | /api/v1/misc/compress-pdf |
| POST | /api/v1/misc/auto-rotate-pdf |
| POST | /api/v1/misc/list-attachments |
| POST | /api/v1/misc/add-attachments |
| POST | /api/v1/misc/rename-attachment |
| POST | /api/v1/misc/delete-attachment |
| POST | /api/v1/misc/extract-attachments |
| POST | /api/v1/misc/extract-single-attachment |
| POST | /api/v1/misc/batch-process-attachments |

Do mỗi công cụ trong PdfMiscController nhận bộ tham số khá đa dạng, phía client cần kiểm tra trực tiếp khai báo multipart, kiểu phản hồi và ngoại lệ ở tầng controller lẫn service khi triển khai tích hợp.

<a id="b5-pdfsecuritycontroller"></a>

### B.5 PdfSecurityController

Toàn bộ chức năng mật khẩu, mã hóa và bảo vệ tài liệu gom trong PdfSecurityController với tiền tố /api/v1/security.

<a id="bảng-43-điểm-cuối-trong-pdfsecuritycontroller"></a>

**Bảng 43. Điểm cuối trong PdfSecurityController**

| Phương thức | Đường dẫn đầy đủ |
| --- | --- |
| POST | /api/v1/security/prepare-pdf-session |
| POST | /api/v1/security/restore-pdf-protection |
| POST | /api/v1/security/add-password |
| POST | /api/v1/security/remove-password |
| POST | /api/v1/security/add-watermark |

Khi gọi các endpoint bảo mật của PdfSecurityController, cần rà soát kỹ tham số multipart, kiểu phản hồi và các ngoại lệ xử lý mật khẩu trong controller và service đi kèm để bảo đảm tương thích với bản server đang chạy.

<a id="phụ-lục-c-danh-mục-mã-nguồn-và-cầu-nối"></a>

## PHỤ LỤC C DANH MỤC MÃ NGUỒN VÀ CẦU NỐI

<a id="c1-frontend-và-quản-lý-tài-liệu"></a>

### C.1 Frontend và quản lý tài liệu

<a id="bảng-44-các-đầu-mối-frontend-phục-vụ-tra-cứu"></a>

**Bảng 44. Các đầu mối frontend phục vụ tra cứu**

| Vị trí trong frontend/src/editor | Vai trò |
| --- | --- |
| services/aiService.ts | Giao diện dịch vụ AI và cấu hình nhà cung cấp |
| services/aiCliService.ts | Chuẩn bị ngữ cảnh, gọi IPC và parse phản hồi |
| services/aiEditTools.ts | Danh sách 12 công cụ chỉnh sửa và ánh xạ endpoint |
| services/aiResultService.ts | Xử lý artifact PDF hoặc nhiều tệp |
| services/localFileSaveService.ts | Điều phối lưu tệp cục bộ |
| services/diskFileSync.ts | Đồng bộ trạng thái tệp trên đĩa |
| services/backendHealthMonitor.ts | Theo dõi trạng thái backend |
| services/googleDriveService.ts | Luồng dịch vụ Drive phía giao diện |
| services/aiCredentialStore.ts | Lớp truy cập cấu hình AI |
| components/viewer/PdfAiAssistant.tsx | Giao diện hỏi và quản lý lịch sử AI |
| components/viewer/PdfAiResultPreview.tsx | Xem trước tệp do công cụ tạo |

<a id="c2-backend-java"></a>

### C.2 Backend Java

Mã nguồn Java đặt tại gói gốc pdf_tools/src/main/java/com/hoamzdev/pdf_tools. Trong đó, các lớp controller chia nhóm trong pdf/controller, logic nghiệp vụ nằm ở pdf/service và các thành phần dùng chung đặt tại pdf/support; riêng nhánh ai chứa endpoint phục vụ ngữ cảnh CLI cùng bộ công cụ PDF lõi.

<a id="bảng-45-các-lớp-java-cần-tra-cứu-khi-bảo-trì"></a>

**Bảng 45. Các lớp Java cần tra cứu khi bảo trì**

| Nhóm | Thành phần |
| --- | --- |
| Controller PDF | PdfGeneralController, PdfMiscController, PdfSecurityController, PdfConvertController |
| Dịch vụ trang | PdfPageService, PdfSplitService |
| Dịch vụ nội dung | PdfContentService, PdfAttachmentService, PdfSecurityService |
| Chuyển đổi | OfficeConversionService, PdfTextAndTableConvertService, PdfImageAndDocumentConvertService |
| Hạ tầng | PdfDocumentLoader, UploadValidator, TempWorkspaceService, PageSelectionParser |
| Tiến trình Office | LibreOfficeProcessRunner, LibreOfficeProfileFactory |
| AI | AiCliController, AiCliContextService, PdfAiTools |
| Lỗi và cấu hình | ApiExceptionHandler, PdfException, SecurityConfig và properties |

<a id="c3-native-rust-và-lệnh-ipc"></a>

### C.3 Native Rust và lệnh IPC

Toàn bộ lõi native Rust nằm dưới frontend/src-tauri/src, với các lệnh IPC được đăng ký tập trung tại lib.rs và cài đặt chi tiết trong từng module thuộc commands. Danh sách trong bảng chỉ mang tính tra cứu nhanh; khi kiểm tra lệnh nào thực sự mở ra cho frontend, hãy xem trực tiếp macro generate_handler trong bản mã đang chạy.

<a id="bảng-46-module-native-và-trách-nhiệm"></a>

**Bảng 46. Module native và trách nhiệm**

| Module trong commands | Nội dung tra cứu |
| --- | --- |
| ai_cli.rs | Đăng nhập PTY, kiểm tra tài khoản, model, chạy và hủy CLI |
| ai_settings.rs | Lưu, đọc và xóa cấu hình qua kho khóa |
| google_drive_oauth.rs | Khởi tạo OAuth, state, PKCE và callback loopback |
| google_drive.rs | Truyền dữ liệu và thao tác Drive |
| files.rs, file_lock.rs | Tệp và trạng thái khóa |
| watcher.rs | Theo dõi thay đổi ngoài ứng dụng |
| print.rs | Tích hợp in native |
| connection.rs, backend.rs | Chính sách kết nối và backend |
| local_proxy.rs | Cầu nối HTTP cục bộ theo luồng ứng dụng |
| window.rs, default_app.rs | Cửa sổ và tích hợp ứng dụng mặc định |

<a id="c4-công-cụ-ai-được-khai-báo"></a>

### C.4 Công cụ AI được khai báo

<a id="bảng-47-danh-mục-công-cụ-chỉnh-sửa-trong-aiedittools"></a>

**Bảng 47. Danh mục công cụ chỉnh sửa trong aiEditTools**

| Tên công cụ | Mục đích |
| --- | --- |
| rotatePdf | Xoay trang theo góc được điều phối |
| removePages | Loại bỏ tập trang |
| rearrangePages | Sắp xếp trang hoặc chế độ hỗ trợ |
| compressPdf | Tối ưu dung lượng theo tham số |
| addPageNumbers | Bổ sung số trang |
| addWatermark | Bổ sung dấu hiển thị |
| removeBlanks | Loại trang được phân loại trắng |
| autoRotatePdf | Điều chỉnh hướng trang |
| addPassword, removePassword | Thiết lập bảo vệ với thông tin hợp lệ |
| addBookmark | Thêm dấu trang phía client |
| convertPdf | Chuyển sang định dạng thuộc danh sách |

Bốn công cụ getDocumentInfo, readPages, searchDocument và splitPdfAfterPage thuộc nhóm công cụ PDF lõi được khai báo đồng thời trong bộ phân tích phía frontend và lớp dịch vụ Java. Trước khi mở rộng thêm vòng lặp gọi tool mới hay cam kết đầy đủ hành vi trong một luồng chat, cần kiểm tra lại nhánh thực thi thực tế của từng tên gọi này.

<a id="phụ-lục-d-trích-đoạn-mã-và-hợp-đồng-tra-cứu"></a>

## PHỤ LỤC D TRÍCH ĐOẠN MÃ VÀ HỢP ĐỒNG TRA CỨU

<a id="d1-giới-hạn-pdf-truyền-vào-native"></a>

### D.1 Giới hạn PDF truyền vào native

Đoạn mã trích từ ai_cli.rs cho thấy cách tầng Rust kiểm tra giới hạn kích thước dữ liệu PDF sau khi giải mã Base64, ngay trước bước ghi ra tệp tạm. Cần lưu ý đây là chốt chặn của nhánh native CLI; các luồng xử lý PDF khác ở frontend hoặc backend có thể áp dụng ngưỡng riêng tùy ngữ cảnh.

```
if bytes.is_empty() || bytes.len() > 100 * 1024 * 1024 {
return Err("File PDF vượt quá giới hạn 100 MB.".into());
}
```

<a id="d2-truyền-pdf-hiện-hành-qua-ipc"></a>

### D.2 Truyền PDF hiện hành qua IPC

Đoạn trích từ aiCliService.ts minh họa cách frontend truyền chuỗi pdfBase64 qua cầu nối IPC từ đối tượng File của luồng chat. Để AI đọc đúng ngữ cảnh mới nhất, thành phần gọi hàm phải cung cấp đúng phiên bản tài liệu vừa chỉnh sửa.

```
raw = await invoke<string>("ai_cli_run", {
provider, model, effort, prompt: fullPrompt, pdfBase64, id
});
```

<a id="d3-thực-thi-chuỗi-công-cụ-trên-đầu-ra-pdf"></a>

### D.3 Thực thi chuỗi công cụ trên đầu ra PDF

Trích đoạn từ aiCliService.ts trình bày cơ chế chạy nối tiếp nhiều công cụ trên đầu ra PDF. Chuỗi thao tác chỉ tự động dùng kết quả trước làm đầu vào cho bước sau khi tệp trả về là một PDF đơn lẻ hợp lệ; trường hợp đầu ra là gói nén nhiều tệp sẽ rẽ sang nhánh xử lý riêng.

```
const isPdfArtifact =
lastReply.artifact.mediaType === "application/pdf" ||
lastReply.artifact.filename.toLowerCase().endsWith(".pdf");
if (!isPdfArtifact) break;
currentFile = artifactToFile(lastReply.artifact);
```

<a id="d4-nguyên-tắc-cập-nhật-hợp-đồng"></a>

### D.4 Nguyên tắc cập nhật hợp đồng

Mỗi khi thay đổi tên công cụ, danh sách tham số hay đường dẫn API, nhóm phải cập nhật đồng bộ bốn chỗ: prompt hướng dẫn AI, bộ parser, lớp điều phối và bộ test liên quan. Nếu định dạng phản hồi của CLI thay đổi, cả parser sự kiện phía Rust lẫn lớp xử lý JSON trên frontend đều cần kiểm tra lại; mọi điều chỉnh về quyền read_file hay workspace đều phải chạy thử trực tiếp trên tệp thực thi đóng gói.

Các đoạn mã trích trong phụ lục được rút gọn tối đa để tiện theo dõi khi bảo vệ đồ án. Toàn bộ mã nguồn đầy đủ và tệp quản lý thư viện đều lưu trong kho dự án; nhóm không đưa các tệp cấu hình chứa khóa bí mật vào nội dung báo cáo.

<a id="phụ-lục-e-mẫu-biên-bản-nghiệm-thu"></a>

## PHỤ LỤC E MẪU BIÊN BẢN NGHIỆM THU

<a id="e1-thông-tin-của-một-lần-kiểm-tra"></a>

### E.1 Thông tin của một lần kiểm tra

Biểu mẫu này dùng để ghi chép trong các đợt chạy nghiệm thu thực tế nên được để trống phần kết quả. Người kiểm thử điền đầy đủ phiên bản mã hoặc gói cài đặt, hệ điều hành, cấu hình phần cứng, phiên bản backend, bộ công cụ xử lý và runtime AI. Với các luồng đăng nhập dịch vụ ngoài, chỉ dùng tài khoản thử nghiệm và tuyệt đối không ghi token hay mật khẩu vào biên bản.

<a id="bảng-48-các-trường-cần-ghi-trong-biên-bản"></a>

**Bảng 48. Các trường cần ghi trong biên bản**

| Trường | Nội dung cần điền khi chạy |
| --- | --- |
| Nhận diện bản kiểm tra | Commit, tên bộ cài, phiên bản backend và runtime |
| Môi trường | Hệ điều hành, CPU, RAM, cổng và đường triển khai |
| Dữ liệu | Tên mẫu, dung lượng, số trang và đặc điểm |
| Thao tác | Các bước đủ để tái hiện |
| Kết quả mong đợi | Điều kiện đầu ra theo phiếu chức năng |
| Kết quả thực tế | Tệp, ảnh, log hoặc lỗi nhận được |
| Đánh giá | Đạt, chưa đạt hoặc bị chặn cùng nguyên nhân |
| Tài nguyên | Thời gian, bộ nhớ, dung lượng tạm nếu có đo |

<a id="e2-tập-kịch-bản-tối-thiểu"></a>

### E.2 Tập kịch bản tối thiểu

<a id="bảng-49-kịch-bản-nghiệm-thu-xuyên-tầng"></a>

**Bảng 49. Kịch bản nghiệm thu xuyên tầng**

| Mã | Kịch bản | Điều kiện cần xác nhận |
| --- | --- | --- |
| NT01 | Mở, chú thích, lưu và mở lại | Giữ đúng thay đổi và tệp gốc theo lựa chọn |
| NT02 | Ghép và tách PDF có trang đánh số | Đúng số, thứ tự và loại đầu ra |
| NT03 | Chuyển Office có bảng và chú thích | Mở được, không mất nội dung trọng yếu |
| NT04 | Hỏi AI sau khi sửa tài liệu | Dùng đúng bản hiện tại |
| NT05 | Đổi tệp khi đang hỏi AI | Không nhận phản hồi vào tệp mới |
| NT06 | Tạo PDF hoặc ZIP qua AI | Có xem trước và không tự tải |
| NT07 | Hủy trước và sau khi CLI chạy | Không giữ tiến trình hoặc kết quả không còn hiệu lực |
| NT08 | Chọn tệp Drive và thu hồi quyền | Phạm vi đúng, lỗi có hướng kết nối lại |
| NT09 | Tệp bị sửa ngoài ứng dụng | Có xử lý xung đột trước khi ghi đè |
| NT10 | Cài mới trên máy sạch | Mở được ứng dụng và xác định rõ backend cần thiết |

Khi phát hiện một kịch bản không đạt, người kiểm thử lưu lại bộ dữ liệu tái hiện (đã xóa sạch thông tin cá nhân) rồi bổ sung ca kiểm thử hồi quy ở đúng tầng phát sinh lỗi trước khi sửa mã. Sửa xong, chạy lại toàn bộ kịch bản liên quan cùng các bước kiểm tra bắt buộc của bản phát hành để xác nhận không gây lỗi dây chuyền.
