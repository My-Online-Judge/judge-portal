# Kế hoạch chuyển giao diện My OJ sang Sakuga VFX

Chuyển toàn bộ giao diện contestant và admin trong `judge-portal` sang ngôn ngữ thị giác Sakuga VFX: nền giấy, nét viền tím, sắc lavender, điểm nhấn hồng và phản hồi thao tác bằng chuyển động lò xo cùng hiệu ứng vẽ. Phạm vi bao gồm bố cục, thành phần dùng chung, biểu mẫu, bảng dữ liệu, thông báo và màn hình giải bài. Giữ đầy đủ các chức năng hiện có, hai chế độ sáng tối và khả năng sử dụng bằng bàn phím.

Đây là kế hoạch triển khai. Các thay đổi ứng dụng dưới đây chưa được thực hiện.

## 1. Hiện trạng và phạm vi

Frontend sử dụng Vue 3, TypeScript, Vite, Tailwind v4, shadcn-vue và Reka UI. Trong `src` hiện có 166 file Vue, gồm 20 file trong `pages`; `components/ui` có 20 nhóm thành phần. Router tải trang theo nhu cầu, tách admin và Monaco thành các chunk riêng.

| Khu vực | Phạm vi chuyển đổi |
| --- | --- |
| Khung giao diện | `App.vue`, header, menu tài khoản, theme menu, mobile navigation, footer, `AdminLayout.vue` |
| Problems | `ProblemListPage.vue`, tìm kiếm, lọc tag, bảng bài, phân trang |
| Solve workspace | `ProblemDetailPage.vue`, statement, editor toolbar, các pane, tabs, Run, Submit, lịch sử submission, chi tiết testcase, verdict console |
| Contests | `ContestListPage.vue`, `ContestDetailPage.vue`, đăng ký tham gia, countdown, bảng xếp hạng, chế độ giải bài trong contest |
| Tài khoản | `LoginModal.vue`, `UserProfilePage.vue`, `ChangePasswordPage.vue`, `ForbiddenPage.vue` |
| Admin đăng nhập và tổng quan | `AdminLoginPage.vue`, `AdminDashboardPage.vue` |
| Admin nội dung | `AdminProblemsPage.vue`, `problem/ProblemCreatePage.vue`, `problem/ProblemDetailPage.vue`, `AdminContestsPage.vue`, rich text editor, testcase manager, import ZIP, problem picker |
| Admin vận hành | `AdminSubmissionsPage.vue`, `AdminJudgeServersPage.vue` |
| Admin quyền truy cập | `AdminUsersPage.vue`, `AdminRolesPage.vue`, `AdminPermissionsPage.vue`, `AdminSecurityPage.vue` |
| Trạng thái và thông báo | Loading, empty, error, retry, validation, xác nhận xóa, thay đổi chưa lưu, toast, countdown và Undo |

Backend, API, luồng xác thực, permission guard, cooldown và giao thức stream submission tiếp tục cung cấp hành vi hiện tại. Dữ liệu và nội dung giao diện vẫn dùng các thuật ngữ của My OJ; interface copy giữ tiếng Anh.

## 2. Hướng thiết kế đích

Áp dụng diện mạo Sakuga cho cả public portal và admin. Dùng nền giấy, bề mặt ít chiều sâu, nét viền rõ và một bảng màu thống nhất. Admin dùng mật độ dữ liệu phù hợp với bảng và biểu mẫu; màn hình giải bài ưu tiên đọc đề, viết code và theo dõi verdict.

Đề xuất thay bảng màu Cobalt hiện tại bằng bảng màu Sakuga, gồm nền giấy, ink tím, lavender và accent hồng. Giữ các token mang ý nghĩa success, warning, destructive và từng verdict để kết quả chấm vẫn dễ phân biệt. Định nghĩa đầy đủ màu tương ứng cho dark mode.

Giữ các font đã được self-host và hỗ trợ tiếng Việt. Font trong Shadow DOM của Sakuga cần được kiểm tra riêng vì CSS của ứng dụng không tự đi vào bên trong component.

Chuyển động xảy ra khi người dùng thao tác hoặc trạng thái thay đổi. Primary action có phản hồi rõ; thao tác phụ dùng phản hồi nhẹ hơn. Hiệu ứng không che nhãn, code, đề bài hoặc thông tin lỗi. Hoàn tất thao tác chỉ được biểu diễn sau khi nhận kết quả thành công; hiệu ứng nhấn nút không mang nghĩa server đã xử lý xong.

Trên màn hình giải bài, dành hiệu ứng nổi bật nhất cho kết quả submission. Một lần Accepted có thể có một phản hồi Sakuga rõ ràng; stream từng testcase cần giới hạn hiệu ứng để một submission nhiều test không tạo hàng trăm burst. Lỗi và thao tác xóa cần phản hồi phù hợp với ý nghĩa của chúng.

Trước khi đổi token và motion, cập nhật các quy tắc thiết kế tương ứng trong `DESIGN.md`, phần Brand Commitments của `PRODUCT.md` và `docs/admin-design-brief.md`. Yêu cầu chuyển toàn bộ UI sang Sakuga thay thế các ràng buộc thị giác Cobalt và chuyển động tối giản đang có; các cam kết về chức năng và khả năng tiếp cận vẫn áp dụng.

## 3. Skill và tài nguyên ứng dụng

Skill cung cấp hướng dẫn cho coding agent. Cài skill không tự thêm các component Sakuga vào ứng dụng hoặc thay đổi giao diện.

Lệnh đã thử tại thư mục workspace là:

```sh
npx --yes skills add finktheartist/sakuga-vfx --agent codex --yes
```

Lệnh chưa cài được skill vì môi trường terminal báo `ENOTFOUND registry.npmjs.org`; truy cập trực tiếp GitHub từ terminal cũng không phân giải được hostname. Trước khi bắt đầu triển khai, cần chạy lại lệnh ở môi trường có mạng và kiểm tra đủ `SKILL.md`, `core.js`, `starter.html`, `look.mjs` trong skill được cài. Skill dự án được đặt dưới `.agents/skills/sakuga-vfx`; dùng thêm `--agent claude-code` nếu muốn cài cho Claude Code đang có trong workspace.

Đối với ứng dụng, lấy các file component từ [repository Sakuga VFX](https://github.com/finktheartist/sakuga-vfx). Lưu bản cố định theo commit vào `public/sakuga-vfx/`, kèm nguồn, revision và MIT license. Dùng script cùng origin để portal tiếp tục hoạt động trên LAN không có internet. Giữ nguyên file vendor và cách nạp classic script mà upstream yêu cầu; chỉ tải những component cần cho trang hiện tại.

## 4. Cách tích hợp Vue và Sakuga

Sakuga phát hành các Web Components có Shadow DOM. Tạo một lớp tích hợp Vue để quản lý tải script, ánh xạ props và events, theme, trạng thái bất đồng bộ và các yêu cầu tiếp cận. Các trang tiếp tục sử dụng API Vue của ứng dụng để tránh lặp logic tích hợp ở từng màn hình.

Các vị trí dự kiến:

| Vị trí | Trách nhiệm |
| --- | --- |
| `public/sakuga-vfx/` | Các file upstream, thông tin revision và license |
| `src/lib/sakugaLoader.ts` | Nạp classic script một lần, chờ custom element được đăng ký, xử lý lỗi tải và các request đồng thời |
| `src/types/sakuga.d.ts` | Khai báo DOM properties, methods và CustomEvent cần dùng |
| `src/components/sakuga/` | Vue adapters cho các component upstream phù hợp với ứng dụng |
| `src/composables/useSakugaMotion.ts` | Tích hợp hiệu ứng cho các control cần giữ DOM và hành vi hiện tại |
| `src/assets/main.css` | Token ứng dụng, `--sk-*`, light và dark theme |
| `vite.config.ts` | Nhận diện riêng các tag `sakuga-*` bằng `compilerOptions.isCustomElement` |

Theo [hướng dẫn Vue về Web Components](https://vuejs.org/guide/extras/web-components.html), nhận diện custom element phải cấu hình ở bước compile khi dùng Vite. Adapter phải kiểm tra DOM properties và sự kiện thực tế của từng component; không giả định `v-model` tự hiểu `checked`, `selected` hoặc `CustomEvent.detail` của upstream.

Giữ các điểm import `components/ui/*` khi có thể. Nâng cấp thành phần dùng chung sau khi adapter đã qua kiểm chứng. Những control dùng `asChild`, RouterLink, slot biểu tượng hoặc ref tới phần tử focus cần có đường tích hợp riêng vì cấu trúc Shadow DOM khác DOM hiện tại.

### Bản đồ thành phần

| Nhóm hiện có | Hướng chuyển đổi | Điều kiện cần giữ |
| --- | --- | --- |
| Button | Adapter `sakuga-button` cho trường hợp tương thích; dùng core cho control cần giữ DOM hiện tại | Variant, size, icon slot, loading, disabled, `type=submit`, keyboard, RouterLink và `asChild`; chỉ gọi `done()` sau thành công |
| Input | Adapter `sakuga-input` ở các field đáp ứng hợp đồng hiện tại | `v-model`, label, lỗi validation, autocomplete, password, IME tiếng Việt và các kiểu input đang dùng |
| Checkbox | Adapter cho boolean đơn; giữ control hỗ trợ chọn một phần ở bảng và permission tree, áp dụng hình thức Sakuga | Upstream chưa có indeterminate; giữ select all và mixed state |
| Switch | Adapter `sakuga-toggle` | Controlled state, disabled, focus, đồng bộ khi cập nhật từ server |
| Tabs | Dùng `sakuga-tabs` khi đáp ứng được liên kết và điều hướng panel; giữ Reka tại nơi cần hành vi chưa được đáp ứng | Upstream chỉ vẽ tab, chưa quản lý panel hay `aria-controls`; giữ `forceMount`, state editor và xử lý tràn trên mobile |
| Progress | Adapter `sakuga-progress` cho tiến độ thực | Phân biệt unknown và determinate; không biến thời gian chờ thành phần trăm giả |
| Tooltip | Kiểm chứng `sakuga-tooltip` tại trigger tương thích; dùng hình thức Sakuga trên Reka ở trường hợp còn lại | Focus, hover, delay, vị trí, đọc bằng screen reader và trigger lồng nhau |
| Toast | Giữ `useToast` và cơ chế hàng đợi, thay giao diện cùng motion của `Toaster.vue` | Upstream toast chỉ có một thông báo, một kiểu và một dòng; ứng dụng cần stack, loại lỗi, countdown, Undo, pause, action và thông báo verdict |
| Select, dropdown menu | Giữ Reka, đổi surface và phản hồi thao tác theo Sakuga | Keyboard, typeahead, menu radio, positioning và focus return |
| Dialog, alert dialog | Giữ Reka, đổi hình thức cùng controls bên trong | Focus trap, Escape, focus return, nội dung dài, xác nhận nguy hiểm |
| Table, pagination | Đổi toàn bộ hình thức theo hệ Sakuga | Mật độ, sắp xếp, chọn hàng, quyền thao tác, mobile overflow và phân trang |
| Card, badge, avatar, label, textarea, resizable | Xây dựng hình thức Sakuga trên các thành phần hiện có | Layout, nhãn, verdict semantics, vùng kéo và khả năng đọc nội dung dài |
| Radio, slider, rating upstream | Chỉ thêm khi một chức năng hiện tại cần | Không thêm chức năng mới chỉ để dùng đủ bộ component |

Các giới hạn về [checkbox](https://github.com/finktheartist/sakuga-vfx/tree/main/checkbox), [tabs](https://github.com/finktheartist/sakuga-vfx/tree/main/tabs) và [toast](https://github.com/finktheartist/sakuga-vfx/tree/main/toast) quyết định cách tích hợp ở trên. Toàn bộ thành phần đều nhận thiết kế Sakuga; chọn implementation theo hợp đồng hành vi của từng control.

## 5. Các giai đoạn triển khai

### Giai đoạn 1 Kiểm chứng tích hợp trên một màn hình mẫu

Hoàn tất cài skill và lấy tài nguyên upstream đầy đủ. Ghi baseline screenshot ở light và dark cho problem list, solve workspace, contest detail và một trang admin nhiều dữ liệu. Đo lượng script ban đầu trước thay đổi.

Dựng màn hình mẫu dành cho phát triển gồm primary và secondary button, input, checkbox, indeterminate checkbox, toggle, tabs, dialog, dropdown và toast có Undo. Màn hình này sử dụng dữ liệu cục bộ và không trở thành mục điều hướng của sản phẩm.

Kiểm tra các trường hợp đặc thù: `asChild`, RouterLink, icon slot, form submit đúng một lần, dữ liệu tải sau khi mount, thay đổi props từ code, unmount rồi mount lại, `forceMount`, focus, IME và reduced motion. Kiểm tra canvas không chặn pointer, hiệu ứng trong dialog không nằm sai lớp, không bị clipping ngoài ý muốn và không lệch khi scroll.

**Điều kiện hoàn thành:** chọn được implementation cho từng hàng trong bản đồ thành phần; có bằng chứng từ trình duyệt cho các hợp đồng tương tác. Component chưa đáp ứng hợp đồng sử dụng Reka hoặc native control với tích hợp Sakuga phù hợp.

### Giai đoạn 2 Token và thành phần nền tảng

Cập nhật tài liệu thiết kế, palette sáng tối và ánh xạ `--sk-*`. Xác minh riêng màu hiệu ứng trên canvas; việc đổi CSS token chưa đủ để kết luận hiệu ứng đã đổi màu. Thay theme khi component còn đang mount phải cập nhật được cả surface và hiệu ứng.

Triển khai loader, typings, adapters và các thành phần dùng chung theo kết quả giai đoạn 1. Hoàn thiện button variants, validation, trạng thái loading, disabled và focus. Đưa toàn bộ surface của dialog, dropdown, table, card, badge và form về hệ thiết kế đích.

**Điều kiện hoàn thành:** màn hình mẫu thể hiện đầy đủ light, dark, keyboard và reduced motion; các adapter giữ được props, events và form behavior đã thống nhất.

### Giai đoạn 3 Khung giao diện và các trang đọc dữ liệu

Chuyển header, mobile navigation, footer và shell admin. Áp dụng bộ UI cho problem list, contest list, contest detail, profile, đổi mật khẩu và Forbidden. Chuyển login dialog và admin login cùng các trạng thái xác thực liên quan.

Hoàn thiện search, filter, pagination, empty, loading và error trong cùng mỗi lát cắt trang. Các đường dẫn, query, permission và cơ chế đăng nhập tiếp tục hoạt động theo hợp đồng hiện tại.

**Điều kiện hoàn thành:** các trang trên dùng bộ UI mới đồng nhất; thao tác bàn phím và mobile navigation hoàn chỉnh; có thể đăng nhập, lọc dữ liệu, chuyển trang và đổi theme.

### Giai đoạn 4 Solve workspace và kết quả chấm

Chuyển workspace header, metadata, thanh công cụ editor, Run, Submit, tabs, các pane resizable và sticky action bar trên mobile. Áp dụng hình thức mới cho statement, sample I/O, testcase, lịch sử submission và các dialog chi tiết.

Giữ Monaco, KaTeX và state editor khi đổi tab hoặc kích thước màn hình. Tích hợp motion cho queue, judging progress, verdict tiles và final verdict theo stream thực. Giới hạn số hiệu ứng đồng thời và tránh lặp phản hồi final khi stream kết nối lại.

Chỉ phát phản hồi thành công của nút Submit khi API đã nhận submission; kết quả Accepted là sự kiện riêng khi judge trả kết quả. Kiểm chứng cooldown, lỗi compile, lỗi mạng, contest hết giờ, thao tác lặp nhanh và phím tắt Ctrl hoặc Cmd cùng Enter.

**Điều kiện hoàn thành:** luồng viết code, Run, Submit, theo dõi testcase và mở verdict hoạt động trọn vẹn ở chế độ practice lẫn contest; nội dung editor không mất khi điều hướng nội bộ workspace.

### Giai đoạn 5 Toàn bộ admin

Chuyển từng nhóm trang cùng các dialog và trạng thái của nhóm đó theo thứ tự: problems và testcase, contests và participants, submissions và judge servers, users và quyền truy cập, cuối cùng dashboard để dùng đúng các thành phần đã thống nhất.

Bao gồm rich text editor toolbar, tạo và sửa bài, tag input, chọn file, import ZIP, progress, bulk selection, hàng có trạng thái và hành động theo permission. Áp dụng mức motion nhẹ cho thao tác lặp lại trong bảng; giữ phản hồi rõ cho lưu, import và tác vụ hoàn tất.

**Điều kiện hoàn thành:** mọi trang admin trong phạm vi đã chuyển thiết kế, kể cả dialog phụ và trạng thái lỗi; các thao tác create, edit, delete, Undo và các hành động cần permission giữ nguyên kết quả nghiệp vụ.

### Giai đoạn 6 Hoàn thiện và bỏ phần thiết kế cũ

Rà soát tất cả route cùng overlay, mobile navigation và trạng thái ít gặp để tìm bề mặt còn dùng hệ cũ. Dọn adapter tạm, token và CSS không dùng sau khi tìm đầy đủ nơi tham chiếu. Cập nhật design guard và token tests theo thiết kế mới, đồng thời giữ các kiểm tra chống màu rải rác, CDN, lỗi theme và chuyển động không phù hợp.

**Điều kiện hoàn thành:** toàn bộ checklist nghiệm thu dưới đây đạt; bộ UI mới trở thành mặc định ở mọi route. Các thay đổi được chia thành commit hoặc PR theo giai đoạn để có thể quay lại mốc đã kiểm chứng nếu phát hiện regression.

## 6. Kiểm thử và nghiệm thu

Ưu tiên các test hành vi hiện có. Thêm kiểm tra tại những ranh giới tích hợp mới: DOM properties và CustomEvent, script loading đồng thời hoặc thất bại, form submit, indeterminate, focus xuyên Shadow DOM, panel lifecycle và Undo. Vitest với DOM mô phỏng không thay thế kiểm tra browser cho canvas, `ElementInternals` và tương tác bàn phím thực.

| Hạng mục | Điều kiện nghiệm thu |
| --- | --- |
| Phạm vi | Mọi trang và nhóm thành phần ở mục 1 cùng dialog phụ có diện mạo Sakuga; loading, empty, error và success đều được kiểm tra |
| Chức năng | Đăng nhập hai luồng, permissions, CRUD admin, contest enrollment, submit, cooldown, stream, testcase và Undo hoạt động như trước |
| Bàn phím và tiếp cận | Focus nhìn thấy được, label đúng, tab order, dialog focus trap và focus return, menu và tab navigation; không dùng màu hoặc hiệu ứng làm tín hiệu duy nhất |
| Kích thước | Kiểm tra ở 390px, 768px và desktop; body không tràn ngang, bảng cuộn trong vùng của nó, sticky controls không che nội dung |
| Theme | Light và dark đồng nhất ở DOM, Shadow DOM, canvas, Monaco và overlays; đổi theme khi trang đang mở hoạt động |
| Reduced motion | State, feedback và chức năng đầy đủ khi giảm chuyển động; kiểm chứng cả lò xo trên control lẫn các hiệu ứng canvas |
| Hiệu ứng | Dùng `look.mjs` xem các mốc nhấn, hit, follow-through và settle; kiểm tra riêng ở tốc độ thực bằng pointer, touch và keyboard |
| Lớp hiển thị | Canvas không nhận pointer, không che focus hoặc chữ; burst, tooltip, toast và dialog xuất hiện đúng lớp khi scroll và resize |
| Browser | Kiểm tra Chromium, Firefox và Safari theo môi trường có sẵn; ghi rõ browser nào chưa kiểm tra, nhất là form-associated custom elements |
| Tài nguyên | Chạy được trên LAN không có CDN; script vendor được cố định revision; admin, Monaco và KaTeX tiếp tục tải theo nhu cầu |
| Hiệu năng | Theo dõi CPU khi idle và khi stream nhiều testcase; không nhân đôi canvas hoặc animation loop khi đổi route; đo cả classic script ngoài Vite manifest |

Các lệnh kiểm tra từ `judge-portal` khi triển khai:

```sh
npm run type-check
npm test
npx eslint .
npm run build-only
npm run size:check
```

`size:check` hiện giới hạn script ban đầu của `/problems` ở 409600 byte gzip, tương đương 400 KiB. Classic script đặt trong `public` có thể nằm ngoài closure của Vite manifest mà script này đang đo; cần bổ sung đo các script Sakuga thực sự tải ở lần mở trang đầu. Không chấp nhận kết quả kiểm tra kích thước nếu nó bỏ qua phần tài nguyên mới này.

Theo [tài liệu upstream](https://github.com/finktheartist/sakuga-vfx), mỗi file component mang bản core riêng và toggle chứa dữ liệu frame lớn hơn các control khác. Chỉ tải component cần dùng, cache theo revision và đánh giá network payload thực tế trước khi chọn nạp toàn cục.

## 7. Thứ tự thay đổi đề xuất

| Đợt | Nội dung có thể review | Phụ thuộc |
| --- | --- | --- |
| 1 | Màn hình kiểm chứng, báo cáo hợp đồng component và baseline | Skill và vendor resources đầy đủ |
| 2 | Tài liệu thiết kế, tokens, loader, typings, adapters và UI nền tảng | Đợt 1 |
| 3 | Header, navigation, account, auth và shell admin | Đợt 2 |
| 4 | Problem list, contests, profile và các trang public còn lại | Đợt 3 |
| 5 | Solve workspace, Run, Submit và verdict stream | Đợt 4 |
| 6 | Admin problems, testcase, import và contest management | Đợt 5 |
| 7 | Admin submissions, infrastructure, users, roles, permissions, security và dashboard | Đợt 6 |
| 8 | Rà soát toàn bộ trạng thái, browser, accessibility, payload và dọn hệ cũ | Đợt 7 |

Giai đoạn kiểm chứng quyết định độ lớn của lớp tích hợp và công sức ở các đợt tiếp theo. Hoàn thành từng đợt cùng kiểm tra liên quan trước khi mở rộng, để sai khác về hành vi được phát hiện tại thành phần dùng chung thay vì lan ra mọi trang.
