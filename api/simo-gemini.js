import { handleSimoGeminiHttp } from '../server/http/simoGeminiHandler.js';

export default function handler(req, res) {
  return handleSimoGeminiHttp(req, res);
}
