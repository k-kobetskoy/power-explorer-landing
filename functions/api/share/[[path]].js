import { handleShare } from '../../../server/share.js';

export const onRequest = ({ request, env }) => handleShare(request, env);
