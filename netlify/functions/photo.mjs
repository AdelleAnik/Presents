import { photo } from '../../server/photos.mjs';

export const config = {
  path: '/api/photo',
  rateLimit: { windowLimit: 180, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};

export default request => photo(request, process.env);
