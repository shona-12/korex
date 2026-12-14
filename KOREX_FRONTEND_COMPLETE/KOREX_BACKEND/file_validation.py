import os
import zipfile


IMAGE_SIGNATURES = {
    ".png": lambda header: header.startswith(b"\x89PNG\r\n\x1a\n"),
    ".jpg": lambda header: header.startswith(b"\xff\xd8\xff"),
    ".jpeg": lambda header: header.startswith(b"\xff\xd8\xff"),
    ".gif": lambda header: header.startswith((b"GIF87a", b"GIF89a")),
    ".webp": lambda header: len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP",
}


def has_valid_image_content(file):
    extension = os.path.splitext(file.filename or "")[1].lower()
    signature_check = IMAGE_SIGNATURES.get(extension)
    if not signature_check:
        return False
    header = file.stream.read(12)
    file.stream.seek(0)
    return signature_check(header)


def has_valid_resume_content(file, extension):
    header = file.stream.read(8)
    file.stream.seek(0)
    if extension == ".pdf":
        return header.startswith(b"%PDF-")
    if extension == ".doc":
        return header.startswith(bytes.fromhex("D0CF11E0A1B11AE1"))
    if extension == ".docx":
        if not header.startswith(b"PK"):
            return False
        try:
            with zipfile.ZipFile(file.stream) as archive:
                return "word/document.xml" in archive.namelist()
        except (OSError, zipfile.BadZipFile):
            return False
        finally:
            file.stream.seek(0)
    return False


def has_zip_signature(file):
    header = file.stream.read(4)
    file.stream.seek(0)
    has_header = header.startswith((b"PK\x03\x04", b"PK\x05\x06", b"PK\x07\x08"))
    is_archive = zipfile.is_zipfile(file.stream)
    file.stream.seek(0)
    return has_header and is_archive
