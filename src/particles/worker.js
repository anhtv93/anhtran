import { build } from './shapes.js';

/* Dựng hình ở luồng riêng để trang không khựng lúc tải. */
self.onmessage = ({ data: { layer, name, count, info } }) => {
  const data = build(name, count, info);
  self.postMessage({ layer, data, aspect: info.aspect, dot: info.dot || 0 }, [data.buffer]);
};
