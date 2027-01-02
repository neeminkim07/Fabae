"""Local OpenCV image processor used by the Fabae Express backend."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import os
import base64
import json
import re
import struct
from urllib.parse import parse_qs, urlparse

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont


MAX_UPLOAD_BYTES = 20 * 1024 * 1024
MAX_IMAGE_PIXELS = 25_000_000
MAX_GIF_FRAMES = 100
HOST = os.environ.get("IMAGE_PROCESSOR_HOST", "127.0.0.1")
PORT = int(os.environ.get("IMAGE_PROCESSOR_PORT", "8001"))


class ImageProcessorHandler(BaseHTTPRequestHandler):
    server_version = "FabaeImageProcessor/1.0"

    def do_GET(self):
        if urlparse(self.path).path == "/health":
            self._send_json(200, {"status": "ok", "processor": "opencv"})
            return
        self._send_json(404, {"message": "Không tìm thấy đường dẫn"})

    def do_POST(self):
        request_path = urlparse(self.path).path
        if request_path not in {"/process", "/validate"}:
            self._send_json(404, {"message": "Không tìm thấy đường dẫn"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(400, {"message": "Kích thước ảnh không hợp lệ"})
            return

        if content_length <= 0 or content_length > MAX_UPLOAD_BYTES:
            self._send_json(413, {"message": "Ảnh phải có dung lượng tối đa 20 MB"})
            return

        body = self.rfile.read(content_length)
        if request_path == "/validate":
            try:
                metadata = self._validate_uploaded_image(body, self.headers.get("Content-Type", ""))
            except ValueError as error:
                status = 413 if "vượt giới hạn" in str(error) else 422
                self._send_json(status, {"message": str(error)})
                return
            self._send_json(200, {"valid": True, **metadata})
            return

        dimensions = self._read_image_dimensions(body)
        if dimensions is None:
            self._send_json(422, {"message": "Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP để xử lý"})
            return
        if dimensions[0] * dimensions[1] > MAX_IMAGE_PIXELS:
            self._send_json(413, {"message": "Kích thước điểm ảnh vượt giới hạn"})
            return

        encoded = np.frombuffer(body, dtype=np.uint8)
        image = cv2.imdecode(encoded, cv2.IMREAD_COLOR)
        if image is None:
            self._send_json(422, {"message": "Không đọc được dữ liệu ảnh"})
            return

        height, width = image.shape[:2]
        if width * height > MAX_IMAGE_PIXELS:
            self._send_json(413, {"message": "Kích thước điểm ảnh vượt giới hạn"})
            return

        query = parse_qs(urlparse(self.path).query)
        operation = query.get("operation", [""])[0]
        try:
            result = self._apply_operation(
                image,
                operation,
                query,
                self.headers.get("X-Image-Strokes", "[]"),
                self.headers.get("X-Image-Text", ""),
                self.headers.get("X-Image-Emoji", ""),
            )
        except ValueError as error:
            self._send_json(400, {"message": str(error)})
            return

        output = self._encode_jpeg_with_limit(result)
        if output is None:
            self._send_json(500, {"message": "Không thể mã hóa ảnh kết quả"})
            return

        payload = output
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(payload)

    @staticmethod
    def _validate_uploaded_image(data, content_type):
        expected_formats = {
            "image/jpeg": "JPEG",
            "image/png": "PNG",
            "image/webp": "WEBP",
            "image/gif": "GIF",
        }
        expected_format = expected_formats.get(content_type.split(";", 1)[0].strip().lower())
        if not expected_format:
            raise ValueError("Định dạng ảnh không được hỗ trợ")

        try:
            with Image.open(BytesIO(data), formats=[expected_format]) as image:
                if image.format != expected_format:
                    raise ValueError("Định dạng ảnh không khớp với nội dung file")
                width, height = image.size
                if width <= 0 or height <= 0 or width * height > MAX_IMAGE_PIXELS:
                    raise ValueError("Kích thước điểm ảnh vượt giới hạn 25 triệu điểm ảnh")
                frame_count = getattr(image, "n_frames", 1)
                if expected_format == "GIF" and frame_count > MAX_GIF_FRAMES:
                    raise ValueError(f"Ảnh GIF vượt giới hạn {MAX_GIF_FRAMES} khung hình")
                image.verify()

            with Image.open(BytesIO(data), formats=[expected_format]) as image:
                if expected_format == "GIF":
                    for frame_index in range(image.n_frames):
                        image.seek(frame_index)
                        image.load()
                else:
                    image.load()
        except ValueError:
            raise
        except Exception as error:
            raise ValueError("Không giải mã được ảnh hoặc dữ liệu ảnh bị hỏng") from error

        return {"width": width, "height": height, "frames": frame_count}

    @staticmethod
    def _read_image_dimensions(data):
        if data.startswith(b"\x89PNG\r\n\x1a\n") and len(data) >= 24:
            return struct.unpack(">II", data[16:24])

        if data.startswith(b"RIFF") and data[8:12] == b"WEBP" and len(data) >= 30:
            chunk = data[12:16]
            if chunk == b"VP8X":
                width = 1 + int.from_bytes(data[24:27], "little")
                height = 1 + int.from_bytes(data[27:30], "little")
                return width, height
            if chunk == b"VP8L" and data[20:21] == b"\x2f":
                bits = data[21:25]
                width = 1 + bits[0] + ((bits[1] & 0x3F) << 8)
                height = 1 + (bits[1] >> 6) + (bits[2] << 2) + ((bits[3] & 0x0F) << 10)
                return width, height
            if chunk == b"VP8 " and len(data) >= 30 and data[23:26] == b"\x9d\x01\x2a":
                width = int.from_bytes(data[26:28], "little") & 0x3FFF
                height = int.from_bytes(data[28:30], "little") & 0x3FFF
                return width, height

        if not data.startswith(b"\xff\xd8"):
            return None
        cursor = 2
        start_of_frame = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}
        while cursor + 4 <= len(data):
            if data[cursor] != 0xFF:
                cursor += 1
                continue
            while cursor < len(data) and data[cursor] == 0xFF:
                cursor += 1
            if cursor >= len(data):
                break
            marker = data[cursor]
            cursor += 1
            if marker in {0xD8, 0xD9, 0x01, *range(0xD0, 0xD8)}:
                continue
            if cursor + 2 > len(data):
                break
            segment_length = int.from_bytes(data[cursor:cursor + 2], "big")
            if segment_length < 2 or cursor + segment_length > len(data):
                break
            if marker in start_of_frame and segment_length >= 7:
                height = int.from_bytes(data[cursor + 3:cursor + 5], "big")
                width = int.from_bytes(data[cursor + 5:cursor + 7], "big")
                return width, height
            cursor += segment_length
        return None

    @staticmethod
    def _apply_operation(image, operation, query, strokes_header="[]", text_header="", emoji_header=""):
        if operation == "grayscale":
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            return cv2.cvtColor(gray, cv2.COLOR_GRAY2BGR)
        if operation == "gaussian_blur":
            return cv2.GaussianBlur(image, (5, 5), 0)
        if operation == "bilateral_blur":
            return cv2.bilateralFilter(image, 9, 75, 75)
        if operation == "sharpen":
            kernel = np.array([[0, -1, 0], [-1, 5, -1], [0, -1, 0]], dtype=np.float32)
            return cv2.filter2D(image, -1, kernel)
        if operation == "crop":
            try:
                x = float(query.get("cropX", [""])[0])
                y = float(query.get("cropY", [""])[0])
                crop_width = float(query.get("cropWidth", [""])[0])
                crop_height = float(query.get("cropHeight", [""])[0])
            except (TypeError, ValueError):
                raise ValueError("Hãy kéo chọn vùng ảnh cần cắt") from None
            if (
                x < 0 or y < 0 or crop_width <= 0 or crop_height <= 0
                or x + crop_width > 1.00001 or y + crop_height > 1.00001
            ):
                raise ValueError("Vùng cắt không hợp lệ")
            height, width = image.shape[:2]
            left = max(0, min(width - 1, round(x * width)))
            top = max(0, min(height - 1, round(y * height)))
            right = max(left + 1, min(width, round((x + crop_width) * width)))
            bottom = max(top + 1, min(height, round((y + crop_height) * height)))
            return image[top:bottom, left:right].copy()
        if operation == "draw":
            try:
                strokes = json.loads(strokes_header)
            except (TypeError, json.JSONDecodeError):
                raise ValueError("Dữ liệu nét vẽ không hợp lệ") from None
            if not isinstance(strokes, list) or not 1 <= len(strokes) <= 8:
                raise ValueError("Hãy vẽ từ 1 đến 8 nét trên ảnh")
            height, width = image.shape[:2]
            overlay = np.zeros_like(image)
            alpha = np.zeros((height, width), dtype=np.uint8)
            for stroke in strokes:
                if not isinstance(stroke, dict):
                    raise ValueError("Dữ liệu nét vẽ không hợp lệ")
                color = stroke.get("color", "")
                points = stroke.get("points")
                width_ratio = stroke.get("widthRatio")
                mode = stroke.get("mode")
                if (
                    not isinstance(color, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", color)
                    or not isinstance(points, list) or not 1 <= len(points) <= 120
                    or not isinstance(width_ratio, (int, float)) or not 0.001 <= width_ratio <= 0.1
                    or not isinstance(mode, str) or mode not in {"pen", "eraser"}
                ):
                    raise ValueError("Thông số nét vẽ không hợp lệ")
                rgb = tuple(int(color[index:index + 2], 16) for index in (1, 3, 5))
                bgr = (rgb[2], rgb[1], rgb[0])
                coordinates = []
                for point in points:
                    if not isinstance(point, dict):
                        raise ValueError("Tọa độ nét vẽ không hợp lệ")
                    x, y = point.get("x"), point.get("y")
                    if (
                        not isinstance(x, (int, float)) or not isinstance(y, (int, float))
                        or not 0 <= x <= 1 or not 0 <= y <= 1
                    ):
                        raise ValueError("Tọa độ nét vẽ không hợp lệ")
                    coordinates.append((round(x * (width - 1)), round(y * (height - 1))))
                thickness = max(1, round(width_ratio * width))
                stroke_color = bgr if mode == "pen" else 0
                line_type = cv2.LINE_AA if mode == "pen" else cv2.LINE_8
                if len(coordinates) == 1:
                    radius = max(1, thickness // 2)
                    if mode == "pen":
                        cv2.circle(overlay, coordinates[0], radius, stroke_color, -1, cv2.LINE_8)
                    cv2.circle(alpha, coordinates[0], radius, 255 if mode == "pen" else 0, -1, line_type)
                else:
                    path = np.array(coordinates, dtype=np.int32).reshape((-1, 1, 2))
                    if mode == "pen":
                        cv2.polylines(overlay, [path], False, stroke_color, thickness, cv2.LINE_8)
                    cv2.polylines(alpha, [path], False, 255 if mode == "pen" else 0, thickness, line_type)
            alpha_float = alpha.astype(np.float32)[:, :, None] / 255.0
            composite = overlay.astype(np.float32) * alpha_float + image.astype(np.float32) * (1.0 - alpha_float)
            return np.clip(composite, 0, 255).astype(np.uint8)
        if operation == "blur_brush":
            try:
                strokes = json.loads(strokes_header)
            except (TypeError, json.JSONDecodeError):
                raise ValueError("Dữ liệu vùng làm mờ không hợp lệ") from None
            if not isinstance(strokes, list) or not 1 <= len(strokes) <= 8:
                raise ValueError("Hãy chọn từ 1 đến 8 vùng làm mờ")
            height, width = image.shape[:2]
            mask = np.zeros((height, width), dtype=np.uint8)
            has_blur = False
            for stroke in strokes:
                if not isinstance(stroke, dict):
                    raise ValueError("Dữ liệu vùng làm mờ không hợp lệ")
                points = stroke.get("points")
                width_ratio = stroke.get("widthRatio")
                mode = stroke.get("mode")
                if (
                    not isinstance(points, list) or not 1 <= len(points) <= 120
                    or not isinstance(width_ratio, (int, float)) or not 0.001 <= width_ratio <= 0.1
                    or not isinstance(mode, str) or mode not in {"blur", "blur_eraser"}
                ):
                    raise ValueError("Thông số cọ làm mờ không hợp lệ")
                coordinates = []
                for point in points:
                    if not isinstance(point, dict):
                        raise ValueError("Tọa độ vùng làm mờ không hợp lệ")
                    x, y = point.get("x"), point.get("y")
                    if (
                        not isinstance(x, (int, float)) or not isinstance(y, (int, float))
                        or not 0 <= x <= 1 or not 0 <= y <= 1
                    ):
                        raise ValueError("Tọa độ vùng làm mờ không hợp lệ")
                    coordinates.append((round(x * (width - 1)), round(y * (height - 1))))
                thickness = max(1, round(width_ratio * width))
                value = 255 if mode == "blur" else 0
                line_type = cv2.LINE_AA if mode == "blur" else cv2.LINE_8
                if mode == "blur":
                    has_blur = True
                if len(coordinates) == 1:
                    cv2.circle(mask, coordinates[0], max(1, thickness // 2), value, -1, line_type)
                else:
                    path = np.array(coordinates, dtype=np.int32).reshape((-1, 1, 2))
                    cv2.polylines(mask, [path], False, value, thickness, line_type)
            if not has_blur:
                raise ValueError("Hãy tô ít nhất một vùng cần làm mờ")
            blurred = cv2.GaussianBlur(image, (0, 0), sigmaX=15)
            alpha = mask.astype(np.float32)[:, :, None] / 255.0
            composite = blurred.astype(np.float32) * alpha + image.astype(np.float32) * (1.0 - alpha)
            return np.clip(composite, 0, 255).astype(np.uint8)
        if operation == "text":
            if not text_header:
                raise ValueError("Nhập chữ muốn thêm lên ảnh")
            try:
                padded = text_header + "=" * (-len(text_header) % 4)
                text_overlay = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
            except (ValueError, UnicodeDecodeError, json.JSONDecodeError):
                raise ValueError("Dữ liệu chữ trên ảnh không hợp lệ") from None
            if not isinstance(text_overlay, dict):
                raise ValueError("Dữ liệu chữ trên ảnh không hợp lệ")
            text = text_overlay.get("text")
            color = text_overlay.get("color", "")
            x, y = text_overlay.get("x"), text_overlay.get("y")
            size_ratio = text_overlay.get("sizeRatio")
            if (
                not isinstance(text, str) or not text.strip() or len(text) > 200
                or not isinstance(color, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", color)
                or not isinstance(x, (int, float)) or not 0 <= x <= 1
                or not isinstance(y, (int, float)) or not 0 <= y <= 1
                or not isinstance(size_ratio, (int, float)) or not 0.02 <= size_ratio <= 0.5
            ):
                raise ValueError("Nội dung hoặc vị trí chữ không hợp lệ")

            height, width = image.shape[:2]
            font = ImageProcessorHandler._load_unicode_font(max(8, round(size_ratio * width)))
            if font is None:
                raise ValueError("Không tìm thấy font hỗ trợ tiếng Việt. Cấu hình IMAGE_PROCESSOR_FONT_PATH.")
            canvas = Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
            drawer = ImageDraw.Draw(canvas)
            try:
                drawer.text(
                    (round(x * (width - 1)), round(y * (height - 1))),
                    text,
                    font=font,
                    fill=color,
                    anchor="mm",
                    stroke_width=max(1, round(size_ratio * width / 18)),
                    stroke_fill="#111111",
                )
            except (UnicodeEncodeError, ValueError):
                raise ValueError("Font hiện tại không hiển thị được nội dung chữ này") from None
            return cv2.cvtColor(np.array(canvas), cv2.COLOR_RGB2BGR)
        if operation == "emoji":
            if not emoji_header:
                raise ValueError("Chọn emoji muốn thêm lên ảnh")
            try:
                padded = emoji_header + "=" * (-len(emoji_header) % 4)
                sticker = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
            except (ValueError, UnicodeDecodeError, json.JSONDecodeError):
                raise ValueError("Dữ liệu sticker không hợp lệ") from None
            if not isinstance(sticker, dict):
                raise ValueError("Dữ liệu sticker không hợp lệ")
            emoji = sticker.get("emoji")
            x, y = sticker.get("x"), sticker.get("y")
            size_ratio = sticker.get("sizeRatio")
            if (
                not isinstance(emoji, str) or not emoji.strip() or len(emoji) > 16 or re.search(r"\s", emoji)
                or not isinstance(x, (int, float)) or not 0 <= x <= 1
                or not isinstance(y, (int, float)) or not 0 <= y <= 1
                or not isinstance(size_ratio, (int, float)) or not 0.02 <= size_ratio <= 0.5
            ):
                raise ValueError("Emoji hoặc vị trí sticker không hợp lệ")

            height, width = image.shape[:2]
            font = ImageProcessorHandler._load_emoji_font(max(16, round(size_ratio * width)))
            if font is None:
                raise ValueError("Không tìm thấy font emoji trên máy đang chạy image_service")
            canvas = Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
            drawer = ImageDraw.Draw(canvas)
            try:
                position = (round(x * (width - 1)), round(y * (height - 1)))
                try:
                    drawer.text(position, emoji, font=font, anchor="mm", embedded_color=True)
                except (TypeError, ValueError):
                    drawer.text(position, emoji, font=font, anchor="mm")
            except (UnicodeEncodeError, ValueError):
                raise ValueError("Font emoji hiện tại không hiển thị được ký tự này") from None
            return cv2.cvtColor(np.array(canvas), cv2.COLOR_RGB2BGR)
        if operation == "rotate_left":
            return cv2.rotate(image, cv2.ROTATE_90_COUNTERCLOCKWISE)
        if operation == "rotate_right":
            return cv2.rotate(image, cv2.ROTATE_90_CLOCKWISE)
        if operation == "flip_horizontal":
            return cv2.flip(image, 1)
        if operation == "flip_vertical":
            return cv2.flip(image, 0)
        if operation == "hsv_value":
            hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
            value_channel = cv2.split(hsv)[2]
            return cv2.cvtColor(value_channel, cv2.COLOR_GRAY2BGR)
        if operation == "histogram":
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            histogram = cv2.calcHist([gray], [0], None, [256], [0, 256])
            canvas = np.full((300, 512, 3), 255, dtype=np.uint8)
            cv2.normalize(histogram, histogram, 0, 255, cv2.NORM_MINMAX)
            points = np.array(
                [[index * 2, 275 - int(histogram[index][0])] for index in range(256)],
                dtype=np.int32,
            )
            cv2.polylines(canvas, [points], False, (190, 70, 180), 2, cv2.LINE_AA)
            cv2.line(canvas, (0, 276), (511, 276), (80, 80, 80), 1)
            cv2.putText(canvas, "Grayscale histogram", (12, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (40, 40, 40), 1, cv2.LINE_AA)
            cv2.putText(canvas, "0", (4, 294), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (40, 40, 40), 1, cv2.LINE_AA)
            cv2.putText(canvas, "255", (478, 294), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (40, 40, 40), 1, cv2.LINE_AA)
            return canvas
        if operation == "otsu_threshold":
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            _, thresholded = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
            return cv2.cvtColor(thresholded, cv2.COLOR_GRAY2BGR)
        if operation in {"morph_erosion", "morph_dilation", "morph_opening", "morph_closing"}:
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
            kernel = np.ones((3, 3), dtype=np.uint8)
            if operation == "morph_erosion":
                transformed = cv2.erode(binary, kernel, iterations=1)
            elif operation == "morph_dilation":
                transformed = cv2.dilate(binary, kernel, iterations=1)
            elif operation == "morph_opening":
                transformed = cv2.morphologyEx(binary, cv2.MORPH_OPEN, kernel)
            else:
                transformed = cv2.morphologyEx(binary, cv2.MORPH_CLOSE, kernel)
            return cv2.cvtColor(transformed, cv2.COLOR_GRAY2BGR)
        if operation == "canny_edges":
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            smoothed = cv2.GaussianBlur(gray, (5, 5), 0)
            edges = cv2.Canny(smoothed, 100, 200)
            return cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR)
        if operation == "contours":
            gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
            smoothed = cv2.GaussianBlur(gray, (5, 5), 0)
            edges = cv2.Canny(smoothed, 100, 200)
            contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            result = image.copy()
            cv2.drawContours(result, contours, -1, (40, 210, 70), 2)
            cv2.putText(result, f"Contours: {len(contours)}", (12, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (40, 210, 70), 2, cv2.LINE_AA)
            return result
        if operation == "brightness_contrast":
            try:
                brightness = int(query.get("brightness", ["0"])[0])
                contrast = float(query.get("contrast", ["1"])[0])
                saturation = float(query.get("saturation", ["1"])[0])
            except (TypeError, ValueError):
                raise ValueError("Thông số độ sáng, tương phản hoặc bão hòa không hợp lệ") from None
            if not -100 <= brightness <= 100 or not 0.5 <= contrast <= 2.0 or not 0 <= saturation <= 2.0:
                raise ValueError("Thông số độ sáng, tương phản hoặc bão hòa vượt giới hạn")
            adjusted = cv2.convertScaleAbs(image, alpha=contrast, beta=brightness)
            hsv = cv2.cvtColor(adjusted, cv2.COLOR_BGR2HSV)
            hue, saturation_channel, value = cv2.split(hsv)
            saturation_channel = np.clip(
                saturation_channel.astype(np.float32) * saturation,
                0,
                255,
            ).astype(np.uint8)
            adjusted_hsv = cv2.merge((hue, saturation_channel, value))
            return cv2.cvtColor(adjusted_hsv, cv2.COLOR_HSV2BGR)
        raise ValueError("Hiệu ứng xử lý ảnh không được hỗ trợ")

    @staticmethod
    def _load_unicode_font(size):
        configured = os.environ.get("IMAGE_PROCESSOR_FONT_PATH")
        candidates = [configured] if configured else []
        if os.name == "nt":
            candidates.extend([
                r"C:\Windows\Fonts\arial.ttf",
                r"C:\Windows\Fonts\segoeui.ttf",
                r"C:\Windows\Fonts\tahoma.ttf",
            ])
        else:
            candidates.extend([
                "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
                "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf",
            ])
        for font_path in candidates:
            if not font_path:
                continue
            try:
                return ImageFont.truetype(font_path, size)
            except OSError:
                continue
        return None

    @staticmethod
    def _load_emoji_font(size):
        configured = os.environ.get("IMAGE_PROCESSOR_EMOJI_FONT_PATH")
        candidates = [configured] if configured else []
        if os.name == "nt":
            candidates.extend([
                r"C:\Windows\Fonts\seguiemj.ttf",
                r"C:\Windows\Fonts\seguisym.ttf",
            ])
        else:
            candidates.extend([
                "/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf",
                "/usr/share/fonts/truetype/noto/NotoEmoji-Regular.ttf",
            ])
        for font_path in candidates:
            if not font_path:
                continue
            try:
                return ImageFont.truetype(font_path, size)
            except OSError:
                continue
        return ImageProcessorHandler._load_unicode_font(size)

    @staticmethod
    def _encode_jpeg_with_limit(image):
        current = image
        while True:
            for quality in (92, 85, 78, 70):
                success, encoded = cv2.imencode(".jpg", current, [cv2.IMWRITE_JPEG_QUALITY, quality])
                if success and len(encoded) <= MAX_UPLOAD_BYTES:
                    return encoded.tobytes()
            height, width = current.shape[:2]
            if width <= 640 and height <= 640:
                return None
            current = cv2.resize(
                current,
                (max(1, int(width * 0.85)), max(1, int(height * 0.85))),
                interpolation=cv2.INTER_AREA,
            )

    def _send_json(self, status, value):
        import json

        payload = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, format_string, *args):
        print(f"[opencv] {self.address_string()} - {format_string % args}")


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), ImageProcessorHandler)
    print(f"Fabae OpenCV image processor listening on http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopping Fabae OpenCV image processor")
    finally:
        server.server_close()
