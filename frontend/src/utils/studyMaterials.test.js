import { downloadPdfFile, getPdfViewUrl } from "./studyMaterials";

afterEach(() => {
  jest.restoreAllMocks();
  document.body.innerHTML = "";
});

test("downloads legacy extensionless Cloudinary files with a safe PDF filename", () => {
  const click = jest.spyOn(HTMLAnchorElement.prototype, "click");

  downloadPdfFile(
    "https://res.cloudinary.com/demo/raw/upload/v1/quran_academy/pdfs/lesson-1",
    'معاني/كلمات:"جزء عمّ"',
  );

  expect(click).toHaveBeenCalledTimes(1);
  expect(click.mock.instances[0].href).toBe(
    "https://res.cloudinary.com/demo/raw/upload/v1/quran_academy/pdfs/lesson-1.pdf",
  );
  expect(click.mock.instances[0].download).toBe("معاني-كلمات-جزء عمّ.pdf");
});

test("keeps PDF URLs and converts Google Drive share links for viewing and download", () => {
  const click = jest.spyOn(HTMLAnchorElement.prototype, "click");

  downloadPdfFile(
    "https://res.cloudinary.com/demo/raw/upload/v1/pdfs/lesson.pdf",
    "Lesson.pdf",
  );

  expect(click.mock.instances[0].href).toBe(
    "https://res.cloudinary.com/demo/raw/upload/v1/pdfs/lesson.pdf",
  );
  expect(click.mock.instances[0].download).toBe("Lesson.pdf");
  expect(
    getPdfViewUrl("https://drive.google.com/file/d/drive-file-123/view?usp=sharing"),
  ).toBe("https://drive.google.com/file/d/drive-file-123/view");

  downloadPdfFile(
    "https://drive.google.com/file/d/drive-file-123/view?usp=sharing",
    "Drive study file",
  );
  expect(click.mock.instances[1].href).toBe(
    "https://drive.google.com/uc?export=download&id=drive-file-123",
  );
  expect(click.mock.instances[1].download).toBe("Drive study file.pdf");
});
