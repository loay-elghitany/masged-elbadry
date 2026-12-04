const safePdfFilename = (title) => {
  const safeTitle = String(title || "study-material")
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "-")
    .trim()
    .replace(/[-. ]+$/g, "")
    .replace(/\.pdf$/i, "");

  return `${safeTitle || "study-material"}.pdf`;
};

const getGoogleDriveFileId = (url) => {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.hostname !== "drive.google.com") return null;
    return (
      parsedUrl.pathname.match(/\/file\/d\/([^/]+)/)?.[1] ||
      parsedUrl.searchParams.get("id")
    );
  } catch {
    return null;
  }
};

export const getPdfViewUrl = (url) => {
  const fileId = getGoogleDriveFileId(url);
  return fileId
    ? `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view`
    : url;
};

const getPdfDownloadUrl = (url) => {
  const fileId = getGoogleDriveFileId(url);
  if (fileId) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
  }

  try {
    const parsedUrl = new URL(url);
    if (
      parsedUrl.hostname.endsWith("cloudinary.com") &&
      parsedUrl.pathname.includes("/raw/upload/") &&
      !parsedUrl.pathname.toLowerCase().endsWith(".pdf")
    ) {
      parsedUrl.pathname += ".pdf";
    }
    return parsedUrl.toString();
  } catch {
    return url.toLowerCase().endsWith(".pdf") ? url : `${url}.pdf`;
  }
};

export const downloadPdfFile = (url, title) => {
  const link = document.createElement("a");
  link.href = getPdfDownloadUrl(url);
  link.download = safePdfFilename(title);
  link.rel = "noopener noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
};
