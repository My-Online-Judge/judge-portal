# Phương án thiết kế UI và UX My OJ theo Sakuga

Trạng thái: đề xuất chờ người dùng xem xét. Chỉ tạo tài liệu và preview độc lập trong `docs/design-review/`; chưa chỉnh sửa source, theme, dependencies hoặc cấu hình của ứng dụng. Phương án này bổ sung thiết kế tổng thể cho kế hoạch migration trước đó.

## Kết quả khảo sát

Đã rà cấu trúc frontend, router và template của cả 20 file page/layout; kiểm tra hệ token, các nhóm UI, khung client/admin và các thành phần nghiệp vụ. Đây là khảo sát mã nguồn, chưa phải kiểm thử mọi route với dữ liệu backend trong trình duyệt.

Frontend dùng Vue 3, Vite, Tailwind v4, shadcn-vue và Reka UI; có 20 nhóm UI, 91 file Vue primitive. Sakuga skill đã được cài đầy đủ tại `.agents/skills/sakuga-vfx/` gồm `SKILL.md`, `core.js`, `starter.html`, `look.mjs`. Trong checkout được khảo sát, tìm kiếm `sakuga`, `Sakuga`, `--sk-` chưa thấy tham chiếu trong `judge-portal/src`, `public` hoặc `vite.config.ts`. `Button.vue` hiện render Reka Primitive. Vì vậy cần phân biệt skill cho agent với runtime UI đã được nạp trong ứng dụng; chưa có bằng chứng runtime tích hợp trong checkout này.

| Khu vực | Bằng chứng hiện tại | Vấn đề thiết kế | Hướng xử lý |
| --- | --- | --- | --- |
| Nền và surface | `src/assets/main.css`: background và card cùng `oklch(98.6% 0.005 250)`; dark cùng `oklch(17% 0.012 262)` | Canvas và panel thiếu phân cấp nền; đổi button không thay được cảm nhận toàn trang | Tách canvas, sheet, recessed và floating surface bằng token |
| Bảng màu | Primary, link, ring, chart và sidebar vẫn dùng Cobalt | Chưa có palette chung theo Sakuga; màu mới trên control có thể tách khỏi shell | Một nguồn token semantic, ánh xạ tới `--sk-*` |
| Client shell | `App.vue`: khung 84rem, header/footer cùng nền; problem list có rail 264px | Nhiều khu vực phụ thuộc khoảng trắng và hairline, chưa có cấu trúc surface Sakuga | Giữ thông tin và rail, thêm panel cho bảng/filter; nền canvas thống nhất |
| Admin shell | `AdminLayout.vue`: sidebar, topbar, drawer và content | Nền cùng hệ cũ; các trang tự tạo khối card | Sidebar recessed, topbar sheet, content canvas; quy tắc panel dùng chung |
| Radius | Token radius 8px; admin dùng `rounded-xl`; solve có 7px, 10px; toast có radius riêng | Thiếu thang hình học thống nhất | Control 6px, panel 10px, overlay 12px; loại override khi triển khai |
| Spacing | Admin dùng gap 18px, form padding 18/20/26px; client gap 24/32/40px | Cùng loại nội dung nhưng nhịp khoảng cách khác nhau | Scale 4/8/12/16/24/32/40/48px và hai mức density |
| Typography | Familjen Grotesk, IBM Plex Sans, JetBrains Mono đã self-host; admin có cỡ chữ tùy ý | Font có nền tảng tốt nhưng kích thước và phân cấp cần thống nhất | Giữ font; display 28/32px, section 18/20px, body 14/16px, metadata 12px |
| Border và shadow | Hairline, rule-2, field edge; overlay shadow mềm; panel và toast có cách xử lý riêng | Không cùng nét viền và độ nổi với Sakuga | Viền 1px có độ tương phản rõ; bóng lệch cứng chỉ cho action và overlay |
| Motion | Skeleton gradient sweep, admin entrance, tile reveal/pulse | Quy tắc hiệu ứng chưa đồng nhất với Sakuga | Phản hồi theo thao tác và trạng thái; không chuyển động trang hoặc nền khi idle |
| Kiến trúc | Shared UI, Pinia, services, route guard, Monaco, KaTeX, toast engine | Thay primitive có thể phá `asChild`, ref, focus, form và state | Tái dùng lớp hiện tại; adapter tại ranh giới runtime |

## Design system đề xuất

Hướng thiết kế: nền giấy sáng có sắc lavender, bề mặt nội dung rõ ràng, ink tím đậm, nét viền gọn và hồng dành cho điểm nhấn. Client thoáng để đọc và giải bài; admin đậm đặc hơn, sidebar recessed. Cả hai dùng cùng palette, typography, hình học và quy tắc tương tác. Không dùng gradient, blur hoặc hoa văn phủ vùng đọc đề/code. Không thêm dashboard số liệu không tồn tại.

### Palette và phân lớp bề mặt

Các giá trị dưới đây là palette đề xuất cho review, chưa phải màu đã được kiểm chứng đạt WCAG trên mọi cặp foreground/background.

| Token semantic | Light | Dark | Công dụng |
| --- | --- | --- | --- |
| canvas | `#F5F2FC` | `#171423` | Nền toàn trang và khoảng trống giữa các khu vực |
| surface | `#FFFDFF` | `#242033` | Bảng, statement, editor container, form, topbar |
| recessed | `#EEE8FA` | `#302942` | Sidebar, filter toolbar, sample I/O, table head |
| foreground | `#292044` | `#EEE8FA` | Nội dung chính |
| muted foreground | `#655A7A` | `#BCB0D1` | Mô tả, metadata, nhãn phụ |
| border | `#C5B7DE` | `#66557D` | Phân chia cấu trúc |
| primary | `#554078` | `#D7BAFA` | Primary action, active control, link |
| primary foreground | `#FFFFFF` | `#261637` | Nhãn trên primary |
| accent ink | `#A8316D` | `#FF9BC9` | Focus và điểm nhấn hồng cần đọc được |
| accent surface | `#FCE7F2` | `#48243C` | Vùng thông báo nhẹ và tag đang chọn |
| success ink | `#236343` | `#92D7AC` | Trạng thái thành công |
| destructive ink | `#AA3040` | `#FFACB7` | Lỗi, hành động nguy hiểm |

Surface nổi dùng cùng họ màu với surface nhưng phân lớp bằng border và bóng lệch 4px, không tạo thêm palette riêng. Ánh xạ semantic token hiện có sang palette mới rồi ánh xạ `--sk-*` theo danh sách biến thực sự của phiên bản Sakuga được chọn. Verdict giữ đầy đủ các mã màu semantic, kèm text/icon; không dùng màu verdict để trang trí.

### Quy tắc layout và component

- Client: max-width 84rem; gutter desktop 32–40px, tablet 24px, mobile 16px. Header cùng surface; điều hướng active bằng underline hồng. Problem list giữ bảng chính và rail topic/contest. Solve giữ hai pane và thanh hành động.
- Admin: sidebar 232px; rail 56px; drawer dưới 1024px. Topbar dùng surface, sidebar dùng recessed. Primary action nằm cùng page header; bảng và form dùng panel thống nhất. Sidebar và row actions tiếp tục hiển thị theo permission.
- Mọi trang: một h1; intro cách vùng làm việc 24px; panel padding 24px client, 16–20px admin; section gap 24px. Không lồng nhiều card chỉ để tạo trang trí.
- Controls: chiều cao mặc định 40px; compact 32/36px với vùng chạm hiệu dụng 44px. Radius control 6px, panel 10px, overlay 12px; pill chỉ cho nhãn trạng thái hoặc tag hợp lý.
- Shadow: panel ở trạng thái nghỉ không có shadow; primary action có offset 2–3px, overlay offset 4px. Focus ring 2–3px và offset 2px phải nhìn thấy trên cả hai theme.
- Forms: label luôn hiển thị; required và error có text; hint gắn bằng aria-describedby. Không thay validation, kiểu dữ liệu hay cách submit.
- Tables: header recessed, row hover nhẹ, số căn phải với tabular figures; title/slug rõ phân cấp. Mobile client chuyển problem thành danh sách; admin giữ cuộn ngang trong table container, không tràn body.
- Dialog/dropdown: tái dùng Reka để giữ focus trap, Escape, return focus, keyboard navigation và positioning. Cùng border, radius, surface và token.
- Motion: anticipation → hit → settle trên thao tác chính; hành động phụ phản hồi nhỏ. Chỉ báo thành công sau response; submission được nhận và Accepted là hai trạng thái khác nhau. Không phát một burst cho mỗi testcase; honor reduced motion.
- Responsive: desktop từ 1280px, tablet 768–1279px, mobile dưới 768px. Sidebar có breakpoint riêng 1024px; solve chuyển sang các panel/tabs mobile, giữ editor state và action bar tránh safe-area.

## Preview để review

[Preview thiết kế](sakuga-redesign.html) có năm chế độ xem: Client Problems, Client Solve workspace, Admin Problems, Admin Create problem và Design tokens & states. Có thể đổi light/dark và khung mobile 390px. Search, difficulty, topic selection, chuyển màn hình, submit giả lập, action menu, dialog xác nhận và form có tương tác cục bộ. Những nút điều hướng ngoài phạm vi preview báo thông tin mô phỏng, không gọi API.

Cấu trúc lấy từ các trang thực tế: Problems có search, difficulty, tags, acceptance, submissions và upcoming contests; Solve có statement, samples, language, code, Run/Submit và verdict tiles; Admin Problems có title/slug, tags, status và row actions; Create problem có basics, limits, statement và testcase.

Hai tên bài `Tổng hai số` và `A + B` xuất hiện trong test fixture của repository. Nội dung đề, limits, sample và kết quả chấm trong preview là dữ liệu minh họa, không được đọc từ database. Dấu gạch ở thống kê tránh tạo số liệu sử dụng giả. Form preview chỉ thể hiện các phần tiêu biểu; khi triển khai phải giữ toàn bộ field thực tế gồm subject, input/output description, hint, tags, checker và các luồng import hiện có.

Preview mô phỏng hình thức và trạng thái bằng native controls; chưa mount component Sakuga hoặc Monaco thực, chưa mô phỏng chính xác từng frame hiệu ứng upstream. Bước kiểm chứng runtime sau phê duyệt sẽ dùng component và `look.mjs` thực. Vì vậy preview phục vụ quyết định background, layout, surface và phân cấp, không phải bằng chứng runtime đã tương thích.

## Tái sử dụng library

Giữ API import từ `components/ui/*`, tận dụng Tailwind semantic tokens và Reka. Sakuga đảm nhiệm motion và các Web Component tương thích; adapter tập trung quản lý props/events/theme. Không thêm framework hoặc animation library.

| Thành phần | Cách triển khai dự kiến | Rủi ro cần kiểm chứng |
| --- | --- | --- |
| Button/input/toggle/progress | Dùng Sakuga qua adapter khi đủ hợp đồng; CSS variables và part để restyle | `asChild`, RouterLink, icon slots, native submit, focus ref, v-model, IME |
| Checkbox | Boolean dùng adapter; mixed state tiếp tục dùng primitive hỗ trợ indeterminate với cùng hình thức | Select-all và permission tree không được mất trạng thái một phần |
| Tabs | Dùng Sakuga nếu đáp ứng được tab/panel contract, hoặc giữ Reka cùng hình thức và core effects | aria-controls, overflow, forceMount và state editor |
| Dialog/select/dropdown/tooltip | Tái dùng Reka, styling thống nhất; Sakuga chỉ ở nơi tương thích | Teleport, z-index canvas, keyboard và Shadow DOM |
| Toast | Giữ `useToast`, redesign `Toaster.vue` | Stack, action, pause, countdown, Undo và retry phải giữ nguyên |
| Table/card/badge/label/textarea/avatar/resizable | Dùng primitive hiện có và token mới | Không tạo một bộ component thứ hai trùng chức năng |

Không sửa vendor effects chỉ để đổi màu. Dùng file upstream theo revision cố định và classic script cùng origin; không thêm CDN cho ứng dụng. Kiểm tra riêng palette canvas khi đổi theme. Tài liệu thiết kế hiện ghi Cobalt là cam kết; bản đề xuất này thay đổi cam kết đó chỉ sau khi người dùng duyệt phương án.

## Roadmap sáu giai đoạn

| Giai đoạn | File và component bị ảnh hưởng | Ưu tiên và đầu ra | Rủi ro và điều kiện hoàn thành |
| --- | --- | --- | --- |
| 1. Global theme và design tokens | `src/assets/main.css`, `DESIGN.md`, `PRODUCT.md`, `docs/admin-design-brief.md`, `src/assets/__tests__/tokens.spec.ts`, `src/__tests__/designGuard.spec.ts` | P0: thống nhất palette, surface, spacing, typography, border/radius/shadow; lập component specimen và baseline screenshot | Cobalt assertions cần đổi theo thiết kế được duyệt, không xóa guard; contrast AA cho text/focus trong cả hai theme |
| 2. Layout và background toàn hệ thống | `src/App.vue`, `components/layout/Header.vue`, `MobileNav.vue`, `ThemeMenu.vue`, `pages/admin/AdminLayout.vue`, `pages/admin/AdminLoginPage.vue` | P0: canvas chung, sheet/recessed, gutter, header, footer, sidebar/topbar/drawer | Sticky/overflow/z-index không che nội dung; theme pre-paint và permission navigation vẫn đúng |
| 3. Shared components | `components/ui/*`, `components/common/{PageHeader,ListStateShell,ConfirmDialog,PaginationFooter,RowActionsMenu,UnsavedChangesBar}.vue`, `components/ui/toast/Toaster.vue`; adapter/loader/typing mới nếu cần | P0: chốt hợp đồng controls trước khi mở rộng; tận dụng UI library hiện có; dùng specimen cho cả light/dark và đầy đủ state | DOM/Shadow DOM, events, v-model, native forms, asChild, indeterminate, toast Undo. Không tạo dependencies hoặc style engine mới |
| 4. Toàn bộ Client | `pages/user/problem/{ProblemListPage,ProblemDetailPage}.vue`, `components/problem/**`, `components/auth/LoginModal.vue`, `pages/user/contest/{ContestListPage,ContestDetailPage}.vue`, `components/contest/**`, `pages/user/profile/UserProfilePage.vue`, `pages/user/account/ChangePasswordPage.vue`, `pages/ForbiddenPage.vue` | P1: list → contest/account → solve workspace. Giữ rich content, KaTeX, Monaco và nhận verdict theo stream | Không mất draft/editor state, phím tắt, cooldown hoặc contest restrictions; không đổi Google sign-in flow |
| 5. Toàn bộ Admin | `pages/admin/AdminDashboardPage.vue`, `AdminProblemsPage.vue`, `problem/{ProblemCreatePage,ProblemDetailPage}.vue`, `AdminContestsPage.vue`, `AdminSubmissionsPage.vue`, `AdminJudgeServersPage.vue`, `AdminUsersPage.vue`, `AdminRolesPage.vue`, `AdminPermissionsPage.vue`, `AdminSecurityPage.vue`, `components/admin/**` | P1: problems/testcases/import → contests → submissions/infrastructure → access/security → dashboard; từng trang gồm overlay và mọi trạng thái | Permission, bulk selection, deferred delete/Undo, rejudge, ZIP, validation, rich-text không thay đổi; không thêm chart hoặc số liệu không có API |
| 6. Responsive và nhất quán | Tất cả vùng trên; tests theo tính năng, `scripts/check-initial-js.mjs`, snapshot/baseline hình ảnh | P0 xuyên suốt, nghiệm thu cuối ở 390/768/1024/1440px; rà loading/empty/error/retry/disabled/success | Body không tràn; focus và touch targets đầy đủ; classic scripts phải được tính vào payload; admin/Monaco/KaTeX giữ lazy load |

Thực hiện theo thứ tự 1 → 2 → 3 → 4 → 5 → 6; kiểm tra responsive và tương tác ngay trong từng giai đoạn, không dồn mọi lỗi về giai đoạn cuối. Mỗi giai đoạn là một commit/PR review được; giữ khả năng quay lại mốc trước bằng các thay đổi giới hạn theo scope, tránh hai theme engine song song dài hạn.

## Nghiệm thu khi được duyệt triển khai

- Không đổi services, store contract, API payload, business rules, permission guard hoặc route semantics để phục vụ styling.
- Kiểm chứng mọi route và overlay với trạng thái signed-in/signed-out, quyền được/không được, loading, empty, lỗi, success và dữ liệu dài tiếng Việt.
- Chạy type-check, Vitest hiện có, ESLint không auto-fix ngoài scope, build và size:check. Thêm test cho các ranh giới adapter có rủi ro; không thay behavior tests bằng snapshot trang trí.
- Kiểm tra thật bằng keyboard, pointer và touch; focus dialog/menu; Chrome, Firefox và Safari khi môi trường hỗ trợ; ghi rõ những browser chưa kiểm chứng.
- Đo contrast; kiểm tra reduced motion cho cả springs và canvas; dùng `look.mjs` đọc các frame hit/settle và xem riêng tốc độ thực.
- Đo lượng JS thực tải bao gồm file trong public; không nạp toggle hoặc toàn bộ Sakuga vào mọi route nếu không cần. Đảm bảo LAN không có internet vẫn dùng được.
- Dọn CSS/token cũ chỉ sau khi không còn reference; một nguồn màu và hình học dùng chung cho Client, Admin và adapter.

## Điểm cần duyệt trước triển khai

Duyệt palette lavender/pink thay Cobalt, độ phân cấp canvas/sheet/recessed, độ nổi viền và shadow, mật độ khác nhau giữa Client/Admin và mức độ motion tại màn hình giải bài. Các điểm này có thể đánh giá trong preview; nếu chấp thuận, bước đầu triển khai là global token cùng specimen kiểm chứng runtime, không thay hàng loạt trang ngay lập tức.

## Kiểm tra deliverable

Đã kiểm tra bằng jsdom: chuyển đủ năm màn hình, lọc search, submit giả lập, menu/dialog xác nhận, chọn mobile và theme. Đã render wrapper độc lập để mở preview. Chưa kiểm chứng trực quan trong browser: Playwright thiếu browser bundle; Chrome có sẵn không khởi chạy được trong môi trường sandbox. Vì vậy chưa xác nhận screenshot, layout tại từng breakpoint, contrast hoặc độ chính xác motion.
