export const SECTION_PATH_BY_ID = {
  home: '/',
  work: '/work',
  services: '/services',
  experience: '/experience',
  works: '/projects',
  partners: '/clients',
  insights: '/insights',
  start: '/start',
  connect: '/contact',
};

/* Phần mở đầu không nằm trong menu; mục 01 bắt đầu từ Công việc. */
export const NAV = [['work', 'Công việc'], ['works', 'Dự án'], ['services', 'Dịch vụ'], ['partners', 'Khách hàng'], ['experience', 'Kinh nghiệm'], ['start', 'Quy trình'], ['connect', 'Liên hệ']];
export const NAV_BY_SECTION = Object.fromEntries(NAV.map(([id], i) => [`0${i + 1}`, id]));

const SECTION_ID_BY_PATH = {
  ...Object.fromEntries(Object.entries(SECTION_PATH_BY_ID).map(([id, path]) => [path, id])),
  // đường dẫn cũ vẫn hoạt động
  '/works': 'works', '/partners': 'partners', '/impact': 'partners', '/credentials': 'experience', '/connect': 'connect',
};
export const getSectionIdFromPath = (pathname) => SECTION_ID_BY_PATH[pathname.toLowerCase().replace(/(.)\/$/, '$1')] || 'home';
