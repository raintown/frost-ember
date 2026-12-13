export const FONT = "'Quicksand', system-ui, sans-serif";
/** Chờ Quicksand và bộ ký tự tiếng Việt sẵn sàng trước khi vẽ chữ lên canvas. */
export async function loadFonts() {
  const f = document.fonts;
  if (!f?.load) return;
  await Promise.all([f.load('500 16px Quicksand'), f.load('600 16px Quicksand'), f.load('700 16px Quicksand')]);
}
