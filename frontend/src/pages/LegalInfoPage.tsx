import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type LegalInfoPageProps = { kind: "terms" | "privacy" };

const LegalInfoPage = ({ kind }: LegalInfoPageProps) => {
  const isTerms = kind === "terms";
  return (
    <main className="min-h-svh bg-background px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <Button asChild variant="outline"><Link to="/signup">Quay lại đăng ký</Link></Button>
        <Card>
          <CardHeader className="gap-2 border-b border-border/70 px-6 py-6 sm:px-8">
            <CardTitle className="text-2xl font-semibold tracking-tight sm:text-3xl">{isTerms ? "Điều khoản dịch vụ" : "Chính sách bảo mật"}</CardTitle>
            <CardDescription className="max-w-[68ch] leading-6">Thông tin áp dụng cho phiên bản Fabae phục vụ đồ án và chạy thử.</CardDescription>
          </CardHeader>
          <CardContent className="max-w-[72ch] space-y-7 px-6 py-7 text-sm leading-7 text-muted-foreground sm:px-8">
            {isTerms ? (
              <>
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">Sử dụng tài khoản</h2>
                  <p>Cung cấp thông tin phù hợp, giữ kín mật khẩu và chịu trách nhiệm với hoạt động thực hiện bằng tài khoản của bạn. Không dùng Fabae để quấy rối, gửi nội dung trái pháp luật hoặc xâm phạm quyền của người khác.</p>
                </section>
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">Nội dung và ảnh</h2>
                  <p>Chỉ gửi hoặc đăng nội dung bạn có quyền chia sẻ. Ảnh trong Story có thể hết hạn theo ứng dụng, nhưng người nhận vẫn có thể chụp màn hình hoặc lưu lại.</p>
                </section>
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">Bản chạy thử</h2>
                  <p>Đây là ứng dụng đồ án, chưa phải dịch vụ thương mại và không cam kết hoạt động liên tục. Tài khoản có thể bị khóa khi quản trị viên xử lý báo cáo. Xóa tài khoản là thao tác không thể hoàn tác và xóa dữ liệu theo mô tả trong ứng dụng.</p>
                </section>
              </>
            ) : (
              <>
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">Dữ liệu được xử lý</h2>
                  <p>Fabae lưu tên hiển thị, username, email, mật khẩu đã băm, hồ sơ, danh sách bạn bè, tin nhắn, ảnh, Story, thông báo và phiên đăng nhập để cung cấp chức năng ứng dụng.</p>
                </section>
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">Cách sử dụng dữ liệu</h2>
                  <p>Dữ liệu được dùng để xác thực tài khoản, chuyển tin nhắn, kiểm soát quyền xem nội dung, gửi thông báo và xử lý báo cáo. Quản trị viên có thể xem ngữ cảnh cần thiết của báo cáo để kiểm duyệt.</p>
                </section>
                <section className="space-y-3">
                  <h2 className="text-base font-semibold text-foreground">Lưu trữ và quyền kiểm soát</h2>
                  <p>Bản phát triển lưu dữ liệu trên cơ sở dữ liệu và dịch vụ lưu ảnh đã cấu hình cho môi trường chạy. Bạn có thể chỉnh quyền riêng tư, quản lý phiên hoặc xóa tài khoản trong phần Bảo mật. Fabae không mã hóa đầu cuối; không gửi thông tin nhạy cảm trong bản chạy thử.</p>
                </section>
              </>
            )}
            <p className="border-t pt-4 text-xs">Tài liệu này mô tả cách vận hành của bản đồ án hiện tại; đây không phải tư vấn pháp lý.</p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
};

export default LegalInfoPage;
