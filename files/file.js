
const mimeToExtension = {
    // Images
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/svg+xml": "svg",
    "image/bmp": "bmp",
    "image/tiff": "tiff",
    "image/x-icon": "ico",
  
    // Videos
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/ogg": "ogv",
    "video/x-msvideo": "avi",
    "video/x-matroska": "mkv",
    "video/quicktime": "mov",
  
    // Audio
    "audio/mpeg": "mp3",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/flac": "flac",
    "audio/aac": "aac",
  
    // Documents
    "application/pdf": "pdf",
    "application/msword": "doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
    "application/vnd.ms-excel": "xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
    "application/vnd.ms-powerpoint": "ppt",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
    "text/plain": "txt",
    "text/csv": "csv",
  
    // Code Files
    "text/html": "html",
    "text/css": "css",
    "application/javascript": "js",
    "application/json": "json",
    "application/xml": "xml",
    "text/x-python": "py",
    "text/x-java-source": "java",
    "text/x-csrc": "c",
    "text/x-c++src": "cpp",
    "application/x-httpd-php": "php",
  
    // Archives
    "application/x-zip-compressed": "zip",
    "application/x-rar-compressed": "rar",
    "application/gzip": "gz",
    "application/x-7z-compressed": "7z",
    "application/x-tar": "tar"
};


class File{
    constructor(fileSize, fileName, mimeType, fileId){
            this.fileSize = fileSize;
            this.fileName = fileName;
            this.mimeType = mimeType;
            this.extension = mimeToExtension[mimeType];
            this.fileId = fileId;
    }

 isMediaFile() {
    mimeType = this.mimeType;
    return mimeType && mimeType.startsWith("image/") || mimeType.startsWith("video/") || mimeType.startsWith("audio/") || mimeType.startsWith("application/") || mimeType.startsWith("text/");
}

}

module.exports ={ File};