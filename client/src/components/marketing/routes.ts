export const MARKETING_TITLES: Record<string, string> = {
  "/": "KenManage",
  "/usage-guide": "Usage Guide · KenManage",
  "/faq": "FAQ · KenManage",
  "/contact": "Contact · KenManage",
  "/license": "License · KenManage",
};

export function isMarketingPath(pathname: string) {
  return Object.prototype.hasOwnProperty.call(MARKETING_TITLES, pathname);
}
